import { NextRequest, NextResponse } from "next/server";
import {
  getSessionCookieName,
  listManagerSecurityNotifications,
  markManagerSecurityNotificationsRead,
} from "@/lib/accountSecurity";
import { handleAuthError, readJsonBody } from "@/lib/authHttp";

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(getSessionCookieName("manager"))?.value;
    if (!token) {
      return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
    }
    const data = await listManagerSecurityNotifications(token);
    return NextResponse.json(data);
  } catch (err) {
    return handleAuthError(err, "Errore lettura notifiche di sicurezza.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const token = request.cookies.get(getSessionCookieName("manager"))?.value;
    if (!token) {
      return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
    }
    const body = await readJsonBody<{ id?: string; markAllRead?: boolean }>(request);
    const result = await markManagerSecurityNotificationsRead(token, body);
    return NextResponse.json(result);
  } catch (err) {
    return handleAuthError(err, "Errore aggiornamento notifiche di sicurezza.");
  }
}
