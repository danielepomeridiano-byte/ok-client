"use client";

import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  getCachedAvatarDataUrl,
  getInitialCachedAvatarDataUrl,
  isAvatarUrlReady,
  isClientHydrated,
  markAvatarUrlLoaded,
  subscribeAvatarCache,
  warmAvatarUrl,
} from "@/lib/avatarCache";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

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
  cacheScope?: string | null;
  loading?: boolean;
}

function ProfileAvatarInner({
  name,
  avatarUrl,
  size = "md",
  online = false,
  fallback = "U",
  title,
  className = "",
  previewable = false,
  cacheScope,
  loading = false,
}: ProfileAvatarProps) {
  const cleanUrl = typeof avatarUrl === "string" ? avatarUrl.trim() : "";

  const [cachedEntry, setCachedEntry] = useState<{
    url: string;
    dataUrl: string;
  } | null>(() => {
    const initial = getInitialCachedAvatarDataUrl(cleanUrl, cacheScope);
    return initial && cleanUrl ? { url: cleanUrl, dataUrl: initial } : null;
  });
  const [loadedUrl, setLoadedUrl] = useState<string | null>(() =>
    cleanUrl && isClientHydrated() && isAvatarUrlReady(cleanUrl, cacheScope)
      ? cleanUrl
      : null
  );
  const [erroredUrl, setErroredUrl] = useState<string | null>(null);
  const [fallbackRemoteUrl, setFallbackRemoteUrl] = useState<string | null>(
    null
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFallback, setPreviewFallback] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    if (!cleanUrl) return;
    const dataUrl = getCachedAvatarDataUrl(cleanUrl, cacheScope);
    if (dataUrl) {
      setCachedEntry((prev) =>
        prev?.url === cleanUrl && prev.dataUrl === dataUrl
          ? prev
          : { url: cleanUrl, dataUrl }
      );
      setLoadedUrl(cleanUrl);
      return;
    }

    if (isAvatarUrlReady(cleanUrl, cacheScope)) {
      setLoadedUrl(cleanUrl);
      return;
    }

    const imgEl = imgRef.current;
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      markAvatarUrlLoaded(cleanUrl, cacheScope);
      setLoadedUrl(cleanUrl);
    }
  }, [cleanUrl, cacheScope]);

  useEffect(() => {
    if (!cleanUrl) return;

    const syncFromCache = () => {
      const dataUrl = getCachedAvatarDataUrl(cleanUrl, cacheScope);
      if (dataUrl) {
        setCachedEntry((prev) =>
          prev?.url === cleanUrl && prev.dataUrl === dataUrl
            ? prev
            : { url: cleanUrl, dataUrl }
        );
        setLoadedUrl(cleanUrl);
      }
    };

    syncFromCache();
    const unsub = subscribeAvatarCache(syncFromCache);

    if (!getCachedAvatarDataUrl(cleanUrl, cacheScope)) {
      void warmAvatarUrl(cleanUrl, cacheScope);
    }

    return unsub;
  }, [cleanUrl, cacheScope]);

  useEffect(() => {
    if (!previewOpen) {
      setPreviewFallback(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewOpen]);

  const liveCachedDataUrl =
    cleanUrl && fallbackRemoteUrl !== cleanUrl
      ? (isClientHydrated()
          ? getCachedAvatarDataUrl(cleanUrl, cacheScope)
          : null) ??
        (cachedEntry?.url === cleanUrl ? cachedEntry.dataUrl : null)
      : null;

  const renderSrc = liveCachedDataUrl || cleanUrl;
  const hasError = Boolean(cleanUrl && erroredUrl === cleanUrl);
  const showImage = Boolean(cleanUrl && !hasError);
  const showNeutralPlaceholder = !showImage && loading;
  const isImageReady = Boolean(
    showImage &&
      (Boolean(liveCachedDataUrl) ||
        loadedUrl === cleanUrl ||
        (isClientHydrated() && isAvatarUrlReady(cleanUrl, cacheScope)))
  );

  const initials = getInitials(name) || fallback;
  const tint = getTintClass(name || fallback);
  const canPreview = previewable && showImage;

  function handlePreviewClick(e: MouseEvent<HTMLDivElement>) {
    if (!canPreview) return;
    e.stopPropagation();
    e.preventDefault();
    setPreviewOpen(true);
  }

  function handleImgLoad() {
    if (!cleanUrl) return;
    markAvatarUrlLoaded(cleanUrl, cacheScope);
    setLoadedUrl(cleanUrl);
    if (!liveCachedDataUrl) {
      void warmAvatarUrl(cleanUrl, cacheScope);
    }
  }

  function handleImgError() {
    if (!cleanUrl) return;
    if (liveCachedDataUrl && fallbackRemoteUrl !== cleanUrl) {
      setFallbackRemoteUrl(cleanUrl);
      return;
    }
    setErroredUrl(cleanUrl);
  }

  const previewSrc =
    previewFallback && liveCachedDataUrl
      ? liveCachedDataUrl
      : cleanUrl || renderSrc;

  return (
    <>
      <div
        title={
          canPreview ? `${title ?? name} — Clicca per ingrandire` : title ?? name
        }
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
          showImage || showNeutralPlaceholder
            ? "bg-white/16"
            : `bg-gradient-to-br ${tint}`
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
              ref={imgRef}
              src={renderSrc}
              alt={name}
              loading="eager"
              decoding={liveCachedDataUrl ? "sync" : "async"}
              onLoad={handleImgLoad}
              onError={handleImgError}
              className={`h-full w-full object-cover ${
                isImageReady ? "opacity-100" : "opacity-0"
              }`}
            />
          ) : showNeutralPlaceholder ? (
            <span aria-hidden="true" className="h-full w-full" />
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
            className="fixed inset-0 z-[140] flex flex-col items-center justify-center gap-4 bg-slate-950/55 p-4 md:p-6"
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
              className="fixed top-3 right-3 md:top-5 md:right-6 flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-white/20 text-white backdrop-blur-xl hover:bg-white/35 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div
              onClick={(e) => e.stopPropagation()}
              className="h-64 w-64 max-h-[78vw] max-w-[78vw] md:h-96 md:w-96 md:max-h-none md:max-w-none overflow-hidden rounded-full border-2 border-white/75 bg-white/10 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.55),inset_0_1px_1px_rgba(255,255,255,0.85)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewSrc}
                alt={name}
                onError={() => {
                  if (!previewFallback && liveCachedDataUrl) {
                    setPreviewFallback(true);
                  }
                }}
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

export const ProfileAvatar = memo(ProfileAvatarInner);
