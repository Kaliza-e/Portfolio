import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/cms/auth";
import { readDraftOrPublishedContent, UPLOADS_DIR } from "@/lib/cms/storage";
import { commitFileToGitHub, deleteFileFromGitHub, getGitHubConfig } from "@/lib/cms/github";
import type { CmsMediaItem } from "@/lib/cms/schema";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB

const ALLOWED_TYPES: Record<string, string> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/avif": ".avif",
};

function hasValidImageSignature(buffer: Buffer, mimeType: string): boolean {
    if (buffer.length < 12) return false;
    if (mimeType === "image/png") {
        return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    }
    if (mimeType === "image/jpeg") {
        return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mimeType === "image/gif") {
        return buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46;
    }
    if (mimeType === "image/webp") {
        return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
    }
    if (mimeType === "image/avif") {
        return buffer.toString("ascii", 4, 8) === "ftyp";
    }
    return false;
}

function sanitizeFilename(name: string, ext: string): string {
    const base = path
        .basename(name, path.extname(name))
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48) || "image";
    const suffix = crypto.randomBytes(4).toString("hex");
    return `${base}-${suffix}${ext}`;
}

export async function GET(request: Request) {
    const auth = await requireAdminRequest(request);
    if ("error" in auth) return auth.error;

    try {
        const { content } = await readDraftOrPublishedContent();
        return NextResponse.json({ media: content.media });
    } catch {
        return NextResponse.json({ error: "Failed to load media library." }, { status: 500 });
    }
}

export async function POST(request: Request) {
    const auth = await requireAdminRequest(request, { requireCsrf: true });
    if ("error" in auth) return auth.error;

    try {
        const formData = await request.formData();
        const file = formData.get("file");
        const alt = typeof formData.get("alt") === "string" ? String(formData.get("alt")).trim().slice(0, 240) : "";
        const rawCategory = typeof formData.get("category") === "string" ? String(formData.get("category")) : "general";
        const category = (["projects", "profile", "certificates", "general"].includes(rawCategory)
            ? rawCategory
            : "general") as CmsMediaItem["category"];

        if (!(file instanceof File)) {
            return NextResponse.json({ error: "No image file provided." }, { status: 400 });
        }

        const ext = ALLOWED_TYPES[file.type];
        if (!ext) {
            return NextResponse.json(
                { error: "Unsupported file type. Allowed: PNG, JPEG, WebP, GIF, AVIF." },
                { status: 400 }
            );
        }

        if (file.size === 0 || file.size > MAX_FILE_BYTES) {
            return NextResponse.json(
                { error: "Image must be between 1 byte and 5 MB." },
                { status: 400 }
            );
        }

        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        if (!hasValidImageSignature(buffer, file.type)) {
            return NextResponse.json(
                { error: "File contents do not match the declared image format." },
                { status: 400 }
            );
        }

        const filename = sanitizeFilename(file.name, ext);
        const publicUrl = `/uploads/${filename}`;
        const repoRelativePath = `public/uploads/${filename}`;

        // Save locally when filesystem is writable
        let savedLocally = false;
        try {
            await fs.mkdir(UPLOADS_DIR, { recursive: true });
            await fs.writeFile(path.join(UPLOADS_DIR, filename), buffer);
            savedLocally = true;
        } catch {
            savedLocally = false;
        }

        // Persist to GitHub if configured so deployments on Vercel always serve the asset
        const ghConfig = getGitHubConfig();
        let committedToGitHub = false;
        if (ghConfig) {
            const ghResult = await commitFileToGitHub({
                config: ghConfig,
                relativePath: repoRelativePath,
                contentBase64: buffer.toString("base64"),
                commitMessage: `chore(cms): upload media ${filename}`,
            });
            if (!ghResult.ok) {
                return NextResponse.json(
                    { error: `Media upload to GitHub failed: ${ghResult.error}` },
                    { status: ghResult.status || 502 }
                );
            }
            committedToGitHub = true;
        } else if (!savedLocally) {
            return NextResponse.json(
                {
                    error: "Cannot persist uploaded image: filesystem is read-only and GitHub publishing is not configured.",
                },
                { status: 503 }
            );
        }

        const mediaItem: CmsMediaItem = {
            id: `media-${crypto.randomBytes(6).toString("hex")}`,
            filename,
            url: publicUrl,
            alt: alt || filename,
            category,
            size: file.size,
            mimeType: file.type,
            uploadedAt: new Date().toISOString(),
        };

        return NextResponse.json({
            item: mediaItem,
            savedLocally,
            committedToGitHub,
        });
    } catch (error) {
        console.error("Media upload error:", error);
        return NextResponse.json({ error: "Failed to upload image." }, { status: 500 });
    }
}

export async function DELETE(request: Request) {
    const auth = await requireAdminRequest(request, { requireCsrf: true });
    if ("error" in auth) return auth.error;

    try {
        const body = (await request.json()) as { url?: unknown };
        const url = typeof body.url === "string" ? body.url : "";

        // Only allow deleting files inside /uploads/ (never arbitrary system/repo paths)
        if (!url.startsWith("/uploads/")) {
            return NextResponse.json(
                { error: "Only uploaded media inside /uploads/ can be deleted from storage." },
                { status: 400 }
            );
        }

        const filename = path.basename(url);
        if (!filename || filename.includes("..")) {
            return NextResponse.json({ error: "Invalid filename." }, { status: 400 });
        }

        try {
            await fs.rm(path.join(UPLOADS_DIR, filename), { force: true });
        } catch {
            // Ignore read-only filesystem
        }

        const ghConfig = getGitHubConfig();
        if (ghConfig) {
            const delResult = await deleteFileFromGitHub({
                config: ghConfig,
                relativePath: `public/uploads/${filename}`,
                commitMessage: `chore(cms): remove media ${filename}`,
            });
            if (!delResult.ok) {
                return NextResponse.json(
                    { error: `Failed to delete media on GitHub: ${delResult.error}` },
                    { status: 502 }
                );
            }
        }

        return NextResponse.json({ deleted: true, url });
    } catch {
        return NextResponse.json({ error: "Failed to delete media." }, { status: 500 });
    }
}
