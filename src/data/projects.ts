import type { LucideIcon } from "lucide-react";
import portfolioData from "../../content/portfolio.json";
import { resolveIcon } from "@/lib/cms/icons";

export interface Project {
    id: number;
    slug: string;
    title: string;
    date: string;
    description: string;
    longDesc?: string;
    caseStudy?: string;
    image: string;
    video?: string;
    poster?: string;
    hexColor?: string;
    tech: string[];
    live: string;
    code: string;
    featured?: boolean;
    visible?: boolean;
    icon: LucideIcon;
}

export const allProjects: Project[] = portfolioData.projects.map((p) => ({
    ...p,
    icon: resolveIcon(p.iconName),
}));

export const projects: Project[] = allProjects.filter((p) => p.visible !== false);
