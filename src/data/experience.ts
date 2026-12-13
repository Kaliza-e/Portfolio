import portfolioData from "../../content/portfolio.json";

export interface ExperienceEntry {
    id: number;
    role: string;
    organization: string;
    period: string;
    statusLabel?: string;
    description: string;
    responsibilities: string[];
    skills: string[];
    accent: "purple" | "cyan" | "blue";
}

export const experienceEntries: ExperienceEntry[] = portfolioData.experience as ExperienceEntry[];
