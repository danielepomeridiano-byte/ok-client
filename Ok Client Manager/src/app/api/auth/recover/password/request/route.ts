import { NextRequest, NextResponse } from "next/server";
import { requestPasswordRecovery } from "@/lib/accountSecurity";
import { getClientIp, handleAuthError, readJsonBody } from "@/lib/authHttp";

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody<{
      identifier?: string;
      email?: string;
      username?: string;
    }>(request);

    const identifier = (body.identifier ?? body.email ?? body.username ?? "").trim();
    const result = await requestPasswordRecovery({
      identifier,
      clientIp: getClientIp(request),
      appUrl: request.nextUrl.origin,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleAuthError(err, "Errore richiesta recupero password.");
  }
}
