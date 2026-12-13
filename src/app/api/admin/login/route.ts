import { NextResponse } from "next/server";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import {
    attachSessionCookies,
    createSessionToken,
    isAuthConfigured,
    verifyAdminCredentials,
} from "@/lib/cms/auth";

export async function POST(request: Request) {
    const configStatus = isAuthConfigured();
    if (!configStatus.ok) {
        return NextResponse.json(
            {
                error: `Admin authentication is not configured. Missing environment variables: ${configStatus.missing.join(", ")}`,
            },
            { status: 503 }
        );
    }

    const ip = getClientIp(request);
    const limitResult = await rateLimit(`admin-login:${ip}`, {
        limit: 5,
        windowMs: 15 * 60 * 1000,
    });

    if (!limitResult.ok) {
        return NextResponse.json(
            { error: "Too many login attempts. Please wait 15 minutes and try again." },
            { status: 429 }
        );
    }

    try {
        const body = (await request.json()) as { username?: unknown; password?: unknown };
        const username = typeof body.username === "string" ? body.username : "";
        const password = typeof body.password === "string" ? body.password : "";

        if (!username || !password) {
            return NextResponse.json(
                { error: "Username and password are required." },
                { status: 400 }
            );
        }

        if (!verifyAdminCredentials(username, password)) {
            return NextResponse.json(
                { error: "Invalid username or password." },
                { status: 401 }
            );
        }

        const created = createSessionToken(username.trim());
        if (!created) {
            return NextResponse.json(
                { error: "Unable to create session. Check ADMIN_SESSION_SECRET." },
                { status: 500 }
            );
        }

        const response = NextResponse.json({
            authenticated: true,
            username: created.session.sub,
            expiresAt: created.session.exp * 1000,
            csrf: created.session.csrf,
        });
        attachSessionCookies(response, created.token, created.session.csrf);
        return response;
    } catch {
        return NextResponse.json({ error: "Invalid login payload." }, { status: 400 });
    }
}
