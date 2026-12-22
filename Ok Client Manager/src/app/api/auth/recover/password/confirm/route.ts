import { NextRequest, NextResponse } from "next/server";
import { confirmPasswordRecovery } from "@/lib/accountSecurity";
import { getClientIp, handleAuthError, readJsonBody } from "@/lib/authHttp";

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody<{
      identifier?: string;
      email?: string;
      username?: string;
      code?: string;
      token?: string;
      newPassword?: string;
      confirmPassword?: string;
    }>(request);

    const identifier = (body.identifier ?? body.email ?? body.username ?? "").trim();
    const code = (body.code ?? body.token ?? "").trim();
    const result = await confirmPasswordRecovery({
      identifier,
      code,
      newPassword: body.newPassword ?? "",
      confirmPassword: body.confirmPassword ?? "",
      clientIp: getClientIp(request),
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleAuthError(err, "Errore conferma recupero password.");
  }
}
