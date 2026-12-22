import { NextRequest, NextResponse } from "next/server";
import { authenticateWithLockout, createSession } from "@/lib/accountSecurity";
import { handleAuthError, readJsonBody, setSessionCookie } from "@/lib/authHttp";

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody<{
      identifier?: string;
      email?: string;
      username?: string;
      password?: string;
    }>(request);

    const identifier = (body.identifier ?? body.username ?? body.email ?? "").trim();
    const password = typeof body.password === "string" ? body.password : "";

    const result = await authenticateWithLockout({
      identifier,
      password,
      expectedRole: "manager",
    });

    if (!result.ok || !result.user) {
      return NextResponse.json(
        {
          error: result.error ?? "Credenziali non valide.",
          attemptsRemaining: result.attemptsRemaining ?? 0,
          lockedUntil: result.lockedUntil ?? null,
          lockSecondsRemaining: result.lockSecondsRemaining ?? 0,
          lockLevel: result.lockLevel ?? 0,
          accountBlocked: Boolean(result.accountBlocked),
        },
        { status: result.status }
      );
    }

    const token = await createSession(result.user.id, "manager");
    const res = NextResponse.json({ user: result.user });
    setSessionCookie(request, res, token, "manager");
    return res;
  } catch (err) {
    return handleAuthError(err, "Errore durante l'accesso.");
  }
}
