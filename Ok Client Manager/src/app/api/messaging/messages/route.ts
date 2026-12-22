import { NextRequest, NextResponse } from "next/server";
import {
  deleteSharedMessagesByIds,
  formatTimeLabel,
  getMessagingSyncStamp,
  getSharedMessageById,
  getSharedMessagesByIds,
  insertSharedMessageAndTouchPresence,
  normalizePhone,
  phonesMatch,
  readLiveActivities,
  readSharedDb,
  readSharedMessages,
  upsertSharedMessages,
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

  if (peerPhone.trim()) {
    const allMessages = await readSharedMessages();
    const threadMessages = allMessages.filter(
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

  const ifNoneMatch = request.headers.get("if-none-match");
  let computedEtag: string | null = null;
  if (ifNoneMatch) {
    const stamp = await getMessagingSyncStamp();
    computedEtag = stamp.etag;
    if (computedEtag && ifNoneMatch === computedEtag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: computedEtag,
          "Cache-Control": "no-cache",
        },
      });
    }
  }

  const [db, allActivities, stampAfter] = await Promise.all([
    readSharedDb(),
    readLiveActivities(),
    computedEtag ? Promise.resolve({ etag: computedEtag, hasLiveActivity: false }) : getMessagingSyncStamp(),
  ]);

  const related = db.messages.filter(
    (m) =>
      !(
        Array.isArray(m.deletedForPhones) &&
        m.deletedForPhones.some((p) => phonesMatch(p, userPhone))
      ) &&
      (phonesMatch(m.fromPhone, userPhone) || phonesMatch(m.toPhone, userPhone))
  );

  const activities = allActivities.filter((a) =>
    phonesMatch(a.toPhone, userPhone)
  );

  const headers: Record<string, string> = {
    "Cache-Control": "no-cache",
  };
  if (activities.length === 0 && stampAfter.etag) {
    headers.ETag = stampAfter.etag;
  }

  return NextResponse.json(
    {
      messages: related,
      aliases: db.aliases.filter((a) => phonesMatch(a.ownerPhone, userPhone)),
      accounts: db.accounts,
      readCursors: db.readCursors.filter((c) =>
        phonesMatch(c.ownerPhone, userPhone)
      ),
      peerReadCursors: db.readCursors.filter((c) =>
        phonesMatch(c.peerPhone, userPhone)
      ),
      activities,
    },
    { headers }
  );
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

  const normalizedPostPreview: SharedPostPreview | undefined =
    body.postPreview && typeof body.postPreview.id === "string"
      ? {
          ...body.postPreview,
          approval: body.postPreview.approval
            ? {
                enabled: Boolean(body.postPreview.approval.enabled),
                managerPhone:
                  normalizePhone(body.postPreview.approval.managerPhone || "") ||
                  fromPhone,
                clientPhone:
                  normalizePhone(body.postPreview.approval.clientPhone || "") ||
                  toPhone,
                status:
                  body.postPreview.approval.status === "approved" ||
                  body.postPreview.approval.status === "rejected" ||
                  body.postPreview.approval.status === "changes_requested"
                    ? body.postPreview.approval.status
                    : "pending",
                comments: Array.isArray(body.postPreview.approval.comments)
                  ? body.postPreview.approval.comments
                  : [],
                decidedAt: body.postPreview.approval.decidedAt,
              }
            : undefined,
        }
      : undefined;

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
    postPreview: normalizedPostPreview,
    replyTo,
    createdAt,
    timeLabel: formatTimeLabel(createdAt),
  };

  await insertSharedMessageAndTouchPresence(newMessage);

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

  if (body.action === "edit") {
    const messageId = (body.messageId ?? "").trim();
    const nextText = (body.text ?? "").trim();
    if (!messageId) {
      return NextResponse.json(
        { error: "messageId obbligatorio." },
        { status: 400 }
      );
    }

    const target = await getSharedMessageById(messageId);
    if (!target) {
      return NextResponse.json(
        { error: "Messaggio non trovato." },
        { status: 404 }
      );
    }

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
    await upsertSharedMessages([updated]);
    return NextResponse.json({ message: updated });
  }

  if (body.action === "pin") {
    const ids = Array.isArray(body.messageIds)
      ? body.messageIds
      : body.messageId
        ? [body.messageId]
        : [];
    if (ids.length === 0) {
      return NextResponse.json(
        { error: "Nessun messaggio selezionato." },
        { status: 400 }
      );
    }

    const pinned = Boolean(body.pinned);
    const nowIso = new Date().toISOString();
    const targets = await getSharedMessagesByIds(ids);
    const changed: SharedMessage[] = [];

    for (const m of targets) {
      if (
        phonesMatch(m.fromPhone, userPhone) ||
        phonesMatch(m.toPhone, userPhone)
      ) {
        changed.push({
          ...m,
          pinned,
          pinnedAt: pinned ? nowIso : undefined,
        });
      }
    }

    if (changed.length > 0) {
      await upsertSharedMessages(changed);
    }
    return NextResponse.json({ ok: true, updated: changed.length });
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
    const normalizedUser = normalizePhone(userPhone);
    const targets = await getSharedMessagesByIds(bodyIds);

    if (scope === "me") {
      const changed: SharedMessage[] = [];
      for (const m of targets) {
        if (
          phonesMatch(m.fromPhone, userPhone) ||
          phonesMatch(m.toPhone, userPhone)
        ) {
          const existing = Array.isArray(m.deletedForPhones)
            ? m.deletedForPhones
            : [];
          if (!existing.some((p) => phonesMatch(p, normalizedUser))) {
            changed.push({
              ...m,
              deletedForPhones: [...existing, normalizedUser],
            });
          }
        }
      }
      if (changed.length > 0) {
        await upsertSharedMessages(changed);
      }
      return NextResponse.json({ deleted: changed.length, scope: "me" });
    }

    const deletableIds = targets
      .filter((m) => phonesMatch(m.fromPhone, userPhone))
      .map((m) => m.id);
    if (deletableIds.length > 0) {
      await deleteSharedMessagesByIds(deletableIds);
    }
    return NextResponse.json({
      deleted: deletableIds.length,
      scope: "everyone",
    });
  }

  if (!userPhone.trim() || !peerPhone.trim()) {
    return NextResponse.json(
      { error: "Parametri conversazione mancanti." },
      { status: 400 }
    );
  }

  const allMessages = await readSharedMessages();
  const normalizedUser = normalizePhone(userPhone);
  const changed: SharedMessage[] = [];

  for (const m of allMessages) {
    const inThread =
      (phonesMatch(m.fromPhone, userPhone) &&
        phonesMatch(m.toPhone, peerPhone)) ||
      (phonesMatch(m.fromPhone, peerPhone) &&
        phonesMatch(m.toPhone, userPhone));
    if (!inThread) continue;
    const existing = Array.isArray(m.deletedForPhones)
      ? m.deletedForPhones
      : [];
    if (existing.some((p) => phonesMatch(p, normalizedUser))) continue;
    changed.push({
      ...m,
      deletedForPhones: [...existing, normalizedUser],
    });
  }

  if (changed.length > 0) {
    await upsertSharedMessages(changed);
  }

  return NextResponse.json({ deleted: changed.length, scope: "me" });
}
