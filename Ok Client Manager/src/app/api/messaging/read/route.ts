import { NextRequest, NextResponse } from "next/server";
import { markConversationRead, normalizePhone } from "@/lib/sharedStore";

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    ownerPhone?: string;
    peerPhone?: string;
  };

  const ownerPhone = normalizePhone(body.ownerPhone ?? "");
  const peerPhone = normalizePhone(body.peerPhone ?? "");

  if (!ownerPhone || !peerPhone) {
    return NextResponse.json(
      { error: "ownerPhone e peerPhone obbligatori." },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  await markConversationRead(ownerPhone, peerPhone, nowIso);
  return NextResponse.json({ ok: true, lastReadAt: nowIso });
}
