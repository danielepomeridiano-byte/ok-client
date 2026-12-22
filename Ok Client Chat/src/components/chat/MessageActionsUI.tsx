"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  CheckCheck,
  CheckSquare,
  Copy,
  Info,
  Pencil,
  Pin,
  PinOff,
  Reply,
  Trash2,
  X,
} from "lucide-react";

export interface ReplyReference {
  messageId: string;
  senderName: string;
  fromPhone: string;
  preview: string;
}

export interface ActionableMessage {
  id: string;
  fromPhone: string;
  toPhone: string;
  text: string;
  createdAt: string;
  timeLabel: string;
  editedAt?: string;
  pinned?: boolean;
  pinnedAt?: string;
  readAt?: string;
  replyTo?: ReplyReference;
  attachment?: { name: string; mimeType: string };
  attachments?: Array<{ name: string; mimeType: string }>;
}

function formatFullDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function getMessagePreview(msg: ActionableMessage): string {
  if (msg.text) return msg.text;
  const atts =
    Array.isArray(msg.attachments) && msg.attachments.length > 0
      ? msg.attachments
      : msg.attachment
        ? [msg.attachment]
        : [];
  if (atts.length > 0) {
    if (atts[0].mimeType.startsWith("audio/")) return "🎤 Messaggio vocale";
    return `📎 ${atts.length > 1 ? `${atts.length} allegati` : atts[0].name}`;
  }
  return "Messaggio";
}

export function getActionableMessagePreview(msg: ActionableMessage): string {
  return getMessagePreview(msg);
}

interface MessageContextMenuProps {
  message: ActionableMessage | null;
  isMe: boolean;
  position: { x: number; y: number } | null;
  onClose: () => void;
  onReply: (msg: ActionableMessage) => void;
  onCopy: (msg: ActionableMessage) => void;
  onEdit: (msg: ActionableMessage) => void;
  onTogglePin: (msg: ActionableMessage) => void;
  onInfo: (msg: ActionableMessage) => void;
  onSelect: (msg: ActionableMessage) => void;
  onDelete: (msg: ActionableMessage) => void;
}

export function MessageContextMenu({
  message,
  isMe,
  position,
  onClose,
  onReply,
  onCopy,
  onEdit,
  onTogglePin,
  onInfo,
  onSelect,
  onDelete,
}: MessageContextMenuProps) {
  useEffect(() => {
    if (!message) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [message, onClose]);

  if (!message || !position || typeof document === "undefined") return null;

  const menuW = 200;
  const menuH = 296;
  const left = Math.max(
    12,
    Math.min(position.x, window.innerWidth - menuW - 12)
  );
  const top = Math.max(
    12,
    Math.min(position.y, window.innerHeight - menuH - 12)
  );

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[120]"
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
        aria-hidden="true"
      />
      <div
        style={{ left: `${left}px`, top: `${top}px`, width: `${menuW}px` }}
        onClick={(e) => e.stopPropagation()}
        className="fixed z-[125] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl border border-white/60 bg-white/18 p-1.5 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.88] shadow-[0_18px_42px_-12px_rgba(15,23,42,0.42),inset_0_1px_1px_rgba(255,255,255,0.82)] space-y-0.5"
      >
        <button
          type="button"
          onClick={() => {
            onReply(message);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-white hover:bg-white/22 transition-colors cursor-pointer"
        >
          <Reply className="h-3.5 w-3.5 shrink-0" />
          <span>Rispondi</span>
        </button>

        {message.text.trim().length > 0 && (
          <button
            type="button"
            onClick={() => {
              onCopy(message);
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-white hover:bg-white/22 transition-colors cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5 shrink-0" />
            <span>Copia</span>
          </button>
        )}

        {isMe && (
          <button
            type="button"
            onClick={() => {
              onEdit(message);
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-white hover:bg-white/22 transition-colors cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5 shrink-0" />
            <span>Modifica</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onTogglePin(message);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-white hover:bg-white/22 transition-colors cursor-pointer"
        >
          {message.pinned ? (
            <>
              <PinOff className="h-3.5 w-3.5 shrink-0" />
              <span>Rimuovi fissaggio</span>
            </>
          ) : (
            <>
              <Pin className="h-3.5 w-3.5 shrink-0" />
              <span>Fissa</span>
            </>
          )}
        </button>

        {isMe && (
          <button
            type="button"
            onClick={() => {
              onInfo(message);
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-white hover:bg-white/22 transition-colors cursor-pointer"
          >
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span>Info</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onSelect(message);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-white hover:bg-white/22 transition-colors cursor-pointer"
        >
          <CheckSquare className="h-3.5 w-3.5 shrink-0" />
          <span>Seleziona</span>
        </button>

        <div className="my-1 border-t border-white/20" />

        <button
          type="button"
          onClick={() => {
            onDelete(message);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-100 hover:bg-rose-400/28 transition-colors cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5 shrink-0" />
          <span>Elimina</span>
        </button>
      </div>
    </>,
    document.body
  );
}

interface MessageInfoModalProps {
  message: ActionableMessage | null;
  readAt?: string;
  recipientName: string;
  onClose: () => void;
}

export function MessageInfoModal({
  message,
  readAt,
  recipientName,
  onClose,
}: MessageInfoModalProps) {
  useEffect(() => {
    if (!message) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [message, onClose]);

  if (!message || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/40 p-3 md:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm max-h-[90dvh] overflow-y-auto md:max-h-none md:overflow-visible rounded-2xl md:rounded-3xl border border-white/60 bg-white/18 p-4 md:p-5 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.9] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.42),inset_0_1px_1px_rgba(255,255,255,0.82)] space-y-4"
      >
        <div className="flex items-center justify-between border-b border-white/25 pb-2.5">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-sky-200" />
            <h3 className="text-sm font-bold text-white">Info messaggio</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-white/75 hover:bg-white/15 hover:text-white cursor-pointer"
            aria-label="Chiudi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl border border-sky-100/45 bg-sky-200/[0.10] px-3.5 py-2.5 text-xs text-white/95 break-words">
          {getMessagePreview(message)}
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/25 bg-white/[0.07] px-3.5 py-2.5">
            <span className="font-medium text-white/80">Inviato</span>
            <span className="font-semibold text-white">
              {formatFullDateTime(message.createdAt)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/25 bg-white/[0.07] px-3.5 py-2.5">
            <div className="flex items-center gap-1.5">
              <CheckCheck
                className={`h-4 w-4 ${
                  readAt ? "text-sky-300" : "text-white/55"
                }`}
              />
              <span className="font-medium text-white/80">
                Letto da {recipientName}
              </span>
            </div>
            <span className="font-semibold text-white text-right">
              {readAt ? formatFullDateTime(readAt) : "Non ancora letto"}
            </span>
          </div>

          {message.editedAt && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/25 bg-white/[0.07] px-3.5 py-2.5">
              <span className="font-medium text-white/80">Modificato</span>
              <span className="font-semibold text-white">
                {formatFullDateTime(message.editedAt)}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

interface MessageEditModalProps {
  message: ActionableMessage | null;
  saving?: boolean;
  onClose: () => void;
  onSave: (messageId: string, newText: string) => void | Promise<void>;
}

export function MessageEditModal({
  message,
  saving = false,
  onClose,
  onSave,
}: MessageEditModalProps) {
  const [text, setText] = useState(message?.text ?? "");

  useEffect(() => {
    setText(message?.text ?? "");
  }, [message]);

  useEffect(() => {
    if (!message) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [message, onClose]);

  if (!message || typeof document === "undefined") return null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!message) return;
    void onSave(message.id, text);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/40 p-3 md:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto md:max-h-none md:overflow-visible rounded-2xl md:rounded-3xl border border-white/60 bg-white/18 p-4 md:p-5 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.9] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.42),inset_0_1px_1px_rgba(255,255,255,0.82)] space-y-4"
      >
        <div className="flex items-center justify-between border-b border-white/25 pb-2.5">
          <div className="flex items-center gap-2">
            <Pencil className="h-4 w-4 text-sky-200" />
            <h3 className="text-sm font-bold text-white">Modifica messaggio</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-white/75 hover:bg-white/15 hover:text-white cursor-pointer"
            aria-label="Chiudi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <textarea
          rows={3}
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Scrivi il nuovo testo..."
          className="w-full rounded-2xl border border-white/55 bg-white/14 px-3.5 py-2.5 text-sm text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
        />

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-2xl border border-white/45 bg-white/12 px-4 py-2 text-xs font-medium text-white hover:bg-white/22 transition-colors cursor-pointer disabled:opacity-50"
          >
            Annulla
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-white/65 bg-white/24 px-5 py-2 text-xs font-semibold text-white hover:bg-white/36 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{saving ? "Salvataggio..." : "Salva modifica"}</span>
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}

interface ReplyQuoteBlockProps {
  replyTo: ReplyReference;
  isMe: boolean;
  onJumpToMessage: (messageId: string) => void;
}

export function ReplyQuoteBlock({
  replyTo,
  isMe,
  onJumpToMessage,
}: ReplyQuoteBlockProps) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onJumpToMessage(replyTo.messageId);
      }}
      title="Vai al messaggio originale"
      className={`flex w-full min-w-0 flex-col items-start rounded-xl border-l-2 px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
        isMe
          ? "border-l-sky-200/90 bg-white/[0.08] hover:bg-white/[0.15]"
          : "border-l-teal-200/90 bg-white/[0.08] hover:bg-white/[0.15]"
      }`}
    >
      <span
        className={`truncate max-w-full text-[10px] font-semibold leading-tight ${
          isMe ? "text-sky-100" : "text-teal-100"
        }`}
      >
        {replyTo.senderName}
      </span>
      <span className="truncate max-w-full text-[11px] text-white/80 leading-snug">
        {replyTo.preview}
      </span>
    </button>
  );
}

interface ReplyPreviewBarProps {
  replyTo: ReplyReference | null;
  onCancel: () => void;
}

export function ReplyPreviewBar({ replyTo, onCancel }: ReplyPreviewBarProps) {
  if (!replyTo) return null;

  return (
    <div className="shrink-0 flex items-center justify-between gap-2 md:gap-2.5 border-t border-white/20 bg-white/[0.06] px-3 py-1.5 md:px-4 md:py-2 text-white">
      <div className="flex min-w-0 flex-1 items-center gap-2.5 border-l-2 border-l-sky-200/90 pl-2.5">
        <Reply className="h-3.5 w-3.5 shrink-0 text-sky-200" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold text-sky-100 leading-tight">
            Risposta a {replyTo.senderName}
          </p>
          <p className="truncate text-xs text-white/80 leading-snug">
            {replyTo.preview}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onCancel}
        aria-label="Annulla risposta"
        title="Annulla risposta"
        className="rounded-full p-1 text-white/75 hover:bg-white/18 hover:text-white transition-colors cursor-pointer shrink-0"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

interface PinnedMessagesBannerProps {
  pinnedMessages: ActionableMessage[];
  onJumpToMessage: (messageId: string) => void;
  onUnpin: (messageId: string) => void;
}

export function PinnedMessagesBanner({
  pinnedMessages,
  onJumpToMessage,
  onUnpin,
}: PinnedMessagesBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (activeIndex >= pinnedMessages.length) {
      setActiveIndex(0);
    }
  }, [pinnedMessages.length, activeIndex]);

  if (pinnedMessages.length === 0) return null;

  const current = pinnedMessages[activeIndex] ?? pinnedMessages[0];

  return (
    <div className="shrink-0 flex items-center justify-between gap-2 md:gap-3 border-b border-white/20 bg-white/[0.06] px-3 py-1.5 md:px-4 md:py-2 text-xs text-white">
      <button
        type="button"
        onClick={() => {
          onJumpToMessage(current.id);
          if (pinnedMessages.length > 1) {
            setActiveIndex((prev) => (prev + 1) % pinnedMessages.length);
          }
        }}
        className="flex min-w-0 flex-1 items-center gap-2.5 text-left hover:opacity-90 cursor-pointer"
        title="Vai al messaggio fissato"
      >
        <Pin className="h-3.5 w-3.5 shrink-0 text-sky-200" />
        <div className="min-w-0 flex-1">
          <span className="font-semibold text-sky-100 mr-1.5">
            Fissato
            {pinnedMessages.length > 1
              ? ` (${activeIndex + 1}/${pinnedMessages.length})`
              : ""}
            :
          </span>
          <span className="truncate text-white/85">
            {getMessagePreview(current)}
          </span>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onUnpin(current.id)}
        title="Rimuovi fissaggio"
        aria-label="Rimuovi fissaggio"
        className="rounded-full p-1 text-white/70 hover:bg-white/15 hover:text-white cursor-pointer shrink-0"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface SelectionActionBarProps {
  selectedMessages: ActionableMessage[];
  onCancel: () => void;
  onCopySelected: () => void;
  onPinSelected: (pinned: boolean) => void;
  onDeleteSelected: () => void;
}

export function SelectionActionBar({
  selectedMessages,
  onCancel,
  onCopySelected,
  onPinSelected,
  onDeleteSelected,
}: SelectionActionBarProps) {
  const count = selectedMessages.length;
  const hasCopyableText = selectedMessages.some((m) => m.text.trim().length > 0);
  const allPinned = count > 0 && selectedMessages.every((m) => Boolean(m.pinned));

  return (
    <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 md:gap-2.5 border-t border-white/20 bg-transparent px-2.5 py-2 md:px-4 md:py-3 text-white">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-white/45 bg-white/12 p-2 text-white hover:bg-white/24 transition-colors cursor-pointer"
          aria-label="Annulla selezione"
          title="Annulla selezione"
        >
          <X className="h-4 w-4" />
        </button>
        <span className="text-xs font-semibold">
          {count} {count === 1 ? "selezionato" : "selezionati"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {hasCopyableText && (
          <button
            type="button"
            disabled={count === 0}
            onClick={onCopySelected}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/50 bg-white/14 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/26 transition-colors cursor-pointer disabled:opacity-45"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copia</span>
          </button>
        )}

        <button
          type="button"
          disabled={count === 0}
          onClick={() => onPinSelected(!allPinned)}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/50 bg-white/14 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/26 transition-colors cursor-pointer disabled:opacity-45"
        >
          {allPinned ? (
            <>
              <PinOff className="h-3.5 w-3.5" />
              <span>Togli fissaggio</span>
            </>
          ) : (
            <>
              <Pin className="h-3.5 w-3.5" />
              <span>Fissa</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={count === 0}
          onClick={onDeleteSelected}
          className="inline-flex items-center gap-1.5 rounded-full border border-rose-200/50 bg-rose-400/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400/35 transition-colors cursor-pointer disabled:opacity-45"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Elimina</span>
        </button>
      </div>
    </div>
  );
}

interface DeleteMessageModalProps {
  messages: ActionableMessage[] | null;
  canDeleteForEveryone: boolean;
  deleting?: boolean;
  onClose: () => void;
  onDeleteForMe: () => void;
  onDeleteForEveryone: () => void;
}

export function DeleteMessageModal({
  messages,
  canDeleteForEveryone,
  deleting = false,
  onClose,
  onDeleteForMe,
  onDeleteForEveryone,
}: DeleteMessageModalProps) {
  useEffect(() => {
    if (!messages || messages.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [messages, onClose]);

  if (!messages || messages.length === 0 || typeof document === "undefined") {
    return null;
  }

  const count = messages.length;

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/40 p-3 md:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs max-h-[90dvh] overflow-y-auto md:max-h-none md:overflow-visible rounded-2xl md:rounded-3xl border border-white/60 bg-white/18 p-4 md:p-5 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.9] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.42),inset_0_1px_1px_rgba(255,255,255,0.82)] space-y-4"
      >
        <div className="flex items-center justify-between border-b border-white/25 pb-2.5">
          <div className="flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-rose-200" />
            <h3 className="text-sm font-bold text-white">
              {count === 1 ? "Elimina messaggio" : `Elimina ${count} messaggi`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-white/75 hover:bg-white/15 hover:text-white cursor-pointer"
            aria-label="Chiudi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-white/80 leading-relaxed">
          {canDeleteForEveryone
            ? count === 1
              ? "Scegli se eliminare questo messaggio per tutti i partecipanti o solo per te."
              : "Scegli se eliminare questi messaggi per tutti i partecipanti o solo per te."
            : count === 1
              ? "Puoi eliminare questo messaggio ricevuto solo dalla tua chat."
              : "La selezione include messaggi ricevuti: puoi eliminarli solo per te."}
        </p>

        <div className="flex flex-col gap-2">
          {canDeleteForEveryone && (
            <button
              type="button"
              disabled={deleting}
              onClick={onDeleteForEveryone}
              className="w-full rounded-2xl border border-rose-200/55 bg-rose-500/30 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-500/45 transition-colors cursor-pointer disabled:opacity-50"
            >
              {deleting ? "Eliminazione..." : "Elimina per tutti"}
            </button>
          )}

          <button
            type="button"
            disabled={deleting}
            onClick={onDeleteForMe}
            className={`w-full rounded-2xl border px-4 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50 ${
              canDeleteForEveryone
                ? "border-white/55 bg-white/16 hover:bg-white/28"
                : "border-rose-200/55 bg-rose-500/30 hover:bg-rose-500/45"
            }`}
          >
            {deleting ? "Eliminazione..." : "Elimina per me"}
          </button>

          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="w-full rounded-2xl border border-white/40 bg-white/10 px-4 py-2 text-xs font-medium text-white/90 hover:bg-white/20 transition-colors cursor-pointer disabled:opacity-50"
          >
            Annulla
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
