import { NextRequest, NextResponse } from "next/server";
import {
  getSessionCookieName,
  upsertMessagingAccount,
  userFromSession,
} from "@/lib/accountSecurity";
import { handleAuthError, readJsonBody } from "@/lib/authHttp";
import {
  normalizePhone,
  phonesMatch,
  readSharedAccounts,
  touchAccountPresence,
} from "@/lib/sharedStore";

export async function GET(request: NextRequest) {
  const phone = request.nextUrl.searchParams.get("phone") ?? "";
  const accounts = await readSharedAccounts();

  if (phone.trim()) {
    const matches = accounts.filter((acc) => phonesMatch(acc.phone, phone));
    return NextResponse.json({
      exists: matches.length > 0,
      account: matches[0] ?? null,
      accounts: matches,
    });
  }

  return NextResponse.json({ accounts });
}

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody<{
      id?: string;
      role?: "manager" | "client";
      name?: string;
      email?: string;
      phone?: string;
      avatarUrl?: string;
      removeAvatar?: boolean;
    }>(request);

    const token = request.cookies.get(getSessionCookieName("manager"))?.value;
    const sessionUser = await userFromSession(token);
    const result = await upsertMessagingAccount(body, sessionUser);
    return NextResponse.json(result);
  } catch (err) {
    return handleAuthError(err, "Errore aggiornamento account chat.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await readJsonBody<{
      phone?: string;
      role?: "manager" | "client";
      offline?: boolean;
    }>(request);

    const phone = normalizePhone(body.phone ?? "");
    if (!phone) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const nowIso = body.offline
      ? new Date(Date.now() - 60_000).toISOString()
      : new Date().toISOString();

    await touchAccountPresence(phone, body.role, nowIso);

    return NextResponse.json({ ok: true, lastSeenAt: nowIso });
  } catch (err) {
    return handleAuthError(err, "Errore aggiornamento presenza.");
  }
}
