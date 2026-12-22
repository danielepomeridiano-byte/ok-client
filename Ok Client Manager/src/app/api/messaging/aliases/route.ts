import { NextRequest, NextResponse } from "next/server";
import {
  deleteSharedAlias,
  normalizePhone,
  upsertSharedAlias,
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

  const alias = await upsertSharedAlias(ownerPhone, contactPhone, customName);
  return NextResponse.json({ alias });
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
  await deleteSharedAlias(ownerPhone, contactPhone);
  return NextResponse.json({ ok: true });
}
