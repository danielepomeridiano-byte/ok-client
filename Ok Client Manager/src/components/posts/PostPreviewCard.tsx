"use client";

import {
  Bookmark,
  CalendarClock,
  ExternalLink,
  Heart,
  ImageIcon,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Send,
  Share2,
} from "lucide-react";
import {
  ASPECT_RATIO_CLASS,
  PLATFORM_META,
  type SharedPostPreview,
} from "@/lib/postTypes";

interface PostPreviewCardProps {
  post: SharedPostPreview;
  authorName?: string;
  compact?: boolean;
  onImageClick?: (img: { url: string; name: string }) => void;
  showSocialChrome?: boolean;
}

export function PostPreviewCard({
  post,
  authorName = "Il tuo brand",
  compact = false,
  onImageClick,
  showSocialChrome = true,
}: PostPreviewCardProps) {
  const platform = PLATFORM_META[post.platform] ?? PLATFORM_META.instagram;
  const ratioClass = compact
    ? "aspect-[4/3] max-h-60"
    : ASPECT_RATIO_CLASS[post.aspectRatio] ?? "aspect-[4/5]";
  const initials =
    authorName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "OK";

  const formattedDate = (() => {
    if (!post.scheduledAt) return null;
    const d = new Date(post.scheduledAt);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString("it-IT", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  })();

  const safeLink = (() => {
    if (!post.link?.trim()) return null;
    const trimmed = post.link.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  })();

  return (
    <article
      className={`overflow-hidden rounded-2xl border border-white/55 bg-slate-950/32 text-white backdrop-blur-xl shadow-[0_14px_34px_-12px_rgba(15,23,42,0.38),inset_0_1px_1px_rgba(255,255,255,0.65)] ${
        compact ? "w-full max-w-[300px]" : "w-full max-w-[420px] mx-auto"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 border-b border-white/20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/60 bg-white/18 text-[11px] font-bold text-white shadow-inner">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white leading-tight">
              {authorName}
            </p>
            <div className="flex items-center gap-1.5 text-[10px] text-white/75 leading-tight mt-0.5">
              <span
                className={`rounded-full border px-1.5 py-px text-[9px] font-semibold uppercase tracking-wide ${platform.badgeClass}`}
              >
                {platform.label}
              </span>
              {post.location && (
                <span className="inline-flex items-center gap-0.5 truncate max-w-[140px]">
                  <MapPin className="h-2.5 w-2.5 shrink-0" />
                  <span className="truncate">{post.location}</span>
                </span>
              )}
            </div>
          </div>
        </div>
        <MoreHorizontal className="h-4 w-4 shrink-0 text-white/65" />
      </div>

      {/* Media */}
      {post.imageUrl ? (
        <div
          className={`relative w-full overflow-hidden bg-slate-900/50 ${ratioClass} ${
            onImageClick ? "cursor-zoom-in" : ""
          }`}
          onClick={() =>
            onImageClick?.({
              url: post.imageUrl!,
              name: post.imageName || post.title || "Immagine post",
            })
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.imageUrl}
            alt={post.title || "Anteprima post"}
            className="h-full w-full object-cover"
          />
          <span className="absolute bottom-2 right-2 rounded-full border border-white/40 bg-slate-950/55 px-2 py-0.5 text-[10px] font-semibold text-white/95 backdrop-blur-md">
            {post.aspectRatio}
          </span>
        </div>
      ) : (
        <div
          className={`flex w-full flex-col items-center justify-center gap-1.5 bg-white/[0.06] text-white/55 border-b border-white/15 ${
            compact ? "h-32" : "h-52"
          }`}
        >
          <ImageIcon className="h-7 w-7 opacity-60" />
          <span className="text-[11px]">Nessuna immagine</span>
        </div>
      )}

      {/* Social action icons */}
      {showSocialChrome && (
        <div className="flex items-center justify-between px-3.5 pt-2.5 pb-1 text-white/85">
          <div className="flex items-center gap-3.5">
            <Heart className="h-4 w-4" />
            <MessageCircle className="h-4 w-4" />
            <Send className="h-4 w-4" />
          </div>
          <Bookmark className="h-4 w-4" />
        </div>
      )}

      {/* Body */}
      <div className="px-3.5 py-2.5 space-y-2">
        {post.title && (
          <h4
            className={`${
              compact ? "text-xs" : "text-sm"
            } font-bold text-white leading-snug`}
          >
            {post.title}
          </h4>
        )}

        {post.caption && (
          <p
            className={`${
              compact ? "text-[11px] line-clamp-4" : "text-xs"
            } leading-relaxed text-white/90 whitespace-pre-wrap break-words`}
          >
            {post.caption}
          </p>
        )}

        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-sky-200/35 bg-sky-300/14 px-2 py-0.5 text-[10px] font-medium text-sky-100"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {(post.cta || safeLink || formattedDate) && (
          <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-white/15">
            {post.cta && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/45 bg-white/16 px-2.5 py-1 text-[10px] font-semibold text-white">
                <Share2 className="h-2.5 w-2.5" />
                {post.cta}
              </span>
            )}
            {safeLink && (
              <a
                href={safeLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 rounded-full border border-sky-200/40 bg-sky-400/16 px-2.5 py-1 text-[10px] font-medium text-sky-100 hover:bg-sky-400/26 transition-colors"
              >
                <ExternalLink className="h-2.5 w-2.5" />
                Apri link
              </a>
            )}
            {formattedDate && (
              <span className="inline-flex items-center gap-1 text-[10px] text-white/75 ml-auto">
                <CalendarClock className="h-3 w-3" />
                {formattedDate}
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
