"use client";

import {
  memo,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Check, CheckCheck, Pin, Reply } from "lucide-react";
import {
  LinkedMessageText,
  MessageMediaList,
  type SharedAttachment,
} from "@/components/chat/ChatComposerBar";
import {
  ReplyQuoteBlock,
  type ReplyReference,
} from "@/components/chat/MessageActionsUI";
import { PostPreviewCard } from "@/components/posts/PostPreviewCard";
import { PostApprovalBlock } from "@/components/chat/PostApprovalBlock";
import type { SharedPostPreview } from "@/lib/postTypes";

export interface RenderableChatMessage {
  id: string;
  fromPhone: string;
  toPhone: string;
  senderRole: "manager" | "client";
  senderName: string;
  text: string;
  attachment?: SharedAttachment;
  attachments?: SharedAttachment[];
  postPreview?: SharedPostPreview;
  createdAt: string;
  timeLabel: string;
  editedAt?: string;
  pinned?: boolean;
  pinnedAt?: string;
  readAt?: string;
  replyTo?: ReplyReference;
  optimistic?: boolean;
}

const EMPTY_ATTS: SharedAttachment[] = [];

function getMessageAttachments(msg: RenderableChatMessage): SharedAttachment[] {
  if (Array.isArray(msg.attachments) && msg.attachments.length > 0) {
    return msg.attachments;
  }
  if (msg.attachment) return [msg.attachment];
  return EMPTY_ATTS;
}

interface ChatMessageItemProps {
  msg: RenderableChatMessage;
  isMe: boolean;
  authorName: string;
  readAt?: string;
  viewerPhone?: string;
  viewerName?: string;
  viewerRole?: "manager" | "client";
  selectionMode: boolean;
  isSelected: boolean;
  isHighlighted: boolean;
  swipeOffset: number;
  onToggleSelect: (id: string) => void;
  onContextMenu: (e: ReactMouseEvent<HTMLDivElement>, msg: RenderableChatMessage) => void;
  onPointerDown: (e: ReactPointerEvent<HTMLDivElement>, msg: RenderableChatMessage) => void;
  onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerEnd: () => void;
  onJumpToMessage: (id: string) => void;
  onImageClick: (img: { url: string; name: string }) => void;
  onPostActionUpdated?: (
    updatedMsg: RenderableChatMessage,
    chatMessage?: RenderableChatMessage
  ) => void;
}

function ChatMessageItemInner({
  msg,
  isMe,
  authorName,
  readAt,
  viewerPhone,
  viewerName,
  viewerRole,
  selectionMode,
  isSelected,
  isHighlighted,
  swipeOffset,
  onToggleSelect,
  onContextMenu,
  onPointerDown,
  onPointerMove,
  onPointerEnd,
  onJumpToMessage,
  onImageClick,
  onPostActionUpdated,
}: ChatMessageItemProps) {
  const atts = getMessageAttachments(msg);
  const isVoiceOnly =
    !msg.postPreview &&
    !msg.text &&
    atts.length > 0 &&
    atts.every((att) => att.mimeType.startsWith("audio/"));
  const swipeReady = swipeOffset >= 48;

  return (
    <div
      id={`chat-msg-${msg.id}`}
      style={{ contain: "layout style" }}
      onClick={selectionMode ? () => onToggleSelect(msg.id) : undefined}
      className={`relative flex items-center gap-2.5 rounded-2xl transition-colors ${
        selectionMode ? "cursor-pointer px-1.5 py-0.5 hover:bg-white/[0.05]" : ""
      }`}
    >
      {swipeOffset > 6 && (
        <div
          style={{
            opacity: Math.min(1, swipeOffset / 44),
            transform: `scale(${swipeReady ? 1.12 : Math.min(1, 0.72 + swipeOffset / 160)})`,
          }}
          className={`pointer-events-none absolute left-1 z-10 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-colors ${
            swipeReady
              ? "border-sky-200/80 bg-sky-400/35 text-white"
              : "border-white/50 bg-white/18 text-white/85"
          }`}
        >
          <Reply className="h-4 w-4" />
        </div>
      )}

      {selectionMode && (
        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
            isSelected
              ? "border-sky-200 bg-sky-400/55 text-white"
              : "border-white/50 bg-white/10 text-transparent"
          }`}
        >
          <Check className="h-3 w-3" />
        </span>
      )}

      <div
        style={{
          transform: swipeOffset > 0 ? `translateX(${swipeOffset}px)` : undefined,
          transition: swipeOffset > 0 ? "none" : "transform 0.18s ease-out",
        }}
        className={`flex flex-1 min-w-0 ${isMe ? "justify-end" : "justify-start"}`}
      >
        {isVoiceOnly ? (
          <div
            onContextMenu={(e) => onContextMenu(e, msg)}
            onPointerDown={(e) => onPointerDown(e, msg)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            className={`flex max-w-[90%] md:max-w-[70%] flex-col gap-1 rounded-2xl p-1 transition-shadow select-none sm:select-text touch-pan-y ${
              isMe ? "items-end" : "items-start"
            } ${isHighlighted ? "ring-2 ring-white/75 bg-white/[0.06]" : ""}`}
          >
            <p
              className={`px-1 text-[11px] font-semibold leading-tight ${
                isMe ? "text-sky-100/90" : "text-teal-100/90"
              }`}
            >
              {authorName}
            </p>

            {msg.replyTo && (
              <ReplyQuoteBlock
                replyTo={msg.replyTo}
                isMe={isMe}
                onJumpToMessage={onJumpToMessage}
              />
            )}

            <MessageMediaList
              messageId={msg.id}
              attachments={atts}
              onImageClick={onImageClick}
              isMe={isMe}
            />

            <div className="flex items-center justify-end gap-1 px-1 text-[10px] text-white/75">
              {msg.pinned && <Pin className="h-2.5 w-2.5 text-sky-200" />}
              {msg.editedAt && (
                <span className="italic text-white/65">modificato</span>
              )}
              <span>{msg.timeLabel}</span>
              {isMe && (
                <CheckCheck
                  className={`h-3.5 w-3.5 ${readAt ? "text-sky-300" : ""}`}
                />
              )}
            </div>
          </div>
        ) : (
          <div
            onContextMenu={(e) => onContextMenu(e, msg)}
            onPointerDown={(e) => onPointerDown(e, msg)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            className={`max-w-[88%] md:max-w-[65%] rounded-2xl border px-3 py-2 md:px-3.5 md:py-2.5 text-sm text-white space-y-1.5 transition-shadow touch-pan-y ${
              isMe
                ? "rounded-br-sm border-sky-100/50 bg-sky-200/[0.09] shadow-[0_4px_14px_-6px_rgba(56,189,248,0.16),inset_0_1px_1px_rgba(255,255,255,0.82)]"
                : "rounded-bl-sm border-teal-100/45 bg-teal-200/[0.08] shadow-[0_4px_14px_-6px_rgba(45,212,191,0.14),inset_0_1px_1px_rgba(255,255,255,0.80)]"
            } ${isHighlighted ? "ring-2 ring-white/80" : ""}`}
          >
            <p
              className={`text-[11px] font-semibold leading-tight ${
                isMe ? "text-sky-100/90" : "text-teal-100/90"
              }`}
            >
              {authorName}
            </p>

            {msg.replyTo && (
              <ReplyQuoteBlock
                replyTo={msg.replyTo}
                isMe={isMe}
                onJumpToMessage={onJumpToMessage}
              />
            )}

            {msg.postPreview ? (
              <div className="space-y-1.5">
                <PostPreviewCard
                  post={msg.postPreview}
                  authorName={authorName}
                  compact
                  onImageClick={onImageClick}
                />
                {msg.postPreview.approval?.enabled && (
                  <PostApprovalBlock
                    messageId={msg.id}
                    approval={msg.postPreview.approval}
                    viewerPhone={viewerPhone}
                    viewerName={viewerName}
                    viewerRole={viewerRole}
                    onMessageUpdated={onPostActionUpdated}
                  />
                )}
              </div>
            ) : (
              <>
                <MessageMediaList
                  messageId={msg.id}
                  attachments={atts}
                  onImageClick={onImageClick}
                  isMe={isMe}
                />

                {msg.text && <LinkedMessageText text={msg.text} />}
              </>
            )}

            <div className="flex items-center justify-end gap-1 text-[10px] text-white/75">
              {msg.pinned && <Pin className="h-2.5 w-2.5 text-sky-200" />}
              {msg.editedAt && (
                <span className="italic text-white/65">modificato</span>
              )}
              <span>{msg.timeLabel}</span>
              {isMe && (
                <CheckCheck
                  className={`h-3.5 w-3.5 ${readAt ? "text-sky-300" : ""}`}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export const ChatMessageItem = memo(ChatMessageItemInner);
