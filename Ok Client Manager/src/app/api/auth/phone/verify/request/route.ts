import { NextRequest, NextResponse } from "next/server";
import {
  getSessionCookieName,
  requestPhoneVerification,
} from "@/lib/accountSecurity";
import { handleAuthError, readJsonBody } from "@/lib/authHttp";

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get(getSessionCookieName("manager"))?.value;
    if (!token) {
      return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
    }
    const contentType = request.headers.get("content-type") ?? "";
    const body = contentType.includes("application/json")
      ? await readJsonBody<{ phone?: string }>(request)
      : {};

    const result = await requestPhoneVerification(token, { phone: body.phone });
    return NextResponse.json(result);
  } catch (err) {
    return handleAuthError(err, "Errore richiesta codice di verifica telefono.");
  }
}
