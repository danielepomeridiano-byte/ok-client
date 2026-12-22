import { NextRequest, NextResponse } from "next/server";
import {
  changeAuthenticatedCredentials,
  getSessionCookieName,
} from "@/lib/accountSecurity";
import { handleAuthError, readJsonBody } from "@/lib/authHttp";

async function handleCredentialsUpdate(request: NextRequest) {
  try {
    const token = request.cookies.get(getSessionCookieName("manager"))?.value;
    if (!token) {
      return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
    }

    const body = await readJsonBody<{
      currentPassword?: string;
      newPassword?: string;
      confirmPassword?: string;
      email?: string;
      username?: string;
      phone?: string;
      fullName?: string;
      preferredLanguage?: "it" | "en";
    }>(request);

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
