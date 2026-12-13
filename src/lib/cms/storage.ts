import fs from "fs/promises";
import path from "path";
import { portfolioContentSchema, type PortfolioContent } from "./schema";

const CONTENT_DIR = path.join(process.cwd(), "content");
export const PUBLISHED_CONTENT_PATH = path.join(CONTENT_DIR, "portfolio.json");
export const DRAFT_CONTENT_PATH = path.join(CONTENT_DIR, "portfolio.draft.json");
export const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");

export async function readPublishedContent(): Promise<PortfolioContent> {
    const raw = await fs.readFile(PUBLISHED_CONTENT_PATH, "utf8");
    return portfolioContentSchema.parse(JSON.parse(raw));
}

export async function readDraftOrPublishedContent(): Promise<{
    content: PortfolioContent;
    hasDraft: boolean;
}> {
    try {
        const raw = await fs.readFile(DRAFT_CONTENT_PATH, "utf8");
        return {
            content: portfolioContentSchema.parse(JSON.parse(raw)),
            hasDraft: true,
        };
    } catch {
        const published = await readPublishedContent();
        return { content: published, hasDraft: false };
    }
}

export async function saveDraftContent(content: PortfolioContent): Promise<{ savedLocally: boolean; content: PortfolioContent }> {
    const validated = portfolioContentSchema.parse({
        ...content,
        meta: {
            ...content.meta,
            updatedAt: new Date().toISOString(),
        },
    });

    try {
        await fs.mkdir(CONTENT_DIR, { recursive: true });
        await fs.writeFile(DRAFT_CONTENT_PATH, JSON.stringify(validated, null, 2), "utf8");
        return { savedLocally: true, content: validated };
    } catch {
        // On serverless read-only filesystems (e.g., Vercel), drafts stay in client state until published to GitHub
        return { savedLocally: false, content: validated };
    }
}

export async function writePublishedContentLocally(content: PortfolioContent): Promise<boolean> {
    try {
        await fs.mkdir(CONTENT_DIR, { recursive: true });
        await fs.writeFile(PUBLISHED_CONTENT_PATH, JSON.stringify(content, null, 2), "utf8");
        await fs.rm(DRAFT_CONTENT_PATH, { force: true });
        return true;
    } catch {
        return false;
    }
}
