"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const AVATAR_TINTS = [
  "from-sky-400/45 to-indigo-500/45",
  "from-emerald-400/45 to-teal-500/45",
  "from-violet-400/45 to-fuchsia-500/45",
  "from-amber-400/45 to-orange-500/45",
  "from-rose-400/45 to-pink-500/45",
  "from-cyan-400/45 to-blue-500/45",
];

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function getTintClass(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TINTS[hash % AVATAR_TINTS.length];
}

const SIZE_CLASSES = {
  xs: "h-7 w-7 text-[10px]",
  sm: "h-8 w-8 text-[11px]",
  md: "h-10 w-10 text-xs",
  lg: "h-11 w-11 text-sm",
  xl: "h-14 w-14 text-base",
} as const;

const DOT_CLASSES = {
  xs: "h-2 w-2",
  sm: "h-2.5 w-2.5",
  md: "h-2.5 w-2.5",
  lg: "h-3 w-3",
  xl: "h-3.5 w-3.5",
} as const;

interface ProfileAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: keyof typeof SIZE_CLASSES;
  online?: boolean;
  fallback?: string;
  title?: string;
  className?: string;
  previewable?: boolean;
}

export function ProfileAvatar({
  name,
  avatarUrl,
  size = "md",
  online = false,
  fallback = "U",
  title,
  className = "",
  previewable = false,
}: ProfileAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  useEffect(() => {
    if (!previewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewOpen]);

  const initials = getInitials(name) || fallback;
  const showImage = Boolean(avatarUrl && !imgError);
  const tint = getTintClass(name || fallback);
  const canPreview = previewable && showImage;

  function handlePreviewClick(e: MouseEvent<HTMLDivElement>) {
    if (!canPreview) return;
    e.stopPropagation();
    e.preventDefault();
    setPreviewOpen(true);
  }

  return (
    <>
      <div
        title={canPreview ? `${title ?? name} — Clicca per ingrandire` : title ?? name}
        onClick={canPreview ? handlePreviewClick : undefined}
        role={canPreview ? "button" : undefined}
        tabIndex={canPreview ? 0 : undefined}
        onKeyDown={
          canPreview
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  setPreviewOpen(true);
                }
              }
            : undefined
        }
        className={`relative flex shrink-0 items-center justify-center rounded-full border border-white/60 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] ${
          showImage ? "bg-white/16" : `bg-gradient-to-br ${tint}`
        } font-bold text-white ${SIZE_CLASSES[size]} ${
          canPreview
            ? "cursor-zoom-in transition-transform hover:scale-105"
            : ""
        } ${className}`}
      >
        <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
          {showImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl!}
              alt={name}
              onError={() => setImgError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="select-none leading-none">{initials}</span>
          )}
        </div>

        {online && (
          <span
            className={`absolute bottom-0 right-0 rounded-full bg-emerald-400 ring-2 ring-white/85 ${DOT_CLASSES[size]}`}
          />
        )}
      </div>

      {previewOpen &&
        showImage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[140] flex flex-col items-center justify-center gap-4 bg-slate-950/55 p-6"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewOpen(false);
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPreviewOpen(false);
              }}
              aria-label="Chiudi foto profilo"
              className="fixed top-5 right-6 flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-white/20 text-white backdrop-blur-xl hover:bg-white/35 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div
              onClick={(e) => e.stopPropagation()}
              className="h-72 w-72 sm:h-96 sm:w-96 overflow-hidden rounded-full border-2 border-white/75 bg-white/10 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.55),inset_0_1px_1px_rgba(255,255,255,0.85)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={avatarUrl!}
                alt={name}
                className="h-full w-full object-cover"
              />
            </div>

            {name && (
              <p className="rounded-full border border-white/45 bg-white/16 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-xl">
                {name}
              </p>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
