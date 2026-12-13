import portfolioData from "../../content/portfolio.json";

export const siteConfig = {
    ...portfolioData.site,
    url: process.env.NEXT_PUBLIC_SITE_URL || "https://kaliza-esther.vercel.app",
};

export const aboutContent = portfolioData.about;
export const otherContent = portfolioData.other;

export const projectCountLabel = (count: number) => `${count}+`;
