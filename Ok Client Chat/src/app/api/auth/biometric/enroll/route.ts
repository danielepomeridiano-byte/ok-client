import { NextRequest, NextResponse } from "next/server";
import {
  createBiometricToken,
  getRawUserFromSession,
  getSessionCookieName,
  publicUser,
} from "@/lib/accountSecurity";
import { handleAuthError, readJsonBody } from "@/lib/authHttp";

export async function POST(request: NextRequest) {
  try {
    const sessionToken = request.cookies.get(getSessionCookieName("chat"))?.value;
    const rawUser = await getRawUserFromSession(sessionToken);
    if (!rawUser) {
      return NextResponse.json(
        { error: "Sessione non valida. Effettua nuovamente l'accesso." },
        { status: 401 }
      );
    }

    const pub = publicUser(rawUser);
    if (pub.role !== "client") {
      return NextResponse.json(
        { error: "Solo gli account Cliente possono attivare la biometria in questa app." },
        { status: 403 }
      );
    }

    let deviceLabel = "Android Biometric";
    try {
      const body = await readJsonBody<{ deviceLabel?: string }>(request);
      if (typeof body.deviceLabel === "string" && body.deviceLabel.trim()) {
        deviceLabel = body.deviceLabel.trim();
      }
    } catch {
      // Optional body
    }

    const { token, expiresAt } = await createBiometricToken(
      rawUser.id,
      "chat",
      deviceLabel
    );

    return NextResponse.json({
      ok: true,
      biometricToken: token,
      expiresAt,
      account: {
        id: pub.id,
        username: pub.username,
        email: pub.email,
        name: pub.user_metadata.full_name || pub.username || pub.email,
        phone: pub.phone ?? "",
      },
    });
  } catch (err) {
    return handleAuthError(err, "Impossibile attivare lo sblocco biometrico.");
  }
}
