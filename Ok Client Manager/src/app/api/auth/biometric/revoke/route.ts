import { NextRequest, NextResponse } from "next/server";
import {
  getRawUserFromSession,
  getSessionCookieName,
  revokeBiometricToken,
  revokeUserBiometricTokens,
} from "@/lib/accountSecurity";
import { handleAuthError, readJsonBody } from "@/lib/authHttp";

export async function POST(request: NextRequest) {
  try {
    let biometricToken = "";
    let revokeAll = false;
    try {
      const body = await readJsonBody<{
        biometricToken?: string;
        revokeAll?: boolean;
      }>(request);
      if (typeof body.biometricToken === "string") {
        biometricToken = body.biometricToken;
      }
      revokeAll = Boolean(body.revokeAll);
    } catch {
      // Optional body
    }

    if (biometricToken) {
      await revokeBiometricToken(biometricToken);
    }

    let revokedCount = 0;
    const sessionToken = request.cookies.get(getSessionCookieName("manager"))?.value;
    const user = await getRawUserFromSession(sessionToken);
    if (user && (revokeAll || !biometricToken)) {
      revokedCount = await revokeUserBiometricTokens(user.id, "manager");
    }

    return NextResponse.json({ ok: true, revokedCount });
  } catch (err) {
    return handleAuthError(err, "Errore durante la disattivazione biometrica.");
  }
}
