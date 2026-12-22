import { NextRequest, NextResponse } from "next/server";
import { requestUsernameRecovery } from "@/lib/accountSecurity";
import { getClientIp, handleAuthError, readJsonBody } from "@/lib/authHttp";

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody<{
      contact?: string;
      email?: string;
      phone?: string;
    }>(request);

    const contact = (body.contact ?? body.email ?? body.phone ?? "").trim();
    const result = await requestUsernameRecovery({
      contact,
      clientIp: getClientIp(request),
      appUrl: request.nextUrl.origin,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleAuthError(err, "Errore richiesta recupero username.");
  }
}
