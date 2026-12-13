"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, ArrowLeft, AlertCircle } from "lucide-react";

export default function AdminLoginPage() {
    const router = useRouter();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [missingEnv, setMissingEnv] = useState<string[]>([]);

    useEffect(() => {
        fetch("/api/admin/session")
            .then((res) => res.json())
            .then((data: { authenticated?: boolean; configured?: boolean; missingEnv?: string[] }) => {
                if (data.authenticated) {
                    router.replace("/admin");
                    return;
                }
                if (data.configured === false && Array.isArray(data.missingEnv)) {
                    setMissingEnv(data.missingEnv);
                }
            })
            .catch(() => {});
    }, [router]);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError(null);
        setSubmitting(true);

        try {
            const res = await fetch("/api/admin/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password }),
            });
            const data = (await res.json()) as { authenticated?: boolean; error?: string };

            if (!res.ok || !data.authenticated) {
                setError(data.error || "Sign in failed.");
                setSubmitting(false);
                return;
            }

            router.replace("/admin");
            router.refresh();
        } catch {
            setError("Network error while signing in. Please try again.");
            setSubmitting(false);
        }
    }

    return (
        <main className="min-h-screen flex items-center justify-center px-6 py-16">
            <div className="w-full max-w-md bg-white dark:bg-[#13151d] border border-black/10 dark:border-white/10 p-8 sm:p-10 shadow-lg">
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 hover:text-purple-700 dark:hover:text-purple-400 mb-8 transition-colors"
                >
                    <ArrowLeft size={15} />
                    Back to portfolio
                </Link>

                <div className="flex items-center gap-3 mb-2">
                    <div className="w-9 h-9 bg-purple-700/10 text-purple-700 dark:text-purple-400 flex items-center justify-center">
                        <Lock size={18} />
                    </div>
                    <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
                        Private Portfolio CMS
                    </h1>
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-7">
                    Sign in to manage projects, experience, education, media, and publish updates.
                </p>

                {missingEnv.length > 0 && (
                    <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-sm text-amber-900 dark:text-amber-200 space-y-1.5">
                        <p className="font-semibold">Server setup required</p>
                        <p>
                            Configure these environment variables in <code className="font-mono text-xs">.env.local</code> (or Vercel Environment Variables):
                        </p>
                        <p className="font-mono text-xs">{missingEnv.join(", ")}</p>
                    </div>
                )}

                {error && (
                    <div
                        role="alert"
                        className="mb-6 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-sm text-red-800 dark:text-red-200 flex items-start gap-2.5"
                    >
                        <AlertCircle size={16} className="shrink-0 mt-0.5" />
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label
                            htmlFor="admin-username"
                            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                            Username
                        </label>
                        <input
                            id="admin-username"
                            type="text"
                            autoComplete="username"
                            required
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#0c0d12] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-purple-600"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="admin-password"
                            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                            Password
                        </label>
                        <input
                            id="admin-password"
                            type="password"
                            autoComplete="current-password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#0c0d12] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-purple-600"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={submitting || missingEnv.length > 0}
                        className="w-full py-2.5 px-4 bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white text-sm font-medium transition-colors"
                    >
                        {submitting ? "Signing in..." : "Sign in"}
                    </button>
                </form>
            </div>
        </main>
    );
}
