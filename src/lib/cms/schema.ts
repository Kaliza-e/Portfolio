import { z } from "zod";

export const socialLinkSchema = z.object({
    name: z.string().min(1).max(40),
    href: z.string().min(1).max(500),
});

export const siteContentSchema = z.object({
    name: z.string().min(1).max(120),
    title: z.string().min(1).max(180),
    tagline: z.string().min(1).max(200),
    description: z.string().min(1).max(600),
    heroBio: z.string().min(1).max(600),
    profileBio: z.string().min(1).max(1200),
    problemStatement: z.string().min(1).max(600),
    email: z.string().email().max(254),
    phone: z.string().min(1).max(40),
    location: z.string().min(1).max(120),
    profileImage: z.string().min(1).max(400),
    resumePath: z.string().min(1).max(400),
    resumeLabel: z.string().min(1).max(80),
    resumeDownloadName: z.string().min(1).max(120),
    instagram: z.string().min(1).max(300),
    instagramHandle: z.string().min(1).max(120),
    socials: z.array(socialLinkSchema),
});

export const aboutContentSchema = z.object({
    bioText: z.string().min(1).max(1500),
    choirTitle: z.string().min(1).max(120),
    choirStory: z.string().min(1).max(2000),
    journeyParagraphs: z.array(z.string().min(1).max(2000)),
    closingNote: z.string().min(1).max(1500),
    letterGreeting: z.string().min(1).max(140),
    letterParagraphs: z.array(z.string().min(1).max(1500)),
    scrollRevealParagraph1: z.string().min(1).max(600),
    scrollRevealParagraph2: z.string().min(1).max(600),
});

export const cmsProjectSchema = z.object({
    id: z.number().int().positive(),
    slug: z.string().min(1).max(80).regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, and hyphens"),
    title: z.string().min(1).max(140),
    date: z.string().min(1).max(30),
    description: z.string().min(1).max(800),
    longDesc: z.string().max(2000).optional(),
    caseStudy: z.string().max(10000).optional(),
    image: z.string().min(1).max(400),
    video: z.string().max(400).optional(),
    poster: z.string().max(400).optional(),
    hexColor: z.string().max(30).optional(),
    tech: z.array(z.string().min(1).max(60)),
    live: z.string().min(1).max(500),
    code: z.string().min(1).max(500),
    featured: z.boolean().optional(),
    visible: z.boolean().default(true),
    iconName: z.string().min(1).max(40).default("Globe"),
});

export const cmsExperienceSchema = z.object({
    id: z.number().int().positive(),
    role: z.string().min(1).max(140),
    organization: z.string().min(1).max(160),
    period: z.string().min(1).max(60),
    statusLabel: z.string().max(80).optional(),
    description: z.string().min(1).max(1200),
    responsibilities: z.array(z.string().min(1).max(400)),
    skills: z.array(z.string().min(1).max(60)),
    accent: z.enum(["purple", "cyan", "blue"]),
});

export const cmsEducationSchema = z.object({
    id: z.number().int().positive(),
    institution: z.string().min(1).max(160),
    program: z.string().min(1).max(180),
    status: z.enum(["current", "completed"]),
    statusLabel: z.string().min(1).max(60),
    date: z.string().min(1).max(40),
    description: z.string().min(1).max(1200),
    highlights: z.array(z.string().min(1).max(80)),
    image: z.string().min(1).max(400),
    logo: z.string().min(1).max(400),
    accent: z.enum(["purple", "cyan", "blue"]),
});

export const cmsCertificateSchema = z.object({
    id: z.number().int().positive(),
    title: z.string().min(1).max(180),
    issuer: z.string().min(1).max(140),
    date: z.string().min(1).max(40),
    description: z.string().min(1).max(1000),
    image: z.string().min(1).max(400),
});

export const cmsSkillCategorySchema = z.object({
    id: z.number().int().nonnegative(),
    label: z.string().min(1).max(100),
    desc: z.string().min(1).max(300),
    statusLabel: z.string().min(1).max(100),
    group: z.enum(["core", "design", "tools", "emerging"]),
    iconName: z.string().min(1).max(40),
    color: z.string().min(1).max(30),
    shadow: z.string().min(1).max(60),
    tags: z.array(z.string().min(1).max(60)),
});

export const cmsHighlightItemSchema = z.object({
    id: z.number().int().positive(),
    title: z.string().min(1).max(160),
    organization: z.string().max(140).optional(),
    date: z.string().max(40).optional(),
    description: z.string().min(1).max(1000),
    url: z.string().max(500).optional(),
});

export const cmsMediaItemSchema = z.object({
    id: z.string().min(1).max(80),
    filename: z.string().min(1).max(200),
    url: z.string().min(1).max(400),
    alt: z.string().max(240),
    category: z.enum(["projects", "profile", "certificates", "general"]).default("general"),
    size: z.number().int().nonnegative(),
    mimeType: z.string().min(1).max(80),
    uploadedAt: z.string().min(1).max(60),
});

export const portfolioContentSchema = z.object({
    site: siteContentSchema,
    about: aboutContentSchema,
    projects: z.array(cmsProjectSchema),
    experience: z.array(cmsExperienceSchema),
    education: z.array(cmsEducationSchema),
    certificates: z.array(cmsCertificateSchema),
    skills: z.array(cmsSkillCategorySchema),
    other: z.object({
        leadership: z.array(cmsHighlightItemSchema),
        activities: z.array(cmsHighlightItemSchema),
        awards: z.array(cmsHighlightItemSchema),
        publications: z.array(cmsHighlightItemSchema),
    }),
    media: z.array(cmsMediaItemSchema),
    meta: z.object({
        updatedAt: z.string(),
        publishedAt: z.string().optional(),
        lastCommitSha: z.string().optional(),
        lastCommitMessage: z.string().optional(),
    }),
});

export type PortfolioContent = z.infer<typeof portfolioContentSchema>;
export type CmsProject = z.infer<typeof cmsProjectSchema>;
export type CmsExperience = z.infer<typeof cmsExperienceSchema>;
export type CmsEducation = z.infer<typeof cmsEducationSchema>;
export type CmsCertificate = z.infer<typeof cmsCertificateSchema>;
export type CmsSkillCategory = z.infer<typeof cmsSkillCategorySchema>;
export type CmsHighlightItem = z.infer<typeof cmsHighlightItemSchema>;
export type CmsMediaItem = z.infer<typeof cmsMediaItemSchema>;
