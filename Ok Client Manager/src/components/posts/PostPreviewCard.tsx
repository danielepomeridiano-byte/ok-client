"use client";

import {
  Bookmark,
  CalendarClock,
  Disc3,
  ExternalLink,
  Film,
  Heart,
  ImageIcon,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Plus,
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

function isVideoMedia(url?: string, mimeType?: string): boolean {
  if (mimeType?.toLowerCase().startsWith("video/")) return true;
  if (!url) return false;
  return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url);
}

function toHandle(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._]+/g, "")
    .slice(0, 24);
  return cleaned || "brand";
}

function TikTokPreviewCard({
  post,
  authorName,
  initials,
  compact,
  onImageClick,
  showSocialChrome,
  formattedDate,
  safeLink,
}: {
  post: SharedPostPreview;
  authorName: string;
  initials: string;
  compact: boolean;
  onImageClick?: (img: { url: string; name: string }) => void;
  showSocialChrome: boolean;
  formattedDate: string | null;
  safeLink: string | null;
}) {
  const isVideo = isVideoMedia(post.imageUrl, post.imageMimeType);
  const handle = toHandle(authorName);
  const platform = PLATFORM_META.tiktok;

  return (
    <article
      data-preview-variant="tiktok"
      className={`relative aspect-[9/16] overflow-hidden rounded-[26px] border border-white/50 bg-slate-950 text-white shadow-[0_20px_50px_-14px_rgba(15,23,42,0.68),inset_0_1px_1px_rgba(255,255,255,0.55)] ${
        compact ? "w-full max-w-[240px]" : "w-full max-w-[292px] mx-auto"
      }`}
    >
      {/* Full-bleed vertical 9:16 media */}
      <div
        className={`absolute inset-0 ${
          post.imageUrl && !isVideo && onImageClick ? "cursor-zoom-in" : ""
        }`}
        onClick={() => {
          if (post.imageUrl && !isVideo) {
            onImageClick?.({
              url: post.imageUrl,
              name: post.imageName || post.title || "Anteprima TikTok",
            });
          }
        }}
      >
        {post.imageUrl ? (
          isVideo ? (
            <video
              src={post.imageUrl}
              className="h-full w-full object-cover"
              autoPlay
              muted
              loop
              playsInline
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.imageUrl}
              alt={post.title || "Anteprima TikTok"}
              className="h-full w-full object-cover"
            />
          )
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-slate-800/95 via-slate-900 to-slate-950 pt-12 pb-28 pl-6 pr-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/25 bg-white/10 text-cyan-200 backdrop-blur-md">
              <Film className="h-6 w-6" />
            </span>
            <p className="text-xs font-semibold text-white/90">
              Anteprima verticale 9:16
            </p>
            <p className="max-w-[180px] text-[10px] text-white/60 leading-relaxed">
              Carica una cover o un&apos;immagine per visualizzare il post a
              schermo intero.
            </p>
          </div>
        )}
      </div>

      {/* Top & bottom dark readability scrims */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/65 via-black/25 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-black/88 via-black/48 to-transparent"
      />

      {/* Top TikTok-like navigation header */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-2 px-3 pt-3">
        <span
          className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide backdrop-blur-md ${platform.badgeClass}`}
        >
          {platform.label}
        </span>

        {!compact && (
          <div className="flex items-center gap-2.5 text-[11px] font-semibold">
            <span className="text-white/65">Seguiti</span>
            <span className="relative text-white">
              Per te
              <span className="absolute -bottom-1 left-1/2 h-[2px] w-5 -translate-x-1/2 rounded-full bg-white" />
            </span>
          </div>
        )}

        <span className="rounded-full border border-white/30 bg-black/40 px-1.5 py-0.5 text-[9px] font-semibold text-white/90 backdrop-blur-md">
          9:16
        </span>
      </div>

      {/* Right-side vertical TikTok action rail */}
      {showSocialChrome && (
        <div
          className={`pointer-events-none absolute right-2.5 bottom-4 z-10 flex flex-col items-center ${
            compact ? "gap-2.5" : "gap-3.5"
          }`}
        >
          {/* Profile circle with + follow cue */}
          <div className="relative mb-0.5">
            <div
              className={`flex items-center justify-center rounded-full border-2 border-white bg-slate-900/80 font-bold text-white shadow-md ${
                compact ? "h-8 w-8 text-[10px]" : "h-10 w-10 text-xs"
              }`}
            >
              {initials}
            </div>
            <span className="absolute -bottom-1.5 left-1/2 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full bg-rose-500 text-white shadow">
              <Plus className="h-2.5 w-2.5 stroke-[3]" />
            </span>
          </div>

          <div className="flex flex-col items-center gap-0.5">
            <span
              className={`flex items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm ${
                compact ? "h-7 w-7" : "h-9 w-9"
              }`}
            >
              <Heart className={compact ? "h-4 w-4" : "h-5 w-5"} />
            </span>
            {!compact && (
              <span className="text-[9px] font-semibold text-white/90 drop-shadow">
                Mi piace
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-0.5">
            <span
              className={`flex items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm ${
                compact ? "h-7 w-7" : "h-9 w-9"
              }`}
            >
              <MessageCircle className={compact ? "h-4 w-4" : "h-5 w-5"} />
            </span>
            {!compact && (
              <span className="text-[9px] font-semibold text-white/90 drop-shadow">
                Commenti
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-0.5">
            <span
              className={`flex items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm ${
                compact ? "h-7 w-7" : "h-9 w-9"
              }`}
            >
              <Bookmark className={compact ? "h-4 w-4" : "h-5 w-5"} />
            </span>
            {!compact && (
              <span className="text-[9px] font-semibold text-white/90 drop-shadow">
                Salva
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-0.5">
            <span
              className={`flex items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm ${
                compact ? "h-7 w-7" : "h-9 w-9"
              }`}
            >
              <Share2 className={compact ? "h-4 w-4" : "h-5 w-5"} />
            </span>
            {!compact && (
              <span className="text-[9px] font-semibold text-white/90 drop-shadow">
                Condividi
              </span>
            )}
          </div>

          {/* Audio disc */}
          <div
            className={`mt-0.5 flex items-center justify-center rounded-full border-2 border-white/45 bg-gradient-to-tr from-slate-950 via-slate-700 to-slate-900 text-cyan-200 shadow-lg ${
              compact ? "h-7 w-7" : "h-9 w-9"
            }`}
          >
            <Disc3 className={compact ? "h-3.5 w-3.5" : "h-4.5 w-4.5"} />
          </div>
        </div>
      )}

      {/* Bottom-left TikTok metadata & caption overlay */}
      <div
        className={`absolute left-3 bottom-3.5 z-10 space-y-1.5 text-left ${
          showSocialChrome ? (compact ? "right-12" : "right-16") : "right-3"
        }`}
      >
        {(post.location || formattedDate) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {post.location && (
              <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-white/25 bg-black/45 px-2 py-0.5 text-[9px] font-medium text-white/95 backdrop-blur-md">
                <MapPin className="h-2.5 w-2.5 shrink-0 text-cyan-200" />
                <span className="truncate">{post.location}</span>
              </span>
            )}
            {formattedDate && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/45 px-2 py-0.5 text-[9px] font-medium text-white/90 backdrop-blur-md">
                <CalendarClock className="h-2.5 w-2.5 shrink-0" />
                <span>{formattedDate}</span>
              </span>
            )}
          </div>
        )}

        <p
          className={`truncate font-bold text-white drop-shadow ${
            compact ? "text-[11px]" : "text-[13px]"
          }`}
        >
          @{handle}
        </p>

        {post.title && (
          <h4
            className={`font-semibold text-white leading-snug drop-shadow ${
              compact ? "text-[11px] line-clamp-2" : "text-xs line-clamp-2"
            }`}
          >
            {post.title}
          </h4>
        )}

        {(post.caption || (post.tags && post.tags.length > 0)) && (
          <p
            className={`leading-snug text-white/92 whitespace-pre-wrap break-words drop-shadow ${
              compact ? "text-[10px] line-clamp-3" : "text-[11px] line-clamp-4"
            }`}
          >
            {post.caption}
            {post.tags && post.tags.length > 0 && (
              <>
                {post.caption ? " " : ""}
                <span className="font-semibold text-cyan-200">
                  {post.tags.map((t) => `#${t}`).join(" ")}
                </span>
              </>
            )}
          </p>
        )}

        {(post.cta || safeLink) && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {safeLink ? (
              <a
                href={safeLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 rounded-full border border-white/40 bg-white/18 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md hover:bg-white/28 transition-colors"
              >
                <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate max-w-[160px]">
                  {post.cta || "Apri link"}
                </span>
              </a>
            ) : post.cta ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/40 bg-white/18 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md">
                {post.cta}
              </span>
            ) : null}
          </div>
        )}

        {/* Audio / Sound bar */}
        <div className="flex items-center gap-1.5 pt-0.5 text-white/90">
          <Music2 className="h-3 w-3 shrink-0 text-cyan-200" />
          <p className="truncate text-[10px] font-medium drop-shadow">
            Suono originale · {authorName}
          </p>
        </div>
      </div>

      {/* Subtle TikTok-like bottom playback progress rail */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[3px] bg-white/20"
      >
        <div className="h-full w-1/3 rounded-r-full bg-white/85" />
      </div>
    </article>
  );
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

  // Dedicated authentic 9:16 vertical preview for TikTok
  if (post.platform === "tiktok") {
    return (
      <TikTokPreviewCard
        post={post}
        authorName={authorName}
        initials={initials}
        compact={compact}
        onImageClick={onImageClick}
        showSocialChrome={showSocialChrome}
        formattedDate={formattedDate}
        safeLink={safeLink}
      />
    );
  }

  // Shared clean feed preview for Instagram, Facebook (and LinkedIn / legacy posts)
  return (
    <article
      data-preview-variant="feed"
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
