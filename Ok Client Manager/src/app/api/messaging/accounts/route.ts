import { NextRequest, NextResponse } from "next/server";
import {
  normalizePhone,
  phonesMatch,
  readSharedDb,
  writeSharedDb,
  type SharedAccount,
} from "@/lib/sharedStore";

export async function GET(request: NextRequest) {
  const phone = request.nextUrl.searchParams.get("phone") ?? "";
  const db = readSharedDb();

  if (phone.trim()) {
    const matches = db.accounts.filter((acc) => phonesMatch(acc.phone, phone));
    return NextResponse.json({
      exists: matches.length > 0,
      account: matches[0] ?? null,
      accounts: matches,
    });
  }

  return NextResponse.json({ accounts: db.accounts });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    id?: string;
    role?: "manager" | "client";
    name?: string;
    email?: string;
    phone?: string;
    avatarUrl?: string;
    removeAvatar?: boolean;
  };

  const rawPhone = (body.phone ?? "").trim();
  const normalized = normalizePhone(rawPhone);
  const name = (body.name ?? "").trim();
  const role: "manager" | "client" =
    body.role === "manager" ? "manager" : "client";

  if (!normalized || !name) {
    return NextResponse.json(
      { error: "Nome e numero di telefono sono obbligatori." },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  const db = readSharedDb();
  const existingIdx = db.accounts.findIndex(
    (acc) => phonesMatch(acc.phone, normalized) && acc.role === role
  );

  const requestedAvatar =
    typeof body.avatarUrl === "string" && body.avatarUrl.trim()
      ? body.avatarUrl.trim()
      : undefined;

  if (existingIdx >= 0) {
    const updated: SharedAccount = {
      ...db.accounts[existingIdx],
      name,
      email: body.email?.trim() || db.accounts[existingIdx].email,
      rawPhone,
      phone: normalized,
      avatarUrl: body.removeAvatar
        ? undefined
        : requestedAvatar ?? db.accounts[existingIdx].avatarUrl,
      lastSeenAt: nowIso,
    };
    db.accounts[existingIdx] = updated;
    writeSharedDb(db);
    return NextResponse.json({ account: updated, created: false });
  }

  const created: SharedAccount = {
    id: body.id || `${role}-${Date.now()}`,
    role,
    name,
    email: body.email?.trim() || undefined,
    phone: normalized,
    rawPhone,
    avatarUrl: body.removeAvatar ? undefined : requestedAvatar,
    createdAt: nowIso,
    lastSeenAt: nowIso,
  };

  db.accounts.push(created);
  writeSharedDb(db);
  return NextResponse.json({ account: created, created: true });
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json()) as {
    phone?: string;
    role?: "manager" | "client";
    offline?: boolean;
  };

  const phone = normalizePhone(body.phone ?? "");
  if (!phone) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const db = readSharedDb();
  const nowIso = body.offline
    ? new Date(Date.now() - 60_000).toISOString()
    : new Date().toISOString();
  let updated = false;

  db.accounts = db.accounts.map((acc) => {
    const roleMatch = !body.role || acc.role === body.role;
    if (phonesMatch(acc.phone, phone) && roleMatch) {
      updated = true;
      return { ...acc, lastSeenAt: nowIso };
    }
    return acc;
  });

  if (updated) {
    writeSharedDb(db);
  }

  return NextResponse.json({ ok: true, lastSeenAt: nowIso });
}
