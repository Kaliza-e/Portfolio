import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/cms/auth";
import { portfolioContentSchema } from "@/lib/cms/schema";
import { readDraftOrPublishedContent, saveDraftContent } from "@/lib/cms/storage";
import { getGitHubConfig, getRemoteFileSha } from "@/lib/cms/github";

export async function GET(request: Request) {
    const auth = await requireAdminRequest(request);
    if ("error" in auth) return auth.error;

    try {
        const { content, hasDraft } = await readDraftOrPublishedContent();
        const ghConfig = getGitHubConfig();
        let remoteSha: string | null = null;

        if (ghConfig) {
            const remote = await getRemoteFileSha(ghConfig, "content/portfolio.json");
            remoteSha = remote.sha;
        }

        return NextResponse.json({
            content,
            hasDraft,
            remoteSha,
            githubConfigured: Boolean(ghConfig),
        });
    } catch (error) {
        console.error("CMS content load failed:", error);
        return NextResponse.json(
            { error: "Failed to load portfolio content." },
            { status: 500 }
        );
    }
}

export async function PUT(request: Request) {
    const auth = await requireAdminRequest(request, { requireCsrf: true });
    if ("error" in auth) return auth.error;

    try {
        const body = await request.json();
        const parsed = portfolioContentSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                {
                    error: "Content validation failed.",
                    details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
                },
                { status: 400 }
            );
        }

        const result = await saveDraftContent(parsed.data);
        return NextResponse.json({
            saved: true,
            savedLocally: result.savedLocally,
            content: result.content,
        });
    } catch (error) {
        console.error("CMS draft save failed:", error);
        return NextResponse.json({ error: "Failed to save draft." }, { status: 500 });
    }
}
