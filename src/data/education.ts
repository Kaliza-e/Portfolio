import portfolioData from "../../content/portfolio.json";

export interface EducationEntry {
    id: number;
    institution: string;
    program: string;
    status: "current" | "completed";
    statusLabel: string;
    date: string;
    description: string;
    highlights: string[];
    image: string;
    logo: string;
    accent: "purple" | "cyan" | "blue";
}

export const educationEntries: EducationEntry[] = portfolioData.education as EducationEntry[];

export const accentStyles = {
    purple: {
        gradient: "from-neonPurple/20 to-neonPurple/5",
        border: "border-neonPurple/30",
        badge: "bg-neonPurple/15 text-neonPurple border-neonPurple/25",
        dot: "bg-neonPurple shadow-[0_0_20px_rgba(168,85,247,0.8)]",
        line: "from-neonPurple to-neonPurple/40",
    },
    cyan: {
        gradient: "from-neonCyan/20 to-neonCyan/5",
        border: "border-neonCyan/30",
        badge: "bg-neonCyan/15 text-neonCyan border-neonCyan/25",
        dot: "bg-neonCyan shadow-[0_0_20px_rgba(6,182,212,0.8)]",
        line: "from-neonCyan to-neonCyan/40",
    },
    blue: {
        gradient: "from-neonBlue/20 to-neonBlue/5",
        border: "border-neonBlue/30",
        badge: "bg-neonBlue/15 text-neonBlue border-neonBlue/25",
        dot: "bg-neonBlue shadow-[0_0_20px_rgba(59,130,246,0.8)]",
        line: "from-neonBlue to-neonBlue/40",
    },
} as const;
