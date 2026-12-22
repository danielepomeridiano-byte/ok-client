import { NextRequest, NextResponse } from "next/server";
import { getRecord, listRecords, putRecord } from "@/lib/cloudDb";
import {
  createManagerPostReviewNotification,
  type OnlineUser,
} from "@/lib/accountSecurity";
import {
  formatTimeLabel,
  getSharedMessageById,
  insertSharedMessageAndTouchPresence,
  normalizePhone,
  phonesMatch,
  readSharedAccounts,
  upsertSharedMessages,
  type PostApprovalComment,
  type PostReviewStatus,
  type SharedMessage,
  type SharedPostApproval,
} from "@/lib/sharedStore";

type PostActionType = "approve" | "reject" | "request_changes" | "comment";

interface SocialPostRecord {
  id: string;
  title?: string;
  platform?: string;
  ownerUserId?: string;
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  linkedReviewPostId?: string;
  reviewStatus?: PostReviewStatus;
  reviewFeedback?: string;
  reviewedAt?: string;
  status?: "bozza" | "pronto" | "inviato";
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

interface AppClientRecord {
  id?: string;
  user_id?: string;
  name?: string;
  phone?: string;
  deleted?: boolean;
  archived?: boolean;
  isDeleted?: boolean;
  [key: string]: unknown;
}

interface AppPostRecord {
  id?: string;
  client_id?: string;
  social_post_id?: string;
  status?: string;
  client_feedback?: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

function actionToReviewStatus(
  action: Exclude<PostActionType, "comment">
): Exclude<PostReviewStatus, "pending"> {
  if (action === "approve") return "approved";
  if (action === "reject") return "rejected";
  return "changes_requested";
}

function isValidAction(value: unknown): value is PostActionType {
  return (
    value === "approve" ||
    value === "reject" ||
    value === "request_changes" ||
    value === "comment"
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      messageId?: string;
      actorPhone?: string;
      actorName?: string;
      actorRole?: "manager" | "client";
      action?: string;
      text?: string;
    };

    const messageId = typeof body.messageId === "string" ? body.messageId.trim() : "";
    const actorPhone = normalizePhone(body.actorPhone ?? "");
    const action = body.action;
    const trimmedText =
      typeof body.text === "string" ? body.text.trim().slice(0, 2000) : "";

    if (!messageId || !actorPhone || !isValidAction(action)) {
      return NextResponse.json(
        { error: "Parametri obbligatori mancanti o non validi." },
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

    const preview = target.postPreview;
    const approval = preview?.approval;
    if (!preview || !approval?.enabled) {
      return NextResponse.json(
        { error: "Azioni di approvazione non attive per questo post." },
        { status: 400 }
      );
    }

    const managerPhone =
      normalizePhone(approval.managerPhone || "") ||
      normalizePhone(target.fromPhone);
    const clientPhone =
      normalizePhone(approval.clientPhone || "") ||
      normalizePhone(target.toPhone);

    const isManager = Boolean(managerPhone && phonesMatch(actorPhone, managerPhone));
    const isClient = Boolean(clientPhone && phonesMatch(actorPhone, clientPhone));

    if (!isManager && !isClient) {
      return NextResponse.json(
        { error: "Non sei autorizzato ad agire su questo post." },
        { status: 403 }
      );
    }

    const effectiveRole: "manager" | "client" =
      isClient && !isManager
        ? "client"
        : isManager && !isClient
          ? "manager"
          : body.actorRole === "manager"
            ? "manager"
            : "client";

    const isDecisionAction = action !== "comment";
    if (isDecisionAction && (!isClient || effectiveRole !== "client")) {
      return NextResponse.json(
        { error: "Solo il cliente destinatario può approvare, rifiutare o chiedere modifiche." },
        { status: 403 }
      );
    }

    if (action === "request_changes" && !trimmedText) {
      return NextResponse.json(
        { error: "Inserisci il testo delle modifiche richieste." },
        { status: 400 }
      );
    }

    if (action === "comment" && !trimmedText) {
      return NextResponse.json(
        { error: "Scrivi un commento prima di inviare." },
        { status: 400 }
      );
    }

    const existingComments: PostApprovalComment[] = Array.isArray(approval.comments)
      ? approval.comments
      : [];

    // Idempotency guard: avoid duplicate writes/notifications/messages on repeated identical actions
    if (isDecisionAction) {
      const targetStatus = actionToReviewStatus(action);
      if (approval.status === targetStatus) {
        const lastClientComment = [...existingComments]
          .reverse()
          .find((c) => c.role === "client");
        const samePayload =
          action === "approve" ||
          (action === "reject" &&
            (!trimmedText || lastClientComment?.text === trimmedText)) ||
          (action === "request_changes" &&
            lastClientComment?.text === trimmedText);
        if (samePayload) {
          return NextResponse.json({
            ok: true,
            idempotent: true,
            message: target,
          });
        }
      }
    } else {
      const lastComment = existingComments[existingComments.length - 1];
      if (
        lastComment &&
        phonesMatch(lastComment.fromPhone, actorPhone) &&
        lastComment.text === trimmedText
      ) {
        const lastTs = Date.parse(lastComment.createdAt);
        if (Number.isFinite(lastTs) && Date.now() - lastTs < 10_000) {
          return NextResponse.json({
            ok: true,
            idempotent: true,
            message: target,
          });
        }
      }
    }

    const accounts = await readSharedAccounts();
    const matchedActorAcc =
      accounts.find(
        (acc) =>
          phonesMatch(acc.phone, actorPhone) && acc.role === effectiveRole
      ) ?? accounts.find((acc) => phonesMatch(acc.phone, actorPhone));

    const resolvedActorName =
      (body.actorName ?? "").trim() ||
      matchedActorAcc?.name?.trim() ||
      actorPhone;

    const nowIso = new Date().toISOString();
    const nextComments: PostApprovalComment[] = [...existingComments];

    if (
      action === "comment" ||
      action === "request_changes" ||
      (action === "reject" && trimmedText.length > 0)
    ) {
      nextComments.push({
        id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fromPhone: actorPhone,
        senderName: resolvedActorName,
        role: effectiveRole,
        text: trimmedText,
        createdAt: nowIso,
      });
    }

    const nextApproval: SharedPostApproval = {
      enabled: true,
      managerPhone,
      clientPhone,
      status: isDecisionAction
        ? actionToReviewStatus(action)
        : approval.status || "pending",
      comments: nextComments,
      decidedAt: isDecisionAction ? nowIso : approval.decidedAt,
    };

    const updatedMessage: SharedMessage = {
      ...target,
      postPreview: {
        ...preview,
        approval: nextApproval,
      },
    };

    await upsertSharedMessages([updatedMessage]);

    if (!isDecisionAction) {
      return NextResponse.json({
        ok: true,
        idempotent: false,
        message: updatedMessage,
      });
    }

    // Decision action side effects:
    // 1) Update SocialPost in social_posts (and linked app_posts if present)
    // 2) Create in-app manager notification (post_review)
    // 3) Create client -> manager chat message notification
    const targetStatus = actionToReviewStatus(action);
    const postId = preview.id;

    const [socialPost, appClients, appPosts, authUsers] = await Promise.all([
      getRecord<SocialPostRecord>("social_posts", postId).catch(() => null),
      listRecords<AppClientRecord>("app_clients").catch(() => []),
      listRecords<AppPostRecord>("app_posts").catch(() => []),
      listRecords<OnlineUser>("auth_users").catch(() => []),
    ]);

    const resolvedPostTitle =
      preview.title?.trim() ||
      socialPost?.title?.trim() ||
      preview.caption?.trim().slice(0, 64) ||
      "Post social";

    const feedbackValue =
      targetStatus === "approved" ? undefined : trimmedText || undefined;

    if (socialPost) {
      const updatedSocialPost: SocialPostRecord = {
        ...socialPost,
        reviewStatus: targetStatus,
        reviewFeedback:
          targetStatus === "approved"
            ? undefined
            : feedbackValue ?? socialPost.reviewFeedback,
        reviewedAt: nowIso,
        status:
          socialPost.status === "bozza" || !socialPost.status
            ? "inviato"
            : socialPost.status,
        updatedAt: nowIso,
      };
      await putRecord(
        "social_posts",
        updatedSocialPost.id,
        updatedSocialPost,
        updatedSocialPost.createdAt ?? nowIso
      ).catch(() => {});
    }

    const linkedAppPost = appPosts.find(
      (p) =>
        (socialPost?.linkedReviewPostId &&
          p.id === socialPost.linkedReviewPostId) ||
        p.social_post_id === postId
    );
    if (linkedAppPost?.id) {
      await putRecord(
        "app_posts",
        String(linkedAppPost.id),
        {
          ...linkedAppPost,
          status: targetStatus,
          client_feedback:
            targetStatus === "approved" ? null : feedbackValue ?? null,
          updated_at: nowIso,
        },
        String(linkedAppPost.created_at ?? linkedAppPost.id)
      ).catch(() => {});
    }

    const matchedManagerAuth = authUsers.find((u) => {
      const role = u.role ?? u.user_metadata?.role;
      const phone = u.phone ?? u.user_metadata?.phone ?? "";
      return role === "manager" && Boolean(phone) && phonesMatch(phone, managerPhone);
    });
    const matchedManagerAcc = accounts.find(
      (acc) => acc.role === "manager" && phonesMatch(acc.phone, managerPhone)
    );

    const activeAppClients = appClients.filter(
      (c) => !c.deleted && !c.archived && !c.isDeleted
    );
    const matchedClient =
      activeAppClients.find(
        (c) =>
          c.phone &&
          phonesMatch(String(c.phone), clientPhone) &&
          (socialPost?.ownerUserId
            ? c.user_id === socialPost.ownerUserId
            : matchedManagerAuth?.id
              ? c.user_id === matchedManagerAuth.id
              : true)
      ) ??
      activeAppClients.find(
        (c) => c.phone && phonesMatch(String(c.phone), clientPhone)
      );

    const ownerUserId =
      socialPost?.ownerUserId?.trim() ||
      matchedManagerAuth?.id?.trim() ||
      matchedManagerAcc?.authUserId?.trim() ||
      (typeof matchedClient?.user_id === "string"
        ? matchedClient.user_id.trim()
        : "") ||
      matchedManagerAcc?.id?.trim() ||
      "";

    const clientDisplayName =
      resolvedActorName !== actorPhone
        ? resolvedActorName
        : (typeof matchedClient?.name === "string" && matchedClient.name.trim()) ||
          socialPost?.clientName?.trim() ||
          resolvedActorName;

    await createManagerPostReviewNotification({
      ownerUserId,
      clientId: String(matchedClient?.id ?? socialPost?.clientId ?? clientPhone),
      clientName: clientDisplayName,
      postId: linkedAppPost?.id ? String(linkedAppPost.id) : postId,
      socialPostId: postId,
      postTitle: resolvedPostTitle,
      platform: preview.platform || socialPost?.platform || "instagram",
      reviewStatus: targetStatus,
      feedback: targetStatus === "approved" ? null : feedbackValue ?? null,
      recipientPhoneFallback: managerPhone,
    }).catch(() => null);

    const chatNoticeText =
      action === "approve"
        ? `✅ Ho approvato il post "${resolvedPostTitle}".`
        : action === "reject"
          ? trimmedText
            ? `❌ Ho rifiutato il post "${resolvedPostTitle}": ${trimmedText}`
            : `❌ Ho rifiutato il post "${resolvedPostTitle}".`
          : `✏️ Ho richiesto modifiche al post "${resolvedPostTitle}": ${trimmedText}`;

    const chatNoticeMsg: SharedMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromPhone: clientPhone,
      toPhone: managerPhone,
      senderRole: "client",
      senderName: clientDisplayName,
      text: chatNoticeText,
      replyTo: {
        messageId: target.id,
        senderName: target.senderName || "Manager",
        fromPhone: managerPhone,
        preview: `📌 ${resolvedPostTitle}`,
      },
      createdAt: nowIso,
      timeLabel: formatTimeLabel(nowIso),
    };

    await insertSharedMessageAndTouchPresence(chatNoticeMsg);

    return NextResponse.json({
      ok: true,
      idempotent: false,
      message: updatedMessage,
      chatMessage: chatNoticeMsg,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Errore durante l'elaborazione dell'azione sul post.",
      },
      { status: 500 }
    );
  }
}
