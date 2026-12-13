import { NextResponse } from "next/server";
import { getServerAdminSession, isAuthConfigured } from "@/lib/cms/auth";
import { getGitHubConfig } from "@/lib/cms/github";

export async function GET() {
    const configStatus = isAuthConfigured();
    const session = await getServerAdminSession();
    const ghConfig = getGitHubConfig();

    if (!session) {
        return NextResponse.json({
            authenticated: false,
            configured: configStatus.ok,
            missingEnv: configStatus.missing,
        });
    }

    return NextResponse.json({
        authenticated: true,
        username: session.sub,
        expiresAt: session.exp * 1000,
        csrf: session.csrf,
        configured: configStatus.ok,
        githubConfigured: Boolean(ghConfig),
        githubTarget: ghConfig ? `${ghConfig.owner}/${ghConfig.repo}@${ghConfig.branch}` : null,
        vercelConfigured: Boolean(process.env.VERCEL_TOKEN && process.env.VERCEL_PROJECT_ID),
    });
}
