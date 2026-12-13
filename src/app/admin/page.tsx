import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/cms/auth";
import { readDraftOrPublishedContent } from "@/lib/cms/storage";
import { getGitHubConfig, getRemoteFileSha } from "@/lib/cms/github";
import AdminDashboardClient from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
    const session = await getServerAdminSession();
    if (!session) {
        redirect("/admin/login");
    }

    const { content, hasDraft } = await readDraftOrPublishedContent();
    const ghConfig = getGitHubConfig();
    let remoteSha: string | null = null;

    if (ghConfig) {
        const remote = await getRemoteFileSha(ghConfig, "content/portfolio.json");
        remoteSha = remote.sha;
    }

    return (
        <AdminDashboardClient
            initialContent={content}
            initialHasDraft={hasDraft}
            initialRemoteSha={remoteSha}
            username={session.sub}
            csrfToken={session.csrf}
            githubTarget={ghConfig ? `${ghConfig.owner}/${ghConfig.repo}@${ghConfig.branch}` : null}
        />
    );
}
