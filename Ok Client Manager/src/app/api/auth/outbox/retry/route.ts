import { NextRequest, NextResponse } from "next/server";
import {
  getSessionCookieName,
  listAuthOutboxEntries,
  retryPendingOutboxEmails,
  userFromSession,
} from "@/lib/accountSecurity";
import { getEmailProviderStatus } from "@/lib/emailService";
import { handleAuthError } from "@/lib/authHttp";

async function requireManager(request: NextRequest) {
  const token = request.cookies.get(getSessionCookieName("manager"))?.value;
  if (!token) return null;
  const user = await userFromSession(token);
  if (!user || user.role !== "manager") return null;
  return user;
}

export async function GET(request: NextRequest) {
  try {
    const manager = await requireManager(request);
    if (!manager) {
      return NextResponse.json({ error: "Accesso riservato ai gestori." }, { status: 403 });
    }
    const [providerStatus, entries] = await Promise.all([
      getEmailProviderStatus(),
      listAuthOutboxEntries(50),
    ]);
    const pendingRetryable = entries.filter(
      (e) => e.retryable && e.status !== "sent"
    ).length;

    return NextResponse.json({
      emailProviderConfigured: providerStatus.configured,
      provider: providerStatus.provider,
      from: providerStatus.sender.from,
      replyTo: providerStatus.sender.replyTo,
      pendingRetryable,
      totalRecent: entries.length,
    });
  } catch (err) {
    return handleAuthError(err, "Errore stato outbox email.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const manager = await requireManager(request);
    if (!manager) {
      return NextResponse.json({ error: "Accesso riservato ai gestori." }, { status: 403 });
    }
    const result = await retryPendingOutboxEmails({ limit: 20 });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleAuthError(err, "Errore retry outbox email.");
  }
}
