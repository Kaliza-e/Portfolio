import {
    Globe,
    Users,
    Utensils,
    Music,
    BookOpen,
    Shield,
    MapPin,
    Code2,
    Server,
    Database,
    Smartphone,
    Palette,
    Terminal,
    Cloud,
    Box,
    Layers,
    Sparkles,
    Briefcase,
    Award,
    type LucideIcon,
} from "lucide-react";

export const ICON_REGISTRY: Record<string, LucideIcon> = {
    Globe,
    Users,
    Utensils,
    Music,
    BookOpen,
    Shield,
    MapPin,
    Code2,
    Server,
    Database,
    Smartphone,
    Palette,
    Terminal,
    Cloud,
    Box,
    Layers,
    Sparkles,
    Briefcase,
    Award,
};

export const ICON_NAMES = Object.keys(ICON_REGISTRY);

export function resolveIcon(name?: string): LucideIcon {
    if (!name) return Globe;
    return ICON_REGISTRY[name] ?? Globe;
}
