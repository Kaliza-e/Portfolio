import type { PortfolioContent } from "./schema";

export interface GitHubConfig {
    token: string;
    owner: string;
    repo: string;
    branch: string;
    prefix: string;
}

export function getGitHubConfig(): GitHubConfig | null {
    const token = process.env.GITHUB_TOKEN?.trim();
    const owner = process.env.GITHUB_OWNER?.trim();
    const repo = process.env.GITHUB_REPO?.trim();
    const branch = process.env.GITHUB_BRANCH?.trim() || "main";
    const prefix = (process.env.GITHUB_CONTENT_PREFIX || "").replace(/^\/+|\/+$/g, "");

    if (!token || !owner || !repo) return null;
    return { token, owner, repo, branch, prefix };
}

function joinRepoPath(prefix: string, relativePath: string): string {
    const cleanRel = relativePath.replace(/^\/+/, "");
    return prefix ? `${prefix}/${cleanRel}` : cleanRel;
}

function githubHeaders(token: string) {
    return {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
    };
}

export async function getRemoteFileSha(
    config: GitHubConfig,
    relativePath: string
): Promise<{ sha: string | null; status: number; error?: string }> {
    const fullPath = joinRepoPath(config.prefix, relativePath);
    const url = `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${encodeURIComponent(fullPath).replace(/%2F/g, "/")}?ref=${encodeURIComponent(config.branch)}`;

    const res = await fetch(url, {
        headers: githubHeaders(config.token),
        cache: "no-store",
    });

    if (res.status === 404) {
        return { sha: null, status: 404 };
    }

    if (!res.ok) {
        const text = await res.text();
        return { sha: null, status: res.status, error: text.slice(0, 300) };
    }

    const data = (await res.json()) as { sha?: string };
    return { sha: data.sha ?? null, status: 200 };
}

export async function commitFileToGitHub(params: {
    config: GitHubConfig;
    relativePath: string;
    contentBase64: string;
    commitMessage: string;
    expectedSha?: string | null;
}): Promise<
    | { ok: true; commitSha: string; commitUrl?: string; fileSha?: string }
    | { ok: false; status: number; conflict?: boolean; error: string }
> {
    const { config, relativePath, contentBase64, commitMessage, expectedSha } = params;
    const remote = await getRemoteFileSha(config, relativePath);

    if (remote.error) {
        return {
            ok: false,
            status: remote.status,
            error: `GitHub lookup failed (${remote.status}): ${remote.error}`,
        };
    }

    // Conflict detection: if editor loaded an older SHA than what is currently on the branch
    if (expectedSha && remote.sha && expectedSha !== remote.sha) {
        return {
            ok: false,
            status: 409,
            conflict: true,
            error: "Publish conflict detected: portfolio content on GitHub was modified by another commit. Reload the latest content before publishing.",
        };
    }

    const fullPath = joinRepoPath(config.prefix, relativePath);
    const url = `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${encodeURIComponent(fullPath).replace(/%2F/g, "/")}`;

    const body: Record<string, string> = {
        message: commitMessage,
        content: contentBase64,
        branch: config.branch,
    };
    if (remote.sha) {
        body.sha = remote.sha;
    }

    const res = await fetch(url, {
        method: "PUT",
        headers: githubHeaders(config.token),
        body: JSON.stringify(body),
    });

    const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        commit?: { sha?: string; html_url?: string };
        content?: { sha?: string };
    };

    if (!res.ok) {
        return {
            ok: false,
            status: res.status,
            conflict: res.status === 409,
            error: data.message || `GitHub commit failed with status ${res.status}.`,
        };
    }

    return {
        ok: true,
        commitSha: data.commit?.sha || "",
        commitUrl: data.commit?.html_url,
        fileSha: data.content?.sha,
    };
}

export async function deleteFileFromGitHub(params: {
    config: GitHubConfig;
    relativePath: string;
    commitMessage: string;
}): Promise<{ ok: boolean; error?: string }> {
    const { config, relativePath, commitMessage } = params;
    const remote = await getRemoteFileSha(config, relativePath);
    if (!remote.sha) {
        return { ok: true };
    }

    const fullPath = joinRepoPath(config.prefix, relativePath);
    const url = `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${encodeURIComponent(fullPath).replace(/%2F/g, "/")}`;

    const res = await fetch(url, {
        method: "DELETE",
        headers: githubHeaders(config.token),
        body: JSON.stringify({
            message: commitMessage,
            sha: remote.sha,
            branch: config.branch,
        }),
    });

    if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        return { ok: false, error: data.message || `GitHub delete failed (${res.status}).` };
    }

    return { ok: true };
}

export async function publishPortfolioToGitHub(params: {
    config: GitHubConfig;
    content: PortfolioContent;
    commitMessage: string;
    expectedSha?: string | null;
}) {
    const serialized = JSON.stringify(params.content, null, 2) + "\n";
    const base64 = Buffer.from(serialized, "utf8").toString("base64");
    return commitFileToGitHub({
        config: params.config,
        relativePath: "content/portfolio.json",
        contentBase64: base64,
        commitMessage: params.commitMessage,
        expectedSha: params.expectedSha,
    });
}

export async function getLatestVercelDeployment(): Promise<{
    configured: boolean;
    state?: string;
    url?: string;
    createdAt?: number;
} | null> {
    const token = process.env.VERCEL_TOKEN?.trim();
    const projectId = process.env.VERCEL_PROJECT_ID?.trim();
    const teamId = process.env.VERCEL_TEAM_ID?.trim();

    if (!token || !projectId) {
        return { configured: false };
    }

    try {
        const qs = new URLSearchParams({ projectId, limit: "1" });
        if (teamId) qs.set("teamId", teamId);

        const res = await fetch(`https://api.vercel.com/v6/deployments?${qs.toString()}`, {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
        });
        if (!res.ok) return { configured: true };

        const data = (await res.json()) as {
            deployments?: Array<{ state?: string; url?: string; created?: number }>;
        };
        const latest = data.deployments?.[0];
        if (!latest) return { configured: true };

        return {
            configured: true,
            state: latest.state,
            url: latest.url ? `https://${latest.url}` : undefined,
            createdAt: latest.created,
        };
    } catch {
        return { configured: true };
    }
}
