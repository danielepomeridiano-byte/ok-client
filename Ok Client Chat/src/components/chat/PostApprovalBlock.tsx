"use client";

import { useState, type FormEvent } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  Pencil,
  Send,
  X,
  XCircle,
} from "lucide-react";
import {
  REVIEW_STATUS_META,
  type PostApprovalComment,
  type SharedPostApproval,
} from "@/lib/postTypes";
import {
  applyEditedMessage,
  phonesMatchClient,
  reconcileOptimisticMessage,
  refreshMessagingNow,
  type MessagingMessage,
} from "@/lib/messagingStore";

interface PostApprovalBlockProps {
  messageId: string;
  approval: SharedPostApproval;
  viewerPhone?: string;
  viewerName?: string;
  viewerRole?: "manager" | "client";
  onMessageUpdated?: (
    updatedMsg: MessagingMessage,
    chatMessage?: MessagingMessage
  ) => void;
}

function formatShortTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  if (sameDay) return `${hh}:${mm}`;
  const dd = String(d.getDate()).padStart(2, "0");
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mo} ${hh}:${mm}`;
}

export function PostApprovalBlock({
  messageId,
  approval,
  viewerPhone,
  viewerName,
  viewerRole,
  onMessageUpdated,
}: PostApprovalBlockProps) {
  const [showChangesBar, setShowChangesBar] = useState(false);
  const [changesText, setChangesText] = useState("");
  const [showReplyBar, setShowReplyBar] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!approval.enabled) return null;

  const matchesClient = Boolean(
    viewerPhone && phonesMatchClient(viewerPhone, approval.clientPhone)
  );
  const matchesManager = Boolean(
    viewerPhone && phonesMatchClient(viewerPhone, approval.managerPhone)
  );

  const isClientRecipient =
    matchesClient &&
    (viewerRole ? viewerRole === "client" : !matchesManager);
  const isManagerParticipant =
    matchesManager &&
    (viewerRole ? viewerRole === "manager" : !matchesClient);
  const canParticipate = isClientRecipient || isManagerParticipant;

  const statusMeta =
    REVIEW_STATUS_META[approval.status] ?? REVIEW_STATUS_META.pending;
  const comments: PostApprovalComment[] = Array.isArray(approval.comments)
    ? approval.comments
    : [];

  const StatusIcon =
    approval.status === "approved"
      ? CheckCircle2
      : approval.status === "rejected"
        ? XCircle
        : approval.status === "changes_requested"
          ? Pencil
          : Clock;

  async function submitAction(
    action: "approve" | "reject" | "request_changes" | "comment",
    text?: string
  ) {
    if (!viewerPhone || submittingAction) return;
    const cleanText = (text ?? "").trim();
    if ((action === "request_changes" || action === "comment") && !cleanText) {
      setError(
        action === "request_changes"
          ? "Scrivi le modifiche da richiedere."
          : "Scrivi un messaggio prima di inviare."
      );
      return;
    }

    setSubmittingAction(action);
    setError(null);
    try {
      const actorRole: "manager" | "client" = isClientRecipient
        ? "client"
        : "manager";
      const res = await fetch("/api/messaging/post-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messageId,
          actorPhone: viewerPhone,
          actorName: viewerName,
          actorRole,
          action,
          text: cleanText || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: MessagingMessage;
        chatMessage?: MessagingMessage;
      };
      if (!res.ok || !data.message) {
        throw new Error(data.error || "Impossibile completare l'azione.");
      }

      if (action === "request_changes") {
        setChangesText("");
        setShowChangesBar(false);
      } else if (action === "comment") {
        setReplyText("");
      }

      applyEditedMessage(data.message);
      if (data.chatMessage) {
        reconcileOptimisticMessage(data.chatMessage.id, data.chatMessage);
      }
      onMessageUpdated?.(data.message, data.chatMessage);
      void refreshMessagingNow(viewerPhone, true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Errore durante l'aggiornamento del post."
      );
    } finally {
      setSubmittingAction(null);
    }
  }

  function handleChangesSubmit(e: FormEvent) {
    e.preventDefault();
    void submitAction("request_changes", changesText);
  }

  function handleReplySubmit(e: FormEvent) {
    e.preventDefault();
    void submitAction("comment", replyText);
  }

  const shouldShowReplyInput =
    canParticipate &&
    (comments.length > 0 ||
      approval.status === "changes_requested" ||
      showReplyBar);

  return (
    <div
      data-post-approval-block="true"
      data-approval-status={approval.status}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      className="w-full max-w-[300px] rounded-2xl border border-white/35 bg-slate-950/28 p-2.5 text-white backdrop-blur-xl space-y-2"
    >
      {/* Status row */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
        >
          <StatusIcon className="h-3 w-3 shrink-0" />
          <span>{statusMeta.label}</span>
        </span>
        {approval.decidedAt && (
          <span className="text-[10px] text-white/65">
            {formatShortTime(approval.decidedAt)}
          </span>
        )}
      </div>

      {/* 3 decision buttons — visible ONLY to recipient client while pending */}
      {isClientRecipient && approval.status === "pending" && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={Boolean(submittingAction)}
              data-post-action-btn="approve"
              onClick={() => void submitAction("approve")}
              className="flex-1 min-w-[76px] inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-200/65 bg-emerald-400/24 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-50 hover:bg-emerald-400/38 transition-colors cursor-pointer disabled:opacity-55"
            >
              {submittingAction === "approve" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Check className="h-3 w-3" />
              )}
              <span>Accetto</span>
            </button>

            <button
              type="button"
              disabled={Boolean(submittingAction)}
              data-post-action-btn="reject"
              onClick={() => void submitAction("reject")}
              className="flex-1 min-w-[76px] inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200/65 bg-rose-500/26 px-2.5 py-1.5 text-[11px] font-semibold text-rose-50 hover:bg-rose-500/40 transition-colors cursor-pointer disabled:opacity-55"
            >
              {submittingAction === "reject" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <X className="h-3 w-3" />
              )}
              <span>Rifiuto</span>
            </button>

            <button
              type="button"
              disabled={Boolean(submittingAction)}
              data-post-action-btn="request_changes"
              onClick={() => {
                setShowChangesBar((prev) => !prev);
                setError(null);
              }}
              className={`w-full inline-flex items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-55 ${
                showChangesBar
                  ? "border-amber-200/80 bg-amber-400/34 text-white"
                  : "border-amber-200/60 bg-amber-400/22 text-amber-50 hover:bg-amber-400/34"
              }`}
            >
              <Pencil className="h-3 w-3" />
              <span>Chiedi modifica</span>
            </button>
          </div>

          {showChangesBar && (
            <form
              onSubmit={handleChangesSubmit}
              className="flex items-center gap-1.5 pt-0.5"
            >
              <input
                type="text"
                value={changesText}
                onChange={(e) => setChangesText(e.target.value)}
                placeholder="Scrivi la modifica da richiedere..."
                disabled={Boolean(submittingAction)}
                autoFocus
                className="min-w-0 flex-1 rounded-xl border border-amber-200/50 bg-white/12 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/60 focus:outline-none focus:ring-1 focus:ring-amber-200/75"
              />
              <button
                type="submit"
                disabled={Boolean(submittingAction) || !changesText.trim()}
                className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-amber-200/70 bg-amber-400/32 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-400/45 transition-colors cursor-pointer disabled:opacity-50"
              >
                {submittingAction === "request_changes" ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Send className="h-3 w-3" />
                )}
                <span>Invia</span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* Outcome note after decision */}
      {approval.status !== "pending" && (
        <p className="text-[11px] text-white/80 leading-snug">
          {approval.status === "approved"
            ? isClientRecipient
              ? "Hai approvato questo post."
              : "Il cliente ha approvato questo post."
            : approval.status === "rejected"
              ? isClientRecipient
                ? "Hai rifiutato questo post."
                : "Il cliente ha rifiutato questo post."
              : isClientRecipient
                ? "Hai richiesto modifiche per questo post."
                : "Il cliente ha richiesto modifiche per questo post."}
        </p>
      )}

      {/* Post-specific comment thread */}
      {comments.length > 0 && (
        <div
          data-post-comment-thread="true"
          className="space-y-1.5 border-t border-white/20 pt-2"
        >
          <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-white/70">
            <MessageSquare className="h-3 w-3" />
            <span>Commenti post ({comments.length})</span>
          </p>
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5 liquid-glass-scroll">
            {comments.map((c) => {
              const isMgr = c.role === "manager";
              return (
                <div
                  key={c.id}
                  className={`rounded-xl border px-2.5 py-1.5 text-[11px] space-y-0.5 ${
                    isMgr
                      ? "border-sky-200/35 bg-sky-300/14"
                      : "border-amber-200/35 bg-amber-300/12"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate font-semibold text-white">
                        {c.senderName}
                      </span>
                      <span
                        className={`shrink-0 rounded-full border px-1.5 py-px text-[9px] font-semibold ${
                          isMgr
                            ? "border-sky-200/50 bg-sky-400/20 text-sky-100"
                            : "border-emerald-200/50 bg-emerald-400/20 text-emerald-100"
                        }`}
                      >
                        {isMgr ? "Manager" : "Cliente"}
                      </span>
                    </div>
                    <span className="shrink-0 text-[9px] text-white/65">
                      {formatShortTime(c.createdAt)}
                    </span>
                  </div>
                  <p className="text-white/92 whitespace-pre-wrap break-words leading-snug">
                    {c.text}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Inline reply input for the post thread (Manager & Client) */}
      {shouldShowReplyInput ? (
        <form
          onSubmit={handleReplySubmit}
          className="flex items-center gap-1.5 border-t border-white/15 pt-2"
        >
          <input
            type="text"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder={
              isManagerParticipant
                ? "Rispondi al cliente su questo post..."
                : "Rispondi nel thread del post..."
            }
            disabled={Boolean(submittingAction)}
            className="min-w-0 flex-1 rounded-xl border border-white/40 bg-white/12 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/60 focus:outline-none focus:ring-1 focus:ring-white/65"
          />
          <button
            type="submit"
            disabled={Boolean(submittingAction) || !replyText.trim()}
            className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-white/50 bg-white/18 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/30 transition-colors cursor-pointer disabled:opacity-50"
          >
            {submittingAction === "comment" ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Send className="h-3 w-3" />
            )}
            <span>Invia</span>
          </button>
        </form>
      ) : canParticipate ? (
        <div className="flex justify-end pt-0.5">
          <button
            type="button"
            onClick={() => setShowReplyBar(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/30 bg-white/10 px-2 py-1 text-[10px] font-medium text-white/85 hover:bg-white/20 transition-colors cursor-pointer"
          >
            <MessageSquare className="h-3 w-3" />
            <span>Commenta post</span>
          </button>
        </div>
      ) : null}

      {error && (
        <p className="rounded-xl border border-rose-200/50 bg-rose-500/22 px-2.5 py-1.5 text-[10px] text-rose-50">
          {error}
        </p>
      )}
    </div>
  );
}
