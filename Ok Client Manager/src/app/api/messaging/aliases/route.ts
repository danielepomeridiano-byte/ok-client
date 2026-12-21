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
    contactPhone?: string;
    customName?: string;
  };

  const ownerPhone = normalizePhone(body.ownerPhone ?? "");
  const contactPhone = normalizePhone(body.contactPhone ?? "");
  const customName = (body.customName ?? "").trim();

  if (!ownerPhone || !contactPhone || !customName) {
    return NextResponse.json(
      { error: "Dati alias incompleti." },
      { status: 400 }
    );
  }

  const db = readSharedDb();
  const idx = db.aliases.findIndex(
    (a) =>
      phonesMatch(a.ownerPhone, ownerPhone) &&
      phonesMatch(a.contactPhone, contactPhone)
  );

  if (idx >= 0) {
    db.aliases[idx] = { ownerPhone, contactPhone, customName };
  } else {
    db.aliases.push({ ownerPhone, contactPhone, customName });
  }

  writeSharedDb(db);
  return NextResponse.json({ alias: { ownerPhone, contactPhone, customName } });
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const ownerPhone = normalizePhone(searchParams.get("ownerPhone") || "");
  const contactPhone = normalizePhone(searchParams.get("contactPhone") || "");
  if (!ownerPhone || !contactPhone) {
    return NextResponse.json(
      { error: "ownerPhone e contactPhone obbligatori" },
      { status: 400 }
    );
  }
  const db = readSharedDb();
  const before = db.aliases.length;
  db.aliases = db.aliases.filter(
    (a) =>
      !(
        phonesMatch(a.ownerPhone, ownerPhone) &&
        phonesMatch(a.contactPhone, contactPhone)
      )
  );
  if (db.aliases.length !== before) {
    writeSharedDb(db);
  }
  return NextResponse.json({ ok: true });
}
