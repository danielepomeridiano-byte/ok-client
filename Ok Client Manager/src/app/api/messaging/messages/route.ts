import { NextRequest, NextResponse } from "next/server";
import {
  formatTimeLabel,
  normalizePhone,
  phonesMatch,
  readLiveActivities,
  readSharedDb,
  setLiveActivity,
  writeSharedDb,
  type SharedAttachment,
  type SharedMessage,
  type SharedPostPreview,
  type SharedReplyRef,
} from "@/lib/sharedStore";

export async function GET(request: NextRequest) {
  const userPhone = request.nextUrl.searchParams.get("userPhone") ?? "";
  const peerPhone = request.nextUrl.searchParams.get("peerPhone") ?? "";

  if (!userPhone.trim()) {
    return NextResponse.json({ messages: [], peers: [] });
  }

  const db = readSharedDb();

  if (peerPhone.trim()) {
    const threadMessages = db.messages.filter(
      (m) =>
        !(
          Array.isArray(m.deletedForPhones) &&
          m.deletedForPhones.some((p) => phonesMatch(p, userPhone))
        ) &&
        ((phonesMatch(m.fromPhone, userPhone) &&
          phonesMatch(m.toPhone, peerPhone)) ||
          (phonesMatch(m.fromPhone, peerPhone) &&
            phonesMatch(m.toPhone, userPhone)))
    );
    return NextResponse.json({ messages: threadMessages });
  }

  const related = db.messages.filter(
    (m) =>
      !(
        Array.isArray(m.deletedForPhones) &&
        m.deletedForPhones.some((p) => phonesMatch(p, userPhone))
      ) &&
      (phonesMatch(m.fromPhone, userPhone) || phonesMatch(m.toPhone, userPhone))
  );

  return NextResponse.json({
    messages: related,
    aliases: db.aliases.filter((a) => phonesMatch(a.ownerPhone, userPhone)),
    accounts: db.accounts,
    readCursors: db.readCursors.filter((c) =>
      phonesMatch(c.ownerPhone, userPhone)
    ),
    peerReadCursors: db.readCursors.filter((c) =>
      phonesMatch(c.peerPhone, userPhone)
    ),
    activities: readLiveActivities().filter((a) =>
      phonesMatch(a.toPhone, userPhone)
    ),
  });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    fromPhone?: string;
    toPhone?: string;
    senderRole?: "manager" | "client";
    senderName?: string;
    text?: string;
    attachment?: SharedAttachment;
    attachments?: SharedAttachment[];
    postPreview?: SharedPostPreview;
    replyTo?: SharedReplyRef;
  };

  const fromPhone = normalizePhone(body.fromPhone ?? "");
  const toPhone = normalizePhone(body.toPhone ?? "");
  const text = (body.text ?? "").trim();

  const normalizedAttachments: SharedAttachment[] = [];
  if (Array.isArray(body.attachments)) {
    for (const att of body.attachments) {
      if (att && (att.url || att.dataUrl)) {
        normalizedAttachments.push(att);
      }
    }
  }
  if (body.attachment && (body.attachment.url || body.attachment.dataUrl)) {
    normalizedAttachments.push(body.attachment);
  }

  if (
    !fromPhone ||
    !toPhone ||
    (!text && normalizedAttachments.length === 0 && !body.postPreview)
  ) {
    return NextResponse.json(
      { error: "Mittente, destinatario e contenuto sono obbligatori." },
      { status: 400 }
    );
  }

  const replyTo: SharedReplyRef | undefined =
    body.replyTo &&
    typeof body.replyTo.messageId === "string" &&
    body.replyTo.messageId.trim()
      ? {
          messageId: body.replyTo.messageId.trim(),
          senderName:
            typeof body.replyTo.senderName === "string" &&
            body.replyTo.senderName.trim()
              ? body.replyTo.senderName.trim()
              : "Messaggio",
          fromPhone:
            typeof body.replyTo.fromPhone === "string"
              ? normalizePhone(body.replyTo.fromPhone)
              : "",
          preview:
            typeof body.replyTo.preview === "string" &&
            body.replyTo.preview.trim()
              ? body.replyTo.preview.trim().slice(0, 180)
              : "Messaggio",
        }
      : undefined;

  const db = readSharedDb();
  const createdAt = new Date().toISOString();
  const newMessage: SharedMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fromPhone,
    toPhone,
    senderRole: body.senderRole === "manager" ? "manager" : "client",
    senderName: (body.senderName ?? "").trim() || fromPhone,
    text,
    attachments:
      normalizedAttachments.length > 0 ? normalizedAttachments : undefined,
    postPreview:
      body.postPreview && typeof body.postPreview.id === "string"
        ? body.postPreview
        : undefined,
    replyTo,
    createdAt,
    timeLabel: formatTimeLabel(createdAt),
  };

  db.messages.push(newMessage);

  // Also refresh sender presence
  db.accounts = db.accounts.map((acc) =>
    phonesMatch(acc.phone, fromPhone) && acc.role === newMessage.senderRole
      ? { ...acc, lastSeenAt: createdAt }
      : acc
  );

  writeSharedDb(db);
  setLiveActivity(fromPhone, toPhone, null);

  return NextResponse.json({ message: newMessage });
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json()) as {
    action?: "edit" | "pin";
    userPhone?: string;
    messageId?: string;
    messageIds?: string[];
    text?: string;
    pinned?: boolean;
  };

  const userPhone = normalizePhone(body.userPhone ?? "");
  if (!userPhone) {
    return NextResponse.json(
      { error: "userPhone obbligatorio." },
      { status: 400 }
    );
  }

  const db = readSharedDb();

  if (body.action === "edit") {
    const messageId = (body.messageId ?? "").trim();
    const nextText = (body.text ?? "").trim();
    if (!messageId) {
      return NextResponse.json(
        { error: "messageId obbligatorio." },
        { status: 400 }
      );
    }

    const idx = db.messages.findIndex((m) => m.id === messageId);
    if (idx < 0) {
      return NextResponse.json(
        { error: "Messaggio non trovato." },
        { status: 404 }
      );
    }

    const target = db.messages[idx];
    if (!phonesMatch(target.fromPhone, userPhone)) {
      return NextResponse.json(
        { error: "Puoi modificare solo i tuoi messaggi." },
        { status: 403 }
      );
    }

    const hasAttachments =
      (Array.isArray(target.attachments) && target.attachments.length > 0) ||
      Boolean(target.attachment);
    if (!nextText && !hasAttachments) {
      return NextResponse.json(
        { error: "Il messaggio non può essere vuoto." },
        { status: 400 }
      );
    }

    const updated: SharedMessage = {
      ...target,
      text: nextText,
      editedAt: new Date().toISOString(),
    };
    db.messages[idx] = updated;
    writeSharedDb(db);
    return NextResponse.json({ message: updated });
  }

  if (body.action === "pin") {
    const ids = new Set(
      Array.isArray(body.messageIds)
        ? body.messageIds
        : body.messageId
          ? [body.messageId]
          : []
    );
    if (ids.size === 0) {
      return NextResponse.json(
        { error: "Nessun messaggio selezionato." },
        { status: 400 }
      );
    }

    const pinned = Boolean(body.pinned);
    const nowIso = new Date().toISOString();
    let changed = 0;

    db.messages = db.messages.map((m) => {
      if (
        ids.has(m.id) &&
        (phonesMatch(m.fromPhone, userPhone) || phonesMatch(m.toPhone, userPhone))
      ) {
        changed += 1;
        return {
          ...m,
          pinned,
          pinnedAt: pinned ? nowIso : undefined,
        };
      }
      return m;
    });

    if (changed > 0) {
      writeSharedDb(db);
    }
    return NextResponse.json({ ok: true, updated: changed });
  }

  return NextResponse.json({ error: "Azione non valida." }, { status: 400 });
}

export async function DELETE(request: NextRequest) {
  const queryUserPhone = request.nextUrl.searchParams.get("userPhone") ?? "";
  const peerPhone = request.nextUrl.searchParams.get("peerPhone") ?? "";

  let bodyIds: string[] = [];
  let bodyUserPhone = "";
  let scope: "me" | "everyone" = "everyone";
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const parsed = (await request.json()) as {
        userPhone?: string;
        messageIds?: string[];
        scope?: "me" | "everyone";
      };
      bodyUserPhone = parsed.userPhone ?? "";
      if (Array.isArray(parsed.messageIds)) {
        bodyIds = parsed.messageIds;
      }
      if (parsed.scope === "me") {
        scope = "me";
      }
    }
  } catch {
    // ignore empty/non-json delete body
  }

  const userPhone = queryUserPhone || bodyUserPhone;

  if (bodyIds.length > 0 && userPhone.trim()) {
    const idSet = new Set(bodyIds);
    const normalizedUser = normalizePhone(userPhone);
    const db = readSharedDb();

    if (scope === "me") {
      let updated = 0;
      db.messages = db.messages.map((m) => {
        if (
          idSet.has(m.id) &&
          (phonesMatch(m.fromPhone, userPhone) ||
            phonesMatch(m.toPhone, userPhone))
        ) {
          const existing = Array.isArray(m.deletedForPhones)
            ? m.deletedForPhones
            : [];
          if (!existing.some((p) => phonesMatch(p, normalizedUser))) {
            updated += 1;
            return {
              ...m,
              deletedForPhones: [...existing, normalizedUser],
            };
          }
        }
        return m;
      });
      if (updated > 0) {
        writeSharedDb(db);
      }
      return NextResponse.json({ deleted: updated, scope: "me" });
    }

    const beforeCount = db.messages.length;
    db.messages = db.messages.filter(
      (m) => !(idSet.has(m.id) && phonesMatch(m.fromPhone, userPhone))
    );
    if (db.messages.length !== beforeCount) {
      writeSharedDb(db);
    }
    return NextResponse.json({
      deleted: beforeCount - db.messages.length,
      scope: "everyone",
    });
  }

  if (!userPhone.trim() || !peerPhone.trim()) {
    return NextResponse.json(
      { error: "Parametri conversazione mancanti." },
      { status: 400 }
    );
  }

  const db = readSharedDb();
  const normalizedUser = normalizePhone(userPhone);
  let updated = 0;

  db.messages = db.messages.map((m) => {
    const inThread =
      (phonesMatch(m.fromPhone, userPhone) &&
        phonesMatch(m.toPhone, peerPhone)) ||
      (phonesMatch(m.fromPhone, peerPhone) &&
        phonesMatch(m.toPhone, userPhone));
    if (!inThread) return m;
    const existing = Array.isArray(m.deletedForPhones)
      ? m.deletedForPhones
      : [];
    if (existing.some((p) => phonesMatch(p, normalizedUser))) {
      return m;
    }
    updated += 1;
    return {
      ...m,
      deletedForPhones: [...existing, normalizedUser],
    };
  });

  if (updated > 0) {
    writeSharedDb(db);
  }

  return NextResponse.json({ deleted: updated, scope: "me" });
}
