import { NextRequest, NextResponse } from "next/server";
import {
  normalizePhone,
  phonesMatch,
  readSharedDb,
  writeSharedDb,
} from "@/lib/sharedStore";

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

  const db = readSharedDb();
  const nowIso = new Date().toISOString();
  const idx = db.readCursors.findIndex(
    (c) =>
      phonesMatch(c.ownerPhone, ownerPhone) &&
      phonesMatch(c.peerPhone, peerPhone)
  );

  if (idx >= 0) {
    db.readCursors[idx] = { ownerPhone, peerPhone, lastReadAt: nowIso };
  } else {
    db.readCursors.push({ ownerPhone, peerPhone, lastReadAt: nowIso });
  }

  db.messages = db.messages.map((m) =>
    !m.readAt &&
    phonesMatch(m.fromPhone, peerPhone) &&
    phonesMatch(m.toPhone, ownerPhone)
      ? { ...m, readAt: nowIso }
      : m
  );

  writeSharedDb(db);
  return NextResponse.json({ ok: true, lastReadAt: nowIso });
}
