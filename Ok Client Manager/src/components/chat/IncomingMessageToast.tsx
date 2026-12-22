"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { BellOff, Check, CheckCheck, Loader2, Send, X } from "lucide-react";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import { playMessageSentSound } from "@/lib/chatSounds";
import {
  addOptimisticMessage,
  markConversationReadSmart,
  phonesMatchClient,
  reconcileOptimisticMessage,
  refreshMessagingNow,
  removeOptimisticMessage,
  type MessagingMessage,
} from "@/lib/messagingStore";

export interface IncomingToastData {
  id: string;
  fromPhone: string;
  senderName: string;
  senderSubtitle?: string;
  roleLabel?: string;
  role?: "manager" | "client";
  avatarSeed: string;
  avatarFallback: string;
  avatarUrl?: string;
  text: string;
  timeLabel: string;
}

interface IncomingMessageToastProps {
  toast: IncomingToastData | null;
  ownPhone: string;
  ownName: string;
  ownRole: "manager" | "client";
  avatarCacheScope?: string | null;
  onOpenChat: (phone: string) => void;
  onDismiss: () => void;
  onMarkRead: (phone: string) => void;
  onMutePeer: (phone: string) => void;
  onBusyChange?: (busy: boolean) => void;
}

const INITIAL_AUTO_DISMISS_MS = 9000;
const RESUME_AUTO_DISMISS_MS = 5000;
const REPLY_SENT_CLOSE_MS = 850;

function formatNowTimeLabel(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("it-IT", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function IncomingMessageToast({
  toast,
  ownPhone,
  ownName,
  ownRole,
  avatarCacheScope,
  onOpenChat,
  onDismiss,
  onMarkRead,
  onMutePeer,
  onBusyChange,
}: IncomingMessageToastProps) {
  const [replyText, setReplyText] = useState("");
  const [isHovered, setIsHovered] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const [replySent, setReplySent] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const sendingRef = useRef(false);
  const prevPeerRef = useRef("");
  const hasInteractedRef = useRef(false);
  const autoDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sentCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const toastId = toast?.id ?? "";
  const toastFromPhone = toast?.fromPhone ?? "";

  // Reset internal state when toast closes or switches to a different peer
  useEffect(() => {
    if (sentCloseTimerRef.current) {
      clearTimeout(sentCloseTimerRef.current);
      sentCloseTimerRef.current = null;
    }

    if (!toastFromPhone) {
      prevPeerRef.current = "";
      hasInteractedRef.current = false;
      sendingRef.current = false;
      setReplyText("");
      setIsHovered(false);
      setIsInputFocused(false);
      setSending(false);
      setReplySent(false);
      setSendError(null);
      return;
    }

    const samePeer =
      Boolean(prevPeerRef.current) &&
      phonesMatchClient(prevPeerRef.current, toastFromPhone);
    prevPeerRef.current = toastFromPhone;

    if (!samePeer) {
      hasInteractedRef.current = false;
      sendingRef.current = false;
      setReplyText("");
      setIsHovered(false);
      setIsInputFocused(false);
      setSending(false);
      setReplySent(false);
      setSendError(null);
    } else {
      // New message from the same peer: keep draft & focus intact
      setReplySent(false);
      setSendError(null);
    }
  }, [toastId, toastFromPhone]);

  // Notify parent when the user is actively interacting so another peer doesn't overwrite their draft
  useEffect(() => {
    const busy = Boolean(
      toastFromPhone &&
        (isInputFocused || replyText.trim().length > 0 || sending || replySent)
    );
    onBusyChange?.(busy);
  }, [toastFromPhone, isInputFocused, replyText, sending, replySent, onBusyChange]);

  useEffect(() => {
    return () => {
      onBusyChange?.(false);
      if (autoDismissTimerRef.current) {
        clearTimeout(autoDismissTimerRef.current);
      }
      if (sentCloseTimerRef.current) {
        clearTimeout(sentCloseTimerRef.current);
      }
    };
  }, [onBusyChange]);

  // Auto-dismiss timer with pause on hover, input focus, non-empty reply, sending, or error
  useEffect(() => {
    if (autoDismissTimerRef.current) {
      clearTimeout(autoDismissTimerRef.current);
      autoDismissTimerRef.current = null;
    }
    if (!toastId || replySent) return;

    const isPaused =
      isHovered ||
      isInputFocused ||
      replyText.trim().length > 0 ||
      sending ||
      Boolean(sendError);

    if (isPaused) return;

    const delayMs = hasInteractedRef.current
      ? RESUME_AUTO_DISMISS_MS
      : INITIAL_AUTO_DISMISS_MS;

    autoDismissTimerRef.current = setTimeout(() => {
      autoDismissTimerRef.current = null;
      onDismissRef.current();
    }, delayMs);

    return () => {
      if (autoDismissTimerRef.current) {
        clearTimeout(autoDismissTimerRef.current);
        autoDismissTimerRef.current = null;
      }
    };
  }, [toastId, isHovered, isInputFocused, replyText, sending, replySent, sendError]);

  // Allow Escape key to close the notification and remove backdrop blur
  useEffect(() => {
    if (!toastId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !sendingRef.current) {
        onDismissRef.current();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toastId]);

  if (!toast) return null;

  async function handleReplySubmit(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!toast || sendingRef.current) return;

    const trimmed = replyText.trim();
    if (!trimmed) return;

    const senderPhone = ownPhone.trim();
    if (!senderPhone) {
      setSendError("Numero account non disponibile.");
      return;
    }

    sendingRef.current = true;
    setSending(true);
    setSendError(null);

    const targetPhone = toast.fromPhone;
    const senderName = ownName.trim() || senderPhone;
    const nowIso = new Date().toISOString();
    const tempId = `opt-toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    markConversationReadSmart(senderPhone, targetPhone, { force: true });

    addOptimisticMessage({
      id: tempId,
      fromPhone: senderPhone,
      toPhone: targetPhone,
      senderRole: ownRole,
      senderName,
      text: trimmed,
      createdAt: nowIso,
      timeLabel: formatNowTimeLabel(nowIso),
      optimistic: true,
    });
    void playMessageSentSound();

    try {
      const res = await fetch("/api/messaging/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromPhone: senderPhone,
          toPhone: targetPhone,
          senderRole: ownRole,
          senderName,
          text: trimmed,
        }),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errBody.error || "Impossibile inviare il messaggio.");
      }

      const json = (await res.json().catch(() => ({}))) as {
        message?: MessagingMessage;
      };

      if (json.message) {
        reconcileOptimisticMessage(tempId, json.message);
      } else {
        removeOptimisticMessage(tempId);
        void refreshMessagingNow(senderPhone, true);
      }

      setReplyText("");
      setIsInputFocused(false);
      setReplySent(true);

      if (sentCloseTimerRef.current) {
        clearTimeout(sentCloseTimerRef.current);
      }
      sentCloseTimerRef.current = setTimeout(() => {
        sentCloseTimerRef.current = null;
        onDismissRef.current();
      }, REPLY_SENT_CLOSE_MS);
    } catch (err) {
      removeOptimisticMessage(tempId);
      setSendError(
        err instanceof Error ? err.message : "Errore durante l'invio."
      );
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <>
      {/* Evident full-screen backdrop blur + dark veil behind the notification; click dismisses */}
      <div
        data-toast-blur-backdrop="true"
        style={{
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
        }}
        className="fixed inset-0 z-[65] bg-slate-950/35 pointer-events-auto transition-opacity duration-200"
        onClick={() => {
          if (!sendingRef.current) {
            onDismiss();
          }
        }}
        aria-hidden="true"
      />

      {/* Top-Right Slide-In Liquid Glass Interactive Message Notification */}
      <div
        role="dialog"
        aria-label={`Nuovo messaggio da ${toast.senderName}`}
        className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 md:left-auto md:top-20 md:right-6 z-[70] md:w-[24rem] md:max-w-[calc(100vw-3rem)] animate-slide-in-right"
      >
        <div
          onMouseEnter={() => {
            hasInteractedRef.current = true;
            setIsHovered(true);
          }}
          onMouseLeave={() => setIsHovered(false)}
          className="rounded-2xl border border-white/70 bg-slate-900/88 p-4 text-white backdrop-blur-2xl backdrop-saturate-150 shadow-[0_24px_60px_-12px_rgba(2,6,23,0.72),inset_0_1px_1px_rgba(255,255,255,0.45)] ring-1 ring-sky-300/30 transition-colors"
        >
          {/* Header & message preview (clicking opens the chat) */}
          <div className="flex items-start gap-2.5">
            <button
              type="button"
              onClick={() => onOpenChat(toast.fromPhone)}
              className="flex min-w-0 flex-1 items-start gap-3 rounded-xl -m-1 p-1 text-left hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ProfileAvatar
                name={toast.avatarSeed}
                avatarUrl={toast.avatarUrl}
                size="md"
                fallback={toast.avatarFallback}
                cacheScope={avatarCacheScope}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {toast.senderName}
                    </p>
                    {toast.roleLabel && (
                      <span
                        className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${
                          toast.role === "manager"
                            ? "border-sky-200/55 bg-sky-400/20 text-sky-100"
                            : toast.role === "client"
                              ? "border-emerald-200/55 bg-emerald-400/20 text-emerald-100"
                              : "border-white/35 bg-white/10 text-white/75"
                        }`}
                      >
                        {toast.roleLabel}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-[10px] text-white/75">
                    {toast.timeLabel}
                  </span>
                </div>
                {toast.senderSubtitle && (
                  <p className="truncate text-[11px] font-medium text-sky-100/90">
                    {toast.senderSubtitle}
                  </p>
                )}
                <p className="mt-0.5 line-clamp-2 break-words text-xs text-white/90">
                  {toast.text}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss();
              }}
              className="shrink-0 rounded-full p-1 text-white/75 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
              aria-label="Chiudi notifica"
              title="Chiudi"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {replySent ? (
            <div className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200/55 bg-emerald-400/20 px-3 py-2 text-xs font-semibold text-emerald-50">
              <Check className="h-3.5 w-3.5" />
              <span>Risposta inviata</span>
            </div>
          ) : (
            <>
              {/* Inline quick reply form */}
              <form
                onSubmit={(e) => void handleReplySubmit(e)}
                className="mt-3 flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={replyText}
                  disabled={sending}
                  onFocus={() => {
                    hasInteractedRef.current = true;
                    setIsInputFocused(true);
                  }}
                  onBlur={() => setIsInputFocused(false)}
                  onChange={(e) => {
                    setReplyText(e.target.value);
                    if (sendError) setSendError(null);
                  }}
                  placeholder="Scrivi una risposta rapida..."
                  aria-label="Risposta rapida"
                  className="min-w-0 flex-1 rounded-xl border border-white/50 bg-slate-950/65 px-3 py-2 text-sm md:text-xs text-white placeholder:text-white/70 focus:border-sky-300 focus:bg-slate-950/80 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-sky-200/80 bg-sky-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-sky-400 active:scale-[0.98] transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Rispondi"
                >
                  {sending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Rispondi</span>
                </button>
              </form>

              {sendError && (
                <p className="mt-1.5 rounded-lg border border-rose-200/45 bg-rose-500/20 px-2.5 py-1 text-[11px] text-rose-100">
                  {sendError}
                </p>
              )}

              {/* Notification actions */}
              <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/20 pt-2.5">
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => onMarkRead(toast.fromPhone)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/55 bg-white/18 px-2.5 py-2 text-xs font-semibold text-white hover:bg-white/28 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CheckCheck className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Segna come letto</span>
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => onMutePeer(toast.fromPhone)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/55 bg-white/18 px-2.5 py-2 text-xs font-semibold text-white hover:bg-white/28 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <BellOff className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Silenzia 8h</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
