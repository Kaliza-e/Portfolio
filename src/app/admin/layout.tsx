import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Portfolio CMS",
    description: "Private content management dashboard for Kaliza Esther Portfolio.",
    robots: {
        index: false,
        follow: false,
    },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="min-h-screen bg-[#f6f4f0] dark:bg-[#0c0d12] text-slate-900 dark:text-slate-100">
            {children}
        </div>
    );
}
