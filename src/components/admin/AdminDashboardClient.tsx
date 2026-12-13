"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    FolderKanban,
    User,
    Briefcase,
    GraduationCap,
    Wrench,
    Award,
    Image as ImageIcon,
    Eye,
    Save,
    UploadCloud,
    LogOut,
    Plus,
    Trash2,
    ArrowUp,
    ArrowDown,
    ExternalLink,
    CheckCircle2,
    AlertCircle,
    RefreshCw,
} from "lucide-react";
import type {
    PortfolioContent,
    CmsProject,
    CmsExperience,
    CmsEducation,
    CmsCertificate,
    CmsSkillCategory,
    CmsHighlightItem,
    CmsMediaItem,
} from "@/lib/cms/schema";
import { ICON_NAMES } from "@/lib/cms/icons";

type TabId =
    | "projects"
    | "about"
    | "experience"
    | "education"
    | "skills"
    | "other"
    | "media"
    | "publish";

interface AdminDashboardClientProps {
    initialContent: PortfolioContent;
    initialHasDraft: boolean;
    initialRemoteSha: string | null;
    username: string;
    csrfToken: string;
    githubTarget: string | null;
}

function moveItem<T>(arr: T[], index: number, direction: -1 | 1): T[] {
    const next = index + direction;
    if (next < 0 || next >= arr.length) return arr;
    const copy = [...arr];
    const [removed] = copy.splice(index, 1);
    copy.splice(next, 0, removed);
    return copy;
}

function slugify(value: string): string {
    return (
        value
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 60) || "new-project"
    );
}

const inputCls =
    "w-full px-3 py-2 bg-white dark:bg-[#0d0f16] border border-slate-300 dark:border-white/15 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-purple-600";
const labelCls = "block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1";
const btnSecondary =
    "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141720] text-slate-700 dark:text-slate-200 hover:border-purple-600 transition-colors";
const btnPrimary =
    "inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white transition-colors";

export default function AdminDashboardClient({
    initialContent,
    initialHasDraft,
    initialRemoteSha,
    username,
    csrfToken,
    githubTarget,
}: AdminDashboardClientProps) {
    const router = useRouter();
    const [tab, setTab] = useState<TabId>("projects");
    const [content, setContent] = useState<PortfolioContent>(initialContent);
    const [remoteSha, setRemoteSha] = useState<string | null>(initialRemoteSha);
    const [hasUnsaved, setHasUnsaved] = useState<boolean>(initialHasDraft);
    const [saving, setSaving] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [commitMessage, setCommitMessage] = useState("");
    const [statusBanner, setStatusBanner] = useState<{
        type: "success" | "error" | "info";
        message: string;
        details?: string[];
        commitUrl?: string;
        deployment?: { state?: string; url?: string };
    } | null>(null);

    const [selectedProjectIdx, setSelectedProjectIdx] = useState<number>(0);
    const [uploadAlt, setUploadAlt] = useState("");
    const [uploadCategory, setUploadCategory] = useState<CmsMediaItem["category"]>("projects");

    function updateContent(updater: (prev: PortfolioContent) => PortfolioContent) {
        setContent((prev) => updater(prev));
        setHasUnsaved(true);
    }

    async function handleSaveDraft() {
        setSaving(true);
        setStatusBanner(null);
        try {
            const res = await fetch("/api/admin/content", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "x-csrf-token": csrfToken,
                },
                body: JSON.stringify(content),
            });
            const data = (await res.json()) as {
                saved?: boolean;
                savedLocally?: boolean;
                content?: PortfolioContent;
                error?: string;
                details?: string[];
            };

            if (!res.ok || !data.saved) {
                setStatusBanner({
                    type: "error",
                    message: data.error || "Failed to save draft.",
                    details: data.details,
                });
                return;
            }

            if (data.content) setContent(data.content);
            setStatusBanner({
                type: "success",
                message: data.savedLocally
                    ? "Draft saved locally. Review in Preview & Publish when ready."
                    : "Draft validated. Ready to publish to GitHub.",
            });
        } catch {
            setStatusBanner({ type: "error", message: "Network error while saving draft." });
        } finally {
            setSaving(false);
        }
    }

    async function handlePublish() {
        setPublishing(true);
        setStatusBanner(null);
        try {
            const res = await fetch("/api/admin/publish", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-csrf-token": csrfToken,
                },
                body: JSON.stringify({
                    content,
                    commitMessage:
                        commitMessage.trim() ||
                        `content(cms): update portfolio (${new Date().toISOString().slice(0, 10)})`,
                    expectedSha: remoteSha,
                }),
            });

            const data = (await res.json()) as {
                published?: boolean;
                savedLocally?: boolean;
                warning?: string;
                error?: string;
                details?: string[];
                commitSha?: string;
                commitUrl?: string;
                remoteSha?: string | null;
                branch?: string;
                deployment?: { configured?: boolean; state?: string; url?: string };
                content?: PortfolioContent;
            };

            if (!res.ok) {
                setStatusBanner({
                    type: "error",
                    message: data.error || "Publish failed.",
                    details: data.details,
                });
                return;
            }

            if (data.content) setContent(data.content);
            if (typeof data.remoteSha !== "undefined") setRemoteSha(data.remoteSha);

            if (data.published) {
                setHasUnsaved(false);
                setCommitMessage("");
                setStatusBanner({
                    type: "success",
                    message: `Published to ${data.branch || "main"} (${data.commitSha?.slice(0, 7) || "committed"}). Vercel deployment triggered.`,
                    commitUrl: data.commitUrl,
                    deployment: data.deployment,
                });
            } else if (data.savedLocally) {
                setHasUnsaved(false);
                setStatusBanner({
                    type: "info",
                    message: data.warning || "Saved locally only.",
                });
            }
        } catch {
            setStatusBanner({ type: "error", message: "Network error while publishing." });
        } finally {
            setPublishing(false);
        }
    }

    async function handleReloadLatest() {
        setStatusBanner(null);
        try {
            const res = await fetch("/api/admin/content");
            const data = (await res.json()) as {
                content?: PortfolioContent;
                remoteSha?: string | null;
                error?: string;
            };
            if (!res.ok || !data.content) {
                setStatusBanner({ type: "error", message: data.error || "Reload failed." });
                return;
            }
            setContent(data.content);
            setRemoteSha(data.remoteSha ?? null);
            setHasUnsaved(false);
            setStatusBanner({ type: "info", message: "Reloaded latest content." });
        } catch {
            setStatusBanner({ type: "error", message: "Network error while reloading." });
        }
    }

    async function handleLogout() {
        await fetch("/api/admin/logout", {
            method: "POST",
            headers: { "x-csrf-token": csrfToken },
        });
        router.replace("/admin/login");
        router.refresh();
    }

    async function handleMediaUpload(e: React.ChangeEvent<HTMLInputElement>, onUploaded?: (url: string) => void) {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading(true);
        setStatusBanner(null);

        try {
            const fd = new FormData();
            fd.append("file", file);
            fd.append("alt", uploadAlt || file.name);
            fd.append("category", uploadCategory);

            const res = await fetch("/api/admin/media", {
                method: "POST",
                headers: { "x-csrf-token": csrfToken },
                body: fd,
            });
            const data = (await res.json()) as {
                item?: CmsMediaItem;
                error?: string;
                committedToGitHub?: boolean;
            };

            if (!res.ok || !data.item) {
                setStatusBanner({ type: "error", message: data.error || "Upload failed." });
                return;
            }

            const newItem = data.item;
            updateContent((prev) => ({
                ...prev,
                media: [newItem, ...prev.media],
            }));
            setUploadAlt("");
            onUploaded?.(newItem.url);
            setStatusBanner({
                type: "success",
                message: data.committedToGitHub
                    ? `Uploaded ${newItem.filename} and committed to GitHub.`
                    : `Uploaded ${newItem.filename} locally.`,
            });
        } catch {
            setStatusBanner({ type: "error", message: "Network error during image upload." });
        } finally {
            setUploading(false);
            e.target.value = "";
        }
    }

    async function handleDeleteMedia(item: CmsMediaItem) {
        setStatusBanner(null);
        if (item.url.startsWith("/uploads/")) {
            const res = await fetch("/api/admin/media", {
                method: "DELETE",
                headers: {
                    "Content-Type": "application/json",
                    "x-csrf-token": csrfToken,
                },
                body: JSON.stringify({ url: item.url }),
            });
            if (!res.ok) {
                const data = (await res.json().catch(() => ({}))) as { error?: string };
                setStatusBanner({ type: "error", message: data.error || "Failed to delete media." });
                return;
            }
        }
        updateContent((prev) => ({
            ...prev,
            media: prev.media.filter((m) => m.id !== item.id),
        }));
        setStatusBanner({ type: "info", message: `Removed ${item.filename} from media library.` });
    }

    function addProject() {
        const nextId = Math.max(0, ...content.projects.map((p) => p.id)) + 1;
        const newProj: CmsProject = {
            id: nextId,
            slug: `project-${nextId}`,
            title: "New Project",
            date: String(new Date().getFullYear()),
            description: "Brief summary of the project.",
            longDesc: "",
            caseStudy: "",
            image: content.media[0]?.url || "/project_movia.png",
            hexColor: "#7c3aed",
            tech: ["Next.js", "TypeScript"],
            live: "#",
            code: "#",
            featured: false,
            visible: true,
            iconName: "Globe",
        };
        updateContent((prev) => ({ ...prev, projects: [...prev.projects, newProj] }));
        setSelectedProjectIdx(content.projects.length);
    }

    const activeProject = content.projects[selectedProjectIdx] ?? content.projects[0];

    const navItems: { id: TabId; label: string; icon: React.ElementType }[] = [
        { id: "projects", label: "Projects", icon: FolderKanban },
        { id: "about", label: "About & Story", icon: User },
        { id: "experience", label: "Experience", icon: Briefcase },
        { id: "education", label: "Education & Certs", icon: GraduationCap },
        { id: "skills", label: "Skills", icon: Wrench },
        { id: "other", label: "Other & Contact", icon: Award },
        { id: "media", label: "Media Library", icon: ImageIcon },
        { id: "publish", label: "Preview & Publish", icon: Eye },
    ];

    return (
        <div className="min-h-screen flex flex-col">
            {/* Top Bar */}
            <header className="sticky top-0 z-30 bg-white dark:bg-[#12141c] border-b border-black/10 dark:border-white/10 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <span className="text-base font-semibold text-slate-900 dark:text-white">
                        Kaliza Esther CMS
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                        Signed in as {username}
                        {hasUnsaved ? " · Unsaved draft changes" : " · In sync"}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <Link href="/" target="_blank" className={btnSecondary}>
                        View Live Site
                        <ExternalLink size={13} />
                    </Link>
                    <button type="button" onClick={handleReloadLatest} className={btnSecondary}>
                        <RefreshCw size={13} />
                        Reload
                    </button>
                    <button type="button" onClick={handleSaveDraft} disabled={saving} className={btnSecondary}>
                        <Save size={13} />
                        {saving ? "Saving..." : "Save Draft"}
                    </button>
                    <button type="button" onClick={() => setTab("publish")} className={btnPrimary}>
                        <UploadCloud size={15} />
                        Publish
                    </button>
                    <button type="button" onClick={handleLogout} className={btnSecondary} title="Sign out">
                        <LogOut size={13} />
                        Log out
                    </button>
                </div>
            </header>

            {/* Status Banner */}
            {statusBanner && (
                <div
                    role="status"
                    className={`px-6 py-3 text-sm border-b flex items-start justify-between gap-4 ${
                        statusBanner.type === "error"
                            ? "bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200"
                            : statusBanner.type === "success"
                              ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                              : "bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200"
                    }`}
                >
                    <div className="space-y-1">
                        <div className="flex items-center gap-2 font-medium">
                            {statusBanner.type === "error" ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
                            <span>{statusBanner.message}</span>
                            {statusBanner.commitUrl && (
                                <a
                                    href={statusBanner.commitUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="underline ml-2"
                                >
                                    View commit
                                </a>
                            )}
                            {statusBanner.deployment?.state && (
                                <span className="ml-2 text-xs">
                                    Vercel: {statusBanner.deployment.state}
                                </span>
                            )}
                        </div>
                        {statusBanner.details && statusBanner.details.length > 0 && (
                            <ul className="list-disc pl-6 text-xs space-y-0.5">
                                {statusBanner.details.map((d, idx) => (
                                    <li key={idx}>{d}</li>
                                ))}
                            </ul>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => setStatusBanner(null)}
                        className="text-xs underline shrink-0"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {/* Main Layout */}
            <div className="flex-1 flex flex-col lg:flex-row">
                {/* Sidebar */}
                <aside className="lg:w-60 shrink-0 bg-white dark:bg-[#11131a] border-b lg:border-b-0 lg:border-r border-black/10 dark:border-white/10 p-4">
                    <nav className="flex lg:flex-col gap-1 overflow-x-auto" aria-label="CMS sections">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            const active = tab === item.id;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setTab(item.id)}
                                    className={`flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-left whitespace-nowrap transition-colors ${
                                        active
                                            ? "bg-purple-700 text-white"
                                            : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                                    }`}
                                >
                                    <Icon size={16} />
                                    {item.label}
                                </button>
                            );
                        })}
                    </nav>
                </aside>

                {/* Editor Workspace */}
                <main className="flex-1 p-6 sm:p-8 max-w-6xl w-full mx-auto">
                    {/* PROJECTS TAB */}
                    {tab === "projects" && (
                        <div className="space-y-6">
                            <div className="flex items-center justify-between">
                                <h2 className="text-xl font-semibold">Projects ({content.projects.length})</h2>
                                <button type="button" onClick={addProject} className={btnPrimary}>
                                    <Plus size={15} />
                                    Add Project
                                </button>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
                                {/* Project List with Reorder */}
                                <div className="space-y-2">
                                    {content.projects.map((p, idx) => (
                                        <div
                                            key={p.id}
                                            className={`p-3 border flex items-center justify-between gap-2 cursor-pointer ${
                                                idx === selectedProjectIdx
                                                    ? "border-purple-600 bg-purple-50/50 dark:bg-purple-950/20"
                                                    : "border-black/10 dark:border-white/10 bg-white dark:bg-[#13151d]"
                                            }`}
                                            onClick={() => setSelectedProjectIdx(idx)}
                                        >
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium truncate">{p.title}</p>
                                                <p className="text-xs text-slate-500">
                                                    {p.date} · {p.visible !== false ? "Visible" : "Hidden"}
                                                    {p.featured ? " · Featured" : ""}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    aria-label="Move up"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            projects: moveItem(prev.projects, idx, -1),
                                                        }));
                                                        if (selectedProjectIdx === idx && idx > 0) setSelectedProjectIdx(idx - 1);
                                                    }}
                                                    className="p-1 hover:text-purple-600"
                                                >
                                                    <ArrowUp size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    aria-label="Move down"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            projects: moveItem(prev.projects, idx, 1),
                                                        }));
                                                        if (selectedProjectIdx === idx && idx < content.projects.length - 1) {
                                                            setSelectedProjectIdx(idx + 1);
                                                        }
                                                    }}
                                                    className="p-1 hover:text-purple-600"
                                                >
                                                    <ArrowDown size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Project Detail Form */}
                                {activeProject && (
                                    <div className="bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 p-6 space-y-5">
                                        <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-4">
                                            <h3 className="text-lg font-semibold">Edit: {activeProject.title}</h3>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        projects: prev.projects.filter((_, i) => i !== selectedProjectIdx),
                                                    }));
                                                    setSelectedProjectIdx(Math.max(0, selectedProjectIdx - 1));
                                                }}
                                                className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                                            >
                                                <Trash2 size={14} />
                                                Delete project
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className={labelCls}>Title</label>
                                                <input
                                                    className={inputCls}
                                                    value={activeProject.title}
                                                    onChange={(e) => {
                                                        const title = e.target.value;
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            projects: prev.projects.map((p, i) =>
                                                                i === selectedProjectIdx ? { ...p, title } : p
                                                            ),
                                                        }));
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Slug (URL)</label>
                                                <input
                                                    className={inputCls}
                                                    value={activeProject.slug}
                                                    onChange={(e) => {
                                                        const slug = slugify(e.target.value);
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            projects: prev.projects.map((p, i) =>
                                                                i === selectedProjectIdx ? { ...p, slug } : p
                                                            ),
                                                        }));
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Year / Date</label>
                                                <input
                                                    className={inputCls}
                                                    value={activeProject.date}
                                                    onChange={(e) =>
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            projects: prev.projects.map((p, i) =>
                                                                i === selectedProjectIdx ? { ...p, date: e.target.value } : p
                                                            ),
                                                        }))
                                                    }
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Icon & Accent Color</label>
                                                <div className="flex gap-2">
                                                    <select
                                                        className={inputCls}
                                                        value={activeProject.iconName}
                                                        onChange={(e) =>
                                                            updateContent((prev) => ({
                                                                ...prev,
                                                                projects: prev.projects.map((p, i) =>
                                                                    i === selectedProjectIdx
                                                                        ? { ...p, iconName: e.target.value }
                                                                        : p
                                                                ),
                                                            }))
                                                        }
                                                    >
                                                        {ICON_NAMES.map((name) => (
                                                            <option key={name} value={name}>
                                                                {name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <input
                                                        type="color"
                                                        value={activeProject.hexColor || "#7c3aed"}
                                                        onChange={(e) =>
                                                            updateContent((prev) => ({
                                                                ...prev,
                                                                projects: prev.projects.map((p, i) =>
                                                                    i === selectedProjectIdx
                                                                        ? { ...p, hexColor: e.target.value }
                                                                        : p
                                                                ),
                                                            }))
                                                        }
                                                        className="w-12 h-9 border border-slate-300 dark:border-white/15 bg-transparent cursor-pointer"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-6">
                                            <label className="inline-flex items-center gap-2 text-sm">
                                                <input
                                                    type="checkbox"
                                                    checked={activeProject.visible !== false}
                                                    onChange={(e) =>
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            projects: prev.projects.map((p, i) =>
                                                                i === selectedProjectIdx
                                                                    ? { ...p, visible: e.target.checked }
                                                                    : p
                                                            ),
                                                        }))
                                                    }
                                                />
                                                Visible on live portfolio
                                            </label>
                                            <label className="inline-flex items-center gap-2 text-sm">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(activeProject.featured)}
                                                    onChange={(e) =>
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            projects: prev.projects.map((p, i) =>
                                                                i === selectedProjectIdx
                                                                    ? { ...p, featured: e.target.checked }
                                                                    : p
                                                            ),
                                                        }))
                                                    }
                                                />
                                                Featured project
                                            </label>
                                        </div>

                                        <div>
                                            <label className={labelCls}>Short Description</label>
                                            <textarea
                                                rows={3}
                                                className={inputCls}
                                                value={activeProject.description}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        projects: prev.projects.map((p, i) =>
                                                            i === selectedProjectIdx
                                                                ? { ...p, description: e.target.value }
                                                                : p
                                                        ),
                                                    }))
                                                }
                                            />
                                        </div>

                                        <div>
                                            <label className={labelCls}>Extended Description (optional)</label>
                                            <textarea
                                                rows={2}
                                                className={inputCls}
                                                value={activeProject.longDesc || ""}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        projects: prev.projects.map((p, i) =>
                                                            i === selectedProjectIdx
                                                                ? { ...p, longDesc: e.target.value }
                                                                : p
                                                        ),
                                                    }))
                                                }
                                            />
                                        </div>

                                        <div>
                                            <label className={labelCls}>Case Study (displayed on /projects/[slug])</label>
                                            <textarea
                                                rows={4}
                                                className={inputCls}
                                                placeholder="Problem, architecture decisions, challenges, and outcomes..."
                                                value={activeProject.caseStudy || ""}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        projects: prev.projects.map((p, i) =>
                                                            i === selectedProjectIdx
                                                                ? { ...p, caseStudy: e.target.value }
                                                                : p
                                                        ),
                                                    }))
                                                }
                                            />
                                        </div>

                                        <div>
                                            <label className={labelCls}>Technologies (comma-separated)</label>
                                            <input
                                                className={inputCls}
                                                value={activeProject.tech.join(", ")}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        projects: prev.projects.map((p, i) =>
                                                            i === selectedProjectIdx
                                                                ? {
                                                                      ...p,
                                                                      tech: e.target.value
                                                                          .split(",")
                                                                          .map((t) => t.trim())
                                                                          .filter(Boolean),
                                                                  }
                                                                : p
                                                        ),
                                                    }))
                                                }
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className={labelCls}>Live Demo URL (use # if unavailable)</label>
                                                <input
                                                    className={inputCls}
                                                    value={activeProject.live}
                                                    onChange={(e) =>
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            projects: prev.projects.map((p, i) =>
                                                                i === selectedProjectIdx ? { ...p, live: e.target.value } : p
                                                            ),
                                                        }))
                                                    }
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>GitHub URL (use # if private)</label>
                                                <input
                                                    className={inputCls}
                                                    value={activeProject.code}
                                                    onChange={(e) =>
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            projects: prev.projects.map((p, i) =>
                                                                i === selectedProjectIdx ? { ...p, code: e.target.value } : p
                                                            ),
                                                        }))
                                                    }
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Screenshot Image Path</label>
                                                <div className="flex gap-2">
                                                    <input
                                                        className={inputCls}
                                                        value={activeProject.image}
                                                        onChange={(e) =>
                                                            updateContent((prev) => ({
                                                                ...prev,
                                                                projects: prev.projects.map((p, i) =>
                                                                    i === selectedProjectIdx
                                                                        ? { ...p, image: e.target.value }
                                                                        : p
                                                                ),
                                                            }))
                                                        }
                                                    />
                                                    <label className={`${btnSecondary} cursor-pointer shrink-0`}>
                                                        {uploading ? "..." : "Upload"}
                                                        <input
                                                            type="file"
                                                            accept="image/*"
                                                            className="hidden"
                                                            onChange={(e) =>
                                                                handleMediaUpload(e, (url) =>
                                                                    updateContent((prev) => ({
                                                                        ...prev,
                                                                        projects: prev.projects.map((p, i) =>
                                                                            i === selectedProjectIdx
                                                                                ? { ...p, image: url }
                                                                                : p
                                                                        ),
                                                                    }))
                                                                )
                                                            }
                                                        />
                                                    </label>
                                                </div>
                                            </div>
                                            <div>
                                                <label className={labelCls}>Video Path (optional, e.g. /videos/tour.mp4)</label>
                                                <input
                                                    className={inputCls}
                                                    value={activeProject.video || ""}
                                                    onChange={(e) =>
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            projects: prev.projects.map((p, i) =>
                                                                i === selectedProjectIdx
                                                                    ? { ...p, video: e.target.value || undefined }
                                                                    : p
                                                            ),
                                                        }))
                                                    }
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ABOUT & STORY TAB */}
                    {tab === "about" && (
                        <div className="bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 p-6 space-y-6">
                            <h2 className="text-xl font-semibold">About, Story & 3D Letter</h2>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelCls}>Profile Photograph URL</label>
                                    <div className="flex gap-2">
                                        <input
                                            className={inputCls}
                                            value={content.site.profileImage}
                                            onChange={(e) =>
                                                updateContent((prev) => ({
                                                    ...prev,
                                                    site: { ...prev.site, profileImage: e.target.value },
                                                }))
                                            }
                                        />
                                        <label className={`${btnSecondary} cursor-pointer shrink-0`}>
                                            Upload
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) =>
                                                    handleMediaUpload(e, (url) =>
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            site: { ...prev.site, profileImage: url },
                                                        }))
                                                    )
                                                }
                                            />
                                        </label>
                                    </div>
                                </div>
                                <div>
                                    <label className={labelCls}>Tagline</label>
                                    <input
                                        className={inputCls}
                                        value={content.site.tagline}
                                        onChange={(e) =>
                                            updateContent((prev) => ({
                                                ...prev,
                                                site: { ...prev.site, tagline: e.target.value },
                                            }))
                                        }
                                    />
                                </div>
                            </div>

                            <div>
                                <label className={labelCls}>Homepage Bio</label>
                                <textarea
                                    rows={3}
                                    className={inputCls}
                                    value={content.about.bioText}
                                    onChange={(e) =>
                                        updateContent((prev) => ({
                                            ...prev,
                                            about: { ...prev.about, bioText: e.target.value },
                                        }))
                                    }
                                />
                            </div>

                            <div>
                                <label className={labelCls}>Storytelling Concept Title</label>
                                <input
                                    className={inputCls}
                                    value={content.about.choirTitle}
                                    onChange={(e) =>
                                        updateContent((prev) => ({
                                            ...prev,
                                            about: { ...prev.about, choirTitle: e.target.value },
                                        }))
                                    }
                                />
                            </div>

                            <div>
                                <label className={labelCls}>The Choir in My Code Story</label>
                                <textarea
                                    rows={4}
                                    className={inputCls}
                                    value={content.about.choirStory}
                                    onChange={(e) =>
                                        updateContent((prev) => ({
                                            ...prev,
                                            about: { ...prev.about, choirStory: e.target.value },
                                        }))
                                    }
                                />
                            </div>

                            <div>
                                <label className={labelCls}>Scroll Reveal Statement 1</label>
                                <textarea
                                    rows={2}
                                    className={inputCls}
                                    value={content.about.scrollRevealParagraph1}
                                    onChange={(e) =>
                                        updateContent((prev) => ({
                                            ...prev,
                                            about: { ...prev.about, scrollRevealParagraph1: e.target.value },
                                        }))
                                    }
                                />
                            </div>

                            <div>
                                <label className={labelCls}>Scroll Reveal Statement 2</label>
                                <textarea
                                    rows={2}
                                    className={inputCls}
                                    value={content.about.scrollRevealParagraph2}
                                    onChange={(e) =>
                                        updateContent((prev) => ({
                                            ...prev,
                                            about: { ...prev.about, scrollRevealParagraph2: e.target.value },
                                        }))
                                    }
                                />
                            </div>

                            <div>
                                <label className={labelCls}>3D Letter Introduction Paragraphs (separate paragraphs with a blank line)</label>
                                <textarea
                                    rows={5}
                                    className={inputCls}
                                    value={content.about.letterParagraphs.join("\n\n")}
                                    onChange={(e) =>
                                        updateContent((prev) => ({
                                            ...prev,
                                            about: {
                                                ...prev.about,
                                                letterParagraphs: e.target.value
                                                    .split(/\n\s*\n/)
                                                    .map((p) => p.trim())
                                                    .filter(Boolean),
                                            },
                                        }))
                                    }
                                />
                            </div>
                        </div>
                    )}

                    {/* EXPERIENCE TAB */}
                    {tab === "experience" && (
                        <div className="space-y-5">
                            <div className="flex items-center justify-between">
                                <h2 className="text-xl font-semibold">Experience ({content.experience.length})</h2>
                                <button
                                    type="button"
                                    className={btnPrimary}
                                    onClick={() => {
                                        const nextId = Math.max(0, ...content.experience.map((e) => e.id)) + 1;
                                        const entry: CmsExperience = {
                                            id: nextId,
                                            role: "New Role",
                                            organization: "Organization",
                                            period: String(new Date().getFullYear()),
                                            statusLabel: "Role",
                                            description: "Description of impact and work.",
                                            responsibilities: ["Key responsibility"],
                                            skills: ["Leadership"],
                                            accent: "purple",
                                        };
                                        updateContent((prev) => ({ ...prev, experience: [...prev.experience, entry] }));
                                    }}
                                >
                                    <Plus size={15} />
                                    Add Position
                                </button>
                            </div>

                            {content.experience.map((exp, idx) => (
                                <div
                                    key={exp.id}
                                    className="bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 p-5 space-y-4"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-semibold text-sm">
                                            {exp.role} @ {exp.organization}
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        experience: moveItem(prev.experience, idx, -1),
                                                    }))
                                                }
                                                className="p-1 hover:text-purple-600"
                                            >
                                                <ArrowUp size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        experience: moveItem(prev.experience, idx, 1),
                                                    }))
                                                }
                                                className="p-1 hover:text-purple-600"
                                            >
                                                <ArrowDown size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        experience: prev.experience.filter((_, i) => i !== idx),
                                                    }))
                                                }
                                                className="text-red-600 p-1"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <label className={labelCls}>Role</label>
                                            <input
                                                className={inputCls}
                                                value={exp.role}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        experience: prev.experience.map((item, i) =>
                                                            i === idx ? { ...item, role: e.target.value } : item
                                                        ),
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Organization</label>
                                            <input
                                                className={inputCls}
                                                value={exp.organization}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        experience: prev.experience.map((item, i) =>
                                                            i === idx ? { ...item, organization: e.target.value } : item
                                                        ),
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Period</label>
                                            <input
                                                className={inputCls}
                                                value={exp.period}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        experience: prev.experience.map((item, i) =>
                                                            i === idx ? { ...item, period: e.target.value } : item
                                                        ),
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Description</label>
                                        <textarea
                                            rows={2}
                                            className={inputCls}
                                            value={exp.description}
                                            onChange={(e) =>
                                                updateContent((prev) => ({
                                                    ...prev,
                                                    experience: prev.experience.map((item, i) =>
                                                        i === idx ? { ...item, description: e.target.value } : item
                                                    ),
                                                }))
                                            }
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Responsibilities (one per line)</label>
                                        <textarea
                                            rows={3}
                                            className={inputCls}
                                            value={exp.responsibilities.join("\n")}
                                            onChange={(e) =>
                                                updateContent((prev) => ({
                                                    ...prev,
                                                    experience: prev.experience.map((item, i) =>
                                                        i === idx
                                                            ? {
                                                                  ...item,
                                                                  responsibilities: e.target.value
                                                                      .split("\n")
                                                                      .map((r) => r.trim())
                                                                      .filter(Boolean),
                                                              }
                                                            : item
                                                    ),
                                                }))
                                            }
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* EDUCATION & CERTIFICATES TAB */}
                    {tab === "education" && (
                        <div className="space-y-8">
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-xl font-semibold">Education ({content.education.length})</h2>
                                    <button
                                        type="button"
                                        className={btnPrimary}
                                        onClick={() => {
                                            const nextId = Math.max(0, ...content.education.map((e) => e.id)) + 1;
                                            const entry: CmsEducation = {
                                                id: nextId,
                                                institution: "New Institution",
                                                program: "Program",
                                                status: "completed",
                                                statusLabel: "Completed",
                                                date: "2026",
                                                description: "Academic summary.",
                                                highlights: ["Focus area"],
                                                image: "/logo_rca.png",
                                                logo: "/logo_rca.png",
                                                accent: "purple",
                                            };
                                            updateContent((prev) => ({ ...prev, education: [...prev.education, entry] }));
                                        }}
                                    >
                                        <Plus size={15} />
                                        Add Education
                                    </button>
                                </div>
                                {content.education.map((edu, idx) => (
                                    <div
                                        key={edu.id}
                                        className="bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 p-5 space-y-3"
                                    >
                                        <div className="flex justify-between items-center">
                                            <span className="font-semibold text-sm">{edu.institution}</span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        education: prev.education.filter((_, i) => i !== idx),
                                                    }))
                                                }
                                                className="text-red-600 p-1"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            <input
                                                className={inputCls}
                                                value={edu.institution}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        education: prev.education.map((item, i) =>
                                                            i === idx ? { ...item, institution: e.target.value } : item
                                                        ),
                                                    }))
                                                }
                                            />
                                            <input
                                                className={inputCls}
                                                value={edu.program}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        education: prev.education.map((item, i) =>
                                                            i === idx ? { ...item, program: e.target.value } : item
                                                        ),
                                                    }))
                                                }
                                            />
                                            <input
                                                className={inputCls}
                                                value={edu.date}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        education: prev.education.map((item, i) =>
                                                            i === idx ? { ...item, date: e.target.value } : item
                                                        ),
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-xl font-semibold">
                                        Certifications & Achievements ({content.certificates.length})
                                    </h2>
                                    <button
                                        type="button"
                                        className={btnPrimary}
                                        onClick={() => {
                                            const nextId = Math.max(0, ...content.certificates.map((c) => c.id)) + 1;
                                            const cert: CmsCertificate = {
                                                id: nextId,
                                                title: "New Certification",
                                                issuer: "Issuer",
                                                date: "2026",
                                                description: "Certification details.",
                                                image: "/certificates/AGCCI.jpg",
                                            };
                                            updateContent((prev) => ({
                                                ...prev,
                                                certificates: [...prev.certificates, cert],
                                            }));
                                        }}
                                    >
                                        <Plus size={15} />
                                        Add Certificate
                                    </button>
                                </div>
                                {content.certificates.map((cert, idx) => (
                                    <div
                                        key={cert.id}
                                        className="bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 p-5 space-y-3"
                                    >
                                        <div className="flex justify-between items-center">
                                            <span className="font-semibold text-sm">{cert.title}</span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        certificates: prev.certificates.filter((_, i) => i !== idx),
                                                    }))
                                                }
                                                className="text-red-600 p-1"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            <input
                                                className={inputCls}
                                                value={cert.title}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        certificates: prev.certificates.map((item, i) =>
                                                            i === idx ? { ...item, title: e.target.value } : item
                                                        ),
                                                    }))
                                                }
                                            />
                                            <input
                                                className={inputCls}
                                                value={cert.issuer}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        certificates: prev.certificates.map((item, i) =>
                                                            i === idx ? { ...item, issuer: e.target.value } : item
                                                        ),
                                                    }))
                                                }
                                            />
                                            <input
                                                className={inputCls}
                                                value={cert.date}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        certificates: prev.certificates.map((item, i) =>
                                                            i === idx ? { ...item, date: e.target.value } : item
                                                        ),
                                                    }))
                                                }
                                            />
                                        </div>
                                        <input
                                            className={inputCls}
                                            value={cert.image}
                                            onChange={(e) =>
                                                updateContent((prev) => ({
                                                    ...prev,
                                                    certificates: prev.certificates.map((item, i) =>
                                                        i === idx ? { ...item, image: e.target.value } : item
                                                    ),
                                                }))
                                            }
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* SKILLS TAB */}
                    {tab === "skills" && (
                        <div className="space-y-5">
                            <div className="flex items-center justify-between">
                                <h2 className="text-xl font-semibold">Skill Categories ({content.skills.length})</h2>
                                <button
                                    type="button"
                                    className={btnPrimary}
                                    onClick={() => {
                                        const nextId = Math.max(-1, ...content.skills.map((s) => s.id)) + 1;
                                        const cat: CmsSkillCategory = {
                                            id: nextId,
                                            label: "New Skill Group",
                                            desc: "Short description",
                                            statusLabel: "Core Stack",
                                            group: "core",
                                            iconName: "Code2",
                                            color: "#7c3aed",
                                            shadow: "rgba(124, 58, 237, 0.35)",
                                            tags: ["Skill 1"],
                                        };
                                        updateContent((prev) => ({ ...prev, skills: [...prev.skills, cat] }));
                                    }}
                                >
                                    <Plus size={15} />
                                    Add Category
                                </button>
                            </div>
                            {content.skills.map((cat, idx) => (
                                <div
                                    key={cat.id}
                                    className="bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 p-5 space-y-3"
                                >
                                    <div className="flex justify-between items-center">
                                        <span className="font-semibold text-sm">{cat.label}</span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateContent((prev) => ({
                                                    ...prev,
                                                    skills: prev.skills.filter((_, i) => i !== idx),
                                                }))
                                            }
                                            className="text-red-600 p-1"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <input
                                            className={inputCls}
                                            value={cat.label}
                                            onChange={(e) =>
                                                updateContent((prev) => ({
                                                    ...prev,
                                                    skills: prev.skills.map((item, i) =>
                                                        i === idx ? { ...item, label: e.target.value } : item
                                                    ),
                                                }))
                                            }
                                        />
                                        <input
                                            className={inputCls}
                                            value={cat.desc}
                                            onChange={(e) =>
                                                updateContent((prev) => ({
                                                    ...prev,
                                                    skills: prev.skills.map((item, i) =>
                                                        i === idx ? { ...item, desc: e.target.value } : item
                                                    ),
                                                }))
                                            }
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Skills (comma-separated)</label>
                                        <input
                                            className={inputCls}
                                            value={cat.tags.join(", ")}
                                            onChange={(e) =>
                                                updateContent((prev) => ({
                                                    ...prev,
                                                    skills: prev.skills.map((item, i) =>
                                                        i === idx
                                                            ? {
                                                                  ...item,
                                                                  tags: e.target.value
                                                                      .split(",")
                                                                      .map((t) => t.trim())
                                                                      .filter(Boolean),
                                                              }
                                                            : item
                                                    ),
                                                }))
                                            }
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* OTHER & CONTACT TAB */}
                    {tab === "other" && (
                        <div className="space-y-8">
                            <div className="bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 p-6 space-y-4">
                                <h2 className="text-xl font-semibold">Contact & Social Links</h2>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <label className={labelCls}>Email</label>
                                        <input
                                            className={inputCls}
                                            value={content.site.email}
                                            onChange={(e) =>
                                                updateContent((prev) => ({
                                                    ...prev,
                                                    site: { ...prev.site, email: e.target.value },
                                                }))
                                            }
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Phone</label>
                                        <input
                                            className={inputCls}
                                            value={content.site.phone}
                                            onChange={(e) =>
                                                updateContent((prev) => ({
                                                    ...prev,
                                                    site: { ...prev.site, phone: e.target.value },
                                                }))
                                            }
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Location</label>
                                        <input
                                            className={inputCls}
                                            value={content.site.location}
                                            onChange={(e) =>
                                                updateContent((prev) => ({
                                                    ...prev,
                                                    site: { ...prev.site, location: e.target.value },
                                                }))
                                            }
                                        />
                                    </div>
                                </div>
                            </div>

                            {(["leadership", "activities", "awards", "publications"] as const).map((groupKey) => (
                                <div
                                    key={groupKey}
                                    className="bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 p-6 space-y-4"
                                >
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-lg font-semibold capitalize">
                                            {groupKey} ({content.other[groupKey].length})
                                        </h3>
                                        <button
                                            type="button"
                                            className={btnSecondary}
                                            onClick={() => {
                                                const list = content.other[groupKey];
                                                const nextId = Math.max(0, ...list.map((i) => i.id)) + 1;
                                                const nextItem: CmsHighlightItem = {
                                                    id: nextId,
                                                    title: `New ${groupKey.slice(0, -1)}`,
                                                    organization: "",
                                                    date: "2026",
                                                    description: "Details...",
                                                };
                                                updateContent((prev) => ({
                                                    ...prev,
                                                    other: {
                                                        ...prev.other,
                                                        [groupKey]: [...prev.other[groupKey], nextItem],
                                                    },
                                                }));
                                            }}
                                        >
                                            <Plus size={14} />
                                            Add
                                        </button>
                                    </div>
                                    {content.other[groupKey].map((item, idx) => (
                                        <div key={item.id} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                                            <input
                                                className={inputCls}
                                                value={item.title}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        other: {
                                                            ...prev.other,
                                                            [groupKey]: prev.other[groupKey].map((x, i) =>
                                                                i === idx ? { ...x, title: e.target.value } : x
                                                            ),
                                                        },
                                                    }))
                                                }
                                            />
                                            <input
                                                className={inputCls}
                                                value={item.description}
                                                onChange={(e) =>
                                                    updateContent((prev) => ({
                                                        ...prev,
                                                        other: {
                                                            ...prev.other,
                                                            [groupKey]: prev.other[groupKey].map((x, i) =>
                                                                i === idx ? { ...x, description: e.target.value } : x
                                                            ),
                                                        },
                                                    }))
                                                }
                                            />
                                            <div className="flex gap-2">
                                                <input
                                                    className={inputCls}
                                                    value={item.date || ""}
                                                    placeholder="Date"
                                                    onChange={(e) =>
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            other: {
                                                                ...prev.other,
                                                                [groupKey]: prev.other[groupKey].map((x, i) =>
                                                                    i === idx ? { ...x, date: e.target.value } : x
                                                                ),
                                                            },
                                                        }))
                                                    }
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            other: {
                                                                ...prev.other,
                                                                [groupKey]: prev.other[groupKey].filter(
                                                                    (_, i) => i !== idx
                                                                ),
                                                            },
                                                        }))
                                                    }
                                                    className="text-red-600 px-2"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                    )}

                    {/* MEDIA LIBRARY TAB */}
                    {tab === "media" && (
                        <div className="space-y-6">
                            <div className="bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 p-6 space-y-4">
                                <h2 className="text-xl font-semibold">Upload Image</h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Validated PNG, JPEG, WebP, GIF, or AVIF up to 5 MB. Committed directly to{" "}
                                    <code className="font-mono">/public/uploads/</code> so assets persist across Vercel
                                    deployments.
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                                    <div>
                                        <label className={labelCls}>Alt text</label>
                                        <input
                                            className={inputCls}
                                            placeholder="Describe this image"
                                            value={uploadAlt}
                                            onChange={(e) => setUploadAlt(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Category</label>
                                        <select
                                            className={inputCls}
                                            value={uploadCategory}
                                            onChange={(e) =>
                                                setUploadCategory(e.target.value as CmsMediaItem["category"])
                                            }
                                        >
                                            <option value="projects">Projects</option>
                                            <option value="profile">Profile</option>
                                            <option value="certificates">Certificates</option>
                                            <option value="general">General</option>
                                        </select>
                                    </div>
                                    <label className={`${btnPrimary} justify-center cursor-pointer`}>
                                        <UploadCloud size={15} />
                                        {uploading ? "Uploading..." : "Choose & Upload Image"}
                                        <input
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                                            className="hidden"
                                            disabled={uploading}
                                            onChange={(e) => handleMediaUpload(e)}
                                        />
                                    </label>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {content.media.map((item) => (
                                    <div
                                        key={item.id}
                                        className="bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 overflow-hidden flex flex-col"
                                    >
                                        <div className="h-40 bg-slate-100 dark:bg-black/40 flex items-center justify-center overflow-hidden">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={item.url}
                                                alt={item.alt}
                                                className="w-full h-full object-contain"
                                            />
                                        </div>
                                        <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                                            <div>
                                                <p className="text-xs font-mono truncate text-slate-600 dark:text-slate-300">
                                                    {item.url}
                                                </p>
                                                <input
                                                    className={`${inputCls} mt-2`}
                                                    value={item.alt}
                                                    aria-label={`Alt text for ${item.filename}`}
                                                    onChange={(e) =>
                                                        updateContent((prev) => ({
                                                            ...prev,
                                                            media: prev.media.map((m) =>
                                                                m.id === item.id ? { ...m, alt: e.target.value } : m
                                                            ),
                                                        }))
                                                    }
                                                />
                                            </div>
                                            <div className="flex items-center justify-between pt-2">
                                                <button
                                                    type="button"
                                                    onClick={() => navigator.clipboard?.writeText(item.url)}
                                                    className="text-xs text-purple-700 dark:text-purple-400 hover:underline"
                                                >
                                                    Copy URL
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteMedia(item)}
                                                    className="text-xs text-red-600 hover:underline"
                                                >
                                                    Remove
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* PREVIEW & PUBLISH TAB */}
                    {tab === "publish" && (
                        <div className="space-y-6">
                            <div className="bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 p-6 space-y-5">
                                <h2 className="text-xl font-semibold">Publish to GitHub & Vercel</h2>
                                <p className="text-sm text-slate-600 dark:text-slate-400">
                                    Target repository:{" "}
                                    <span className="font-mono text-slate-900 dark:text-white">
                                        {githubTarget || "Not configured (local-only mode)"}
                                    </span>
                                </p>

                                <div>
                                    <label className={labelCls}>Commit message</label>
                                    <input
                                        className={inputCls}
                                        placeholder="e.g. feat(projects): add new project case study"
                                        value={commitMessage}
                                        onChange={(e) => setCommitMessage(e.target.value)}
                                    />
                                </div>

                                <div className="flex flex-wrap gap-3">
                                    <button
                                        type="button"
                                        onClick={handleSaveDraft}
                                        disabled={saving}
                                        className={btnSecondary}
                                    >
                                        <Save size={14} />
                                        {saving ? "Saving draft..." : "Save Draft"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handlePublish}
                                        disabled={publishing}
                                        className={btnPrimary}
                                    >
                                        <UploadCloud size={15} />
                                        {publishing ? "Publishing..." : "Publish Changes"}
                                    </button>
                                </div>
                            </div>

                            {/* Draft Preview Summary */}
                            <div className="bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 p-6 space-y-4">
                                <h3 className="text-lg font-semibold">Draft Preview Summary</h3>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                                    <div className="p-3 bg-slate-50 dark:bg-white/5">
                                        <p className="text-xs text-slate-500">Visible Projects</p>
                                        <p className="text-xl font-semibold">
                                            {content.projects.filter((p) => p.visible !== false).length} /{" "}
                                            {content.projects.length}
                                        </p>
                                    </div>
                                    <div className="p-3 bg-slate-50 dark:bg-white/5">
                                        <p className="text-xs text-slate-500">Experience</p>
                                        <p className="text-xl font-semibold">{content.experience.length}</p>
                                    </div>
                                    <div className="p-3 bg-slate-50 dark:bg-white/5">
                                        <p className="text-xs text-slate-500">Certificates</p>
                                        <p className="text-xl font-semibold">{content.certificates.length}</p>
                                    </div>
                                    <div className="p-3 bg-slate-50 dark:bg-white/5">
                                        <p className="text-xs text-slate-500">Media Assets</p>
                                        <p className="text-xl font-semibold">{content.media.length}</p>
                                    </div>
                                </div>

                                <div className="pt-2 space-y-2">
                                    <p className="text-xs font-medium text-slate-500">Projects order & visibility</p>
                                    {content.projects.map((p) => (
                                        <div
                                            key={p.id}
                                            className="flex items-center justify-between text-sm py-1.5 border-b border-black/5 dark:border-white/5"
                                        >
                                            <span>
                                                {p.title}{" "}
                                                <span className="text-xs text-slate-500">(/projects/{p.slug})</span>
                                            </span>
                                            <span className="text-xs text-slate-500">
                                                {p.visible !== false ? "Published" : "Hidden"}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
