import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "ke_admin_session";
export const CSRF_COOKIE_NAME = "ke_admin_csrf";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export interface AdminSession {
    sub: string;
    iat: number;
    exp: number;
    csrf: string;
}

export function isAuthConfigured(): { ok: boolean; missing: string[] } {
    const missing: string[] = [];
    if (!process.env.ADMIN_USERNAME) missing.push("ADMIN_USERNAME");
    if (!process.env.ADMIN_PASSWORD_HASH && !process.env.ADMIN_PASSWORD) {
        missing.push("ADMIN_PASSWORD_HASH");
    }
    if (!process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET.length < 32) {
        missing.push("ADMIN_SESSION_SECRET (min 32 chars)");
    }
    return { ok: missing.length === 0, missing };
}

function getSessionSecret(): Buffer | null {
    const secret = process.env.ADMIN_SESSION_SECRET;
    if (!secret || secret.length < 32) return null;
    return Buffer.from(secret, "utf8");
}

function safeEqualString(a: string, b: string): boolean {
    const bufA = crypto.createHash("sha256").update(a).digest();
    const bufB = crypto.createHash("sha256").update(b).digest();
    return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies password against ADMIN_PASSWORD_HASH (format: scrypt:<saltHex>:<hashHex>)
 * using Node's built-in scrypt + timingSafeEqual.
 */
export function verifyAdminCredentials(username: string, password: string): boolean {
    const expectedUser = process.env.ADMIN_USERNAME;
    if (!expectedUser) return false;
    if (!safeEqualString(username.trim(), expectedUser.trim())) return false;

    const storedHash = process.env.ADMIN_PASSWORD_HASH;
    if (storedHash) {
        const parts = storedHash.split(":");
        if (parts.length !== 3 || parts[0] !== "scrypt") return false;
        const [, saltHex, hashHex] = parts;
        try {
            const salt = Buffer.from(saltHex, "hex");
            const expectedKey = Buffer.from(hashHex, "hex");
            const derivedKey = crypto.scryptSync(password, salt, expectedKey.length);
            return crypto.timingSafeEqual(derivedKey, expectedKey);
        } catch {
            return false;
        }
    }

    // Fallback for local dev only if ADMIN_PASSWORD is set directly
    if (process.env.NODE_ENV !== "production" && process.env.ADMIN_PASSWORD) {
        return safeEqualString(password, process.env.ADMIN_PASSWORD);
    }

    return false;
}

function signPayload(payloadB64: string, secret: Buffer): string {
    return crypto.createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

export function createSessionToken(username: string): { token: string; session: AdminSession } | null {
    const secret = getSessionSecret();
    if (!secret) return null;

    const now = Math.floor(Date.now() / 1000);
    const session: AdminSession = {
        sub: username,
        iat: now,
        exp: now + SESSION_TTL_SECONDS,
        csrf: crypto.randomBytes(24).toString("base64url"),
    };

    const payloadB64 = Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
    const sig = signPayload(payloadB64, secret);
    return { token: `${payloadB64}.${sig}`, session };
}

export function verifySessionToken(token: string | undefined): AdminSession | null {
    if (!token) return null;
    const secret = getSessionSecret();
    if (!secret) return null;

    const dotIdx = token.indexOf(".");
    if (dotIdx <= 0) return null;

    const payloadB64 = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    const expectedSig = signPayload(payloadB64, secret);

    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return null;
    }

    try {
        const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as AdminSession;
        const now = Math.floor(Date.now() / 1000);
        if (!parsed.sub || !parsed.exp || parsed.exp <= now || !parsed.csrf) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}

export async function getServerAdminSession(): Promise<AdminSession | null> {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return verifySessionToken(token);
}

export function attachSessionCookies(response: NextResponse, token: string, csrf: string) {
    const isProd = process.env.NODE_ENV === "production";
    response.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        path: "/",
        maxAge: SESSION_TTL_SECONDS,
    });
    response.cookies.set(CSRF_COOKIE_NAME, csrf, {
        httpOnly: false,
        sameSite: "lax",
        secure: isProd,
        path: "/",
        maxAge: SESSION_TTL_SECONDS,
    });
}

export function clearSessionCookies(response: NextResponse) {
    response.cookies.set(SESSION_COOKIE_NAME, "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 0,
    });
    response.cookies.set(CSRF_COOKIE_NAME, "", {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
        maxAge: 0,
    });
}

function isSameOriginRequest(request: Request): boolean {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    if (!origin || !host) return true;
    try {
        const originUrl = new URL(origin);
        return originUrl.host === host;
    } catch {
        return false;
    }
}

export async function requireAdminRequest(
    request: Request,
    options: { requireCsrf?: boolean } = {}
): Promise<{ session: AdminSession } | { error: NextResponse }> {
    const session = await getServerAdminSession();
    if (!session) {
        return {
            error: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
        };
    }

    if (options.requireCsrf) {
        if (!isSameOriginRequest(request)) {
            return {
                error: NextResponse.json({ error: "Invalid request origin." }, { status: 403 }),
            };
        }
        const csrfHeader = request.headers.get("x-csrf-token") || "";
        if (!csrfHeader || !safeEqualString(csrfHeader, session.csrf)) {
            return {
                error: NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 }),
            };
        }
    }

    return { session };
}
