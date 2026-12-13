import portfolioData from "../../content/portfolio.json";

export interface Certificate {
    id: number;
    title: string;
    issuer: string;
    date: string;
    description: string;
    /** Certificate image (PNG/JPG) or PDF path for preview + lightbox */
    image: string;
}

export const certificates: Certificate[] = portfolioData.certificates;

export function isCertificatePdf(path: string) {
    return path.toLowerCase().endsWith(".pdf");
}

/** Safe URL for certificate assets (handles spaces and special chars in filenames). */
export function certificateAssetUrl(path: string) {
    return encodeURI(path);
}
