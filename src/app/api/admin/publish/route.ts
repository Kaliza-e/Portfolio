import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/cms/auth";
import { portfolioContentSchema } from "@/lib/cms/schema";
import { writePublishedContentLocally } from "@/lib/cms/storage";
import {
    getGitHubConfig,
    getLatestVercelDeployment,
    publishPortfolioToGitHub,
} from "@/lib/cms/github";

export async function POST(request: Request) {
    const auth = await requireAdminRequest(request, { requireCsrf: true });
    if ("error" in auth) return auth.error;

    try {
        const body = (await request.json()) as {
            content?: unknown;
            commitMessage?: unknown;
            expectedSha?: unknown;
        };

        const parsed = portfolioContentSchema.safeParse(body.content);
        if (!parsed.success) {
            return NextResponse.json(
                {
                    published: false,
                    error: "Content validation failed before publishing.",
                    details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
                },
                { status: 400 }
            );
        }

        const commitMessage =
            typeof body.commitMessage === "string" && body.commitMessage.trim().length > 0
                ? body.commitMessage.replace(/[\r\n]+/g, " ").trim().slice(0, 140)
                : `content(cms): update portfolio (${new Date().toISOString().slice(0, 10)})`;

        const expectedSha = typeof body.expectedSha === "string" ? body.expectedSha : null;
        const now = new Date().toISOString();

        const updatedContent = {
            ...parsed.data,
            meta: {
                ...parsed.data.meta,
                updatedAt: now,
                publishedAt: now,
                lastCommitMessage: commitMessage,
            },
        };

        const ghConfig = getGitHubConfig();
        if (!ghConfig) {
            // Never claim published to GitHub/Vercel when GitHub is not configured
            if (process.env.NODE_ENV !== "production") {
                const wroteLocal = await writePublishedContentLocally(updatedContent);
                if (wroteLocal) {
                    return NextResponse.json({
                        published: false,
                        savedLocally: true,
                        content: updatedContent,
                        warning:
                            "Saved to local content/portfolio.json only. Configure GITHUB_TOKEN, GITHUB_OWNER, and GITHUB_REPO to commit to GitHub and trigger Vercel deployment.",
                    });
                }
            }

            return NextResponse.json(
                {
                    published: false,
                    error:
                        "GitHub publishing is not configured. Set GITHUB_TOKEN, GITHUB_OWNER, and GITHUB_REPO on the server.",
                },
                { status: 503 }
            );
        }

        const ghResult = await publishPortfolioToGitHub({
            config: ghConfig,
            content: updatedContent,
            commitMessage,
            expectedSha,
        });

        if (!ghResult.ok) {
            return NextResponse.json(
                {
                    published: false,
                    conflict: Boolean(ghResult.conflict),
                    error: ghResult.error,
                },
                { status: ghResult.status || 502 }
            );
        }

        const finalContent = {
            ...updatedContent,
            meta: {
                ...updatedContent.meta,
                lastCommitSha: ghResult.commitSha,
            },
        };

        // Sync local file if writable (dev environment)
        await writePublishedContentLocally(finalContent);

        const deployment = await getLatestVercelDeployment();

        return NextResponse.json({
            published: true,
            commitSha: ghResult.commitSha,
            commitUrl: ghResult.commitUrl,
            remoteSha: ghResult.fileSha ?? null,
            branch: ghConfig.branch,
            deployment,
            content: finalContent,
        });
    } catch (error) {
        console.error("Publish failed:", error);
        return NextResponse.json(
            { published: false, error: "Unexpected error while publishing content." },
            { status: 500 }
        );
    }
}
