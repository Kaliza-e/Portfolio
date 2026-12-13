import { NextResponse } from "next/server";
import { clearSessionCookies, requireAdminRequest } from "@/lib/cms/auth";

export async function POST(request: Request) {
    const auth = await requireAdminRequest(request, { requireCsrf: true });
    if ("error" in auth) return auth.error;

    const response = NextResponse.json({ authenticated: false });
    clearSessionCookies(response);
    return response;
}
