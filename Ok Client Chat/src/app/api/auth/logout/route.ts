import { NextRequest, NextResponse } from "next/server";
import { deleteSession, getSessionCookieName } from "@/lib/accountSecurity";
import { clearSessionCookie } from "@/lib/authHttp";

export async function POST(request: NextRequest) {
  const token = request.cookies.get(getSessionCookieName("chat"))?.value;
  await deleteSession(token);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, "chat");
  return res;
}
