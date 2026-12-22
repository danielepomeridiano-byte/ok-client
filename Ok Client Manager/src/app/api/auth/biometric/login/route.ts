import { NextRequest, NextResponse } from "next/server";
import {
  authenticateBiometricToken,
  createSession,
} from "@/lib/accountSecurity";
import { handleAuthError, readJsonBody, setSessionCookie } from "@/lib/authHttp";

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody<{ biometricToken?: string }>(request);
    const biometricToken =
      typeof body.biometricToken === "string" ? body.biometricToken : "";

    const result = await authenticateBiometricToken({
      token: biometricToken,
      app: "manager",
    });

    if (!result.ok || !result.user) {
      return NextResponse.json(
        {
          error:
            result.error ??
            "Sessione biometrica non valida. Accedi con le tue credenziali.",
          revoked: Boolean(result.revoked),
          accountBlocked: Boolean(result.accountBlocked),
        },
        { status: result.status }
      );
    }

    const sessionToken = await createSession(result.user.id, "manager");
    const res = NextResponse.json({ user: result.user });
    setSessionCookie(request, res, sessionToken, "manager");
    return res;
  } catch (err) {
    return handleAuthError(err, "Errore durante l'accesso biometrico.");
  }
}
