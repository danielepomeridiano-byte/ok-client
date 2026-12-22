import { NextRequest, NextResponse } from "next/server";
import { AuthError, getSessionCookieName } from "./accountSecurity";

export async function readJsonBody<T = Record<string, unknown>>(
  request: NextRequest
): Promise<T> {
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new AuthError("Corpo della richiesta non valido.", 400);
    }
    return parsed as T;
  } catch (err) {
    if (err instanceof AuthError) throw err;
    throw new AuthError("JSON non valido nella richiesta.", 400);
  }
}

export function getClientIp(request: NextRequest): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xff) return xff;
  return "unknown";
}

export function setSessionCookie(
  request: NextRequest,
  response: NextResponse,
  token: string,
  app: "manager" | "chat"
): void {
  const secure =
    request.nextUrl.protocol === "https:" || process.env.NODE_ENV === "production";
  response.cookies.set(getSessionCookieName(app), token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 30 * 86400,
  });
}

export function clearSessionCookie(
  response: NextResponse,
  app: "manager" | "chat"
): void {
  response.cookies.delete(getSessionCookieName(app));
}

export function handleAuthError(err: unknown, fallback = "Errore richiesta"): NextResponse {
  if (err instanceof AuthError) {
    return NextResponse.json(
      { error: err.message, ...(err.details ?? {}) },
      { status: err.status }
    );
  }
  return NextResponse.json({ error: fallback }, { status: 500 });
}
