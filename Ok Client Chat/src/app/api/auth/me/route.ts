import { NextRequest, NextResponse } from "next/server";
import { getSessionCookieName, userFromSession } from "@/lib/accountSecurity";

export async function GET(request: NextRequest) {
  const token = request.cookies.get(getSessionCookieName("chat"))?.value;
  return NextResponse.json({ user: await userFromSession(token) });
}
