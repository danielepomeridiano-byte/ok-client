import { NextRequest, NextResponse } from "next/server";
import {
  changeAuthenticatedCredentials,
  createSession,
  getSessionCookieName,
  upgradeLegacyPasswordlessClient,
} from "@/lib/accountSecurity";
import {
  getClientIp,
  handleAuthError,
  readJsonBody,
  setSessionCookie,
} from "@/lib/authHttp";

async function handleCredentialsUpdate(request: NextRequest) {
  try {
    const token = request.cookies.get(getSessionCookieName("chat"))?.value;
    const body = await readJsonBody<{
      legacyUpgrade?: boolean;
      currentPassword?: string;
      newPassword?: string;
      confirmPassword?: string;
      email?: string;
      username?: string;
      phone?: string;
      fullName?: string;
      preferredLanguage?: "it" | "en";
    }>(request);

    if (!token) {
      if (body.legacyUpgrade === true) {
        const result = await upgradeLegacyPasswordlessClient({
          phone: body.phone ?? "",
          email: body.email ?? "",
          username: body.username ?? "",
          newPassword: body.newPassword ?? "",
          confirmPassword: body.confirmPassword ?? "",
          fullName: body.fullName,
          clientIp: getClientIp(request),
        });
        const sessionToken = await createSession(result.user.id, "chat");
        const res = NextResponse.json({
          ok: true,
          user: result.user,
          upgraded: true,
        });
        setSessionCookie(request, res, sessionToken, "chat");
        return res;
      }
      return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
    }

    const result = await changeAuthenticatedCredentials(token, body);
    return NextResponse.json({
      ok: true,
      user: result.user,
      sessionsRevoked: result.sessionsRevoked,
    });
  } catch (err) {
    return handleAuthError(err, "Errore durante l'aggiornamento delle credenziali.");
  }
}

export async function POST(request: NextRequest) {
  return handleCredentialsUpdate(request);
}

export async function PATCH(request: NextRequest) {
  return handleCredentialsUpdate(request);
}
