import { NextRequest, NextResponse } from "next/server";
import {
  confirmPhoneVerification,
  getSessionCookieName,
} from "@/lib/accountSecurity";
import { handleAuthError, readJsonBody } from "@/lib/authHttp";

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get(getSessionCookieName("manager"))?.value;
    if (!token) {
      return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
    }
    const body = await readJsonBody<{ code?: string }>(request);
    const result = await confirmPhoneVerification(token, { code: body.code ?? "" });
    return NextResponse.json(result);
  } catch (err) {
    return handleAuthError(err, "Errore conferma verifica telefono.");
  }
}
