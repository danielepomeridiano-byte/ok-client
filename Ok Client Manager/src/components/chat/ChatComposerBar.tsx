"use client";

import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowUp,
  Download,
  FileText,
  Lock,
  Mic,
  Paperclip,
  Pause,
  Play,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";

export interface SharedAttachment {
  id?: string;
  name: string;
  mimeType: string;
  size: number;
  url?: string;
  dataUrl?: string;
}

export interface PendingFile {
  id: string;
  file: File;
  name: string;
  mimeType: string;
  size: number;
  previewUrl?: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const rounded = Math.floor(sec);
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function formatTotalDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "0:00";
  const rounded = Math.max(1, Math.round(sec));
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function parseFallbackDuration(name: string): number {
  const match = /vocale-(\d+)s-/i.exec(name);
  if (!match) return 0;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function buildWaveformHeights(seedKey: string, barCount = 26): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i += 1) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < barCount; i += 1) {
    hash ^= i * 31 + 7;
    hash = Math.imul(hash, 16777619);
    const norm = ((hash >>> 0) % 100) / 100;
    const contour = Math.sin(((i + 0.5) / barCount) * Math.PI);
    const pct = Math.round(28 + (norm * 0.55 + contour * 0.45) * 68);
    bars.push(Math.min(100, Math.max(26, pct)));
  }
  return bars;
}

const MESSAGE_LINK_REGEX =
  /((?:https?:\/\/|www\.|localhost:\d+)[^\s<>"{}|\\^`[\]]+)/gi;

function splitTrailingPunctuation(raw: string): {
  url: string;
  trailing: string;
} {
  let url = raw;
  let trailing = "";
  while (url.length > 0 && /[.,;:!?)]$/.test(url)) {
    const last = url[url.length - 1];
    if (last === ")") {
      const opens = (url.match(/\(/g) ?? []).length;
      const closes = (url.match(/\)/g) ?? []).length;
      if (closes <= opens) break;
    }
    trailing = last + trailing;
    url = url.slice(0, -1);
  }
  return { url, trailing };
}

function toSafeHref(url: string): string | null {
  if (/^https?:\/\//i.test(url)) return url;
  if (/^localhost:\d+/i.test(url)) return `http://${url}`;
  if (/^www\./i.test(url)) return `https://${url}`;
  return null;
}

export const LinkedMessageText = memo(function LinkedMessageText({ text }: { text: string }) {
  const parts = useMemo(() => text.split(MESSAGE_LINK_REGEX), [text]);

  return (
    <p className="leading-relaxed whitespace-pre-wrap break-words">
      {parts.map((part, idx) => {
        if (!part) return null;
        if (idx % 2 === 1) {
          const { url, trailing } = splitTrailingPunctuation(part);
          const href = url ? toSafeHref(url) : null;
          if (href) {
            return (
              <span key={idx}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-white/80 underline-offset-2 font-medium text-white hover:text-sky-100 hover:decoration-white break-all transition-colors"
                >
                  {url}
                </a>
                {trailing}
              </span>
            );
          }
        }
        return <span key={idx}>{part}</span>;
      })}
    </p>
  );
});

interface VoiceAudioPlayerProps {
  src: string;
  seedKey: string;
  fallbackDurationSec?: number;
  compact?: boolean;
  tone?: "neutral" | "sent" | "received";
}

export function VoiceAudioPlayer({
  src,
  seedKey,
  fallbackDurationSec = 0,
  compact = false,
  tone = "neutral",
}: VoiceAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const instanceIdRef = useRef(
    `voice-${Math.random().toString(36).slice(2, 10)}`
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(fallbackDurationSec);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);
  const [audioError, setAudioError] = useState(false);

  const bars = useMemo(
    () => buildWaveformHeights(seedKey, compact ? 20 : 26),
    [seedKey, compact]
  );

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(fallbackDurationSec);
    setAudioError(false);
  }, [src, fallbackDurationSec]);

  useEffect(() => {
    const onOtherVoicePlay = (ev: Event) => {
      const customEv = ev as CustomEvent<string>;
      if (customEv.detail !== instanceIdRef.current) {
        const audio = audioRef.current;
        if (audio && !audio.paused) {
          audio.pause();
        }
      }
    };
    window.addEventListener("okclient:voice-play", onOtherVoicePlay);
    return () => {
      window.removeEventListener("okclient:voice-play", onOtherVoicePlay);
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackRate;
  }, [playbackRate]);

  function handleLoadedMetadata() {
    const audio = audioRef.current;
    if (!audio) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
    } else if (fallbackDurationSec > 0) {
      setDuration(fallbackDurationSec);
    }
  }

  function handleTimeUpdate() {
    const audio = audioRef.current;
    if (!audio) return;
    setCurrentTime(audio.currentTime);
    if (
      Number.isFinite(audio.duration) &&
      audio.duration > 0 &&
      Math.abs(duration - audio.duration) > 0.25
    ) {
      setDuration(audio.duration);
    }
  }

  function handleEnded() {
    const audio = audioRef.current;
    setIsPlaying(false);
    if (audio) {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      } else if (audio.currentTime > 0 && duration <= 0) {
        setDuration(audio.currentTime);
      }
      audio.currentTime = 0;
    }
    setCurrentTime(0);
  }

  async function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    setAudioError(false);

    if (!audio.paused) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    window.dispatchEvent(
      new CustomEvent("okclient:voice-play", {
        detail: instanceIdRef.current,
      })
    );

    try {
      audio.playbackRate = playbackRate;
      await audio.play();
      setIsPlaying(true);
    } catch {
      setAudioError(true);
      setIsPlaying(false);
    }
  }

  function handleSeek(e: ReactMouseEvent<HTMLDivElement>) {
    const audio = audioRef.current;
    const total =
      audio && Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : duration;
    if (!audio || !total || total <= 0) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(
      1,
      Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width))
    );
    const nextTime = ratio * total;
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  }

  function cycleSpeed() {
    setPlaybackRate((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1));
  }

  const effectiveDuration = duration > 0 ? duration : fallbackDurationSec;
  const progressRatio =
    effectiveDuration > 0
      ? Math.min(1, Math.max(0, currentTime / effectiveDuration))
      : isPlaying
        ? 0.25
        : 0;

  const toneStyles =
    tone === "sent"
      ? {
          container:
            "border-sky-100/50 bg-sky-200/[0.09] shadow-[0_4px_14px_-6px_rgba(56,189,248,0.16),inset_0_1px_1px_rgba(255,255,255,0.82)]",
          playBtn:
            "border-sky-100/65 bg-sky-200/[0.20] hover:bg-sky-200/[0.32]",
          barActive:
            "bg-sky-100 shadow-[0_0_6px_rgba(186,230,253,0.65)]",
          barIdle: "bg-white/30",
          speedBtn:
            "border-sky-100/45 bg-sky-200/[0.14] hover:bg-sky-200/[0.26]",
        }
      : tone === "received"
        ? {
            container:
              "border-teal-100/45 bg-teal-200/[0.08] shadow-[0_4px_14px_-6px_rgba(45,212,191,0.14),inset_0_1px_1px_rgba(255,255,255,0.80)]",
            playBtn:
              "border-teal-100/65 bg-teal-200/[0.18] hover:bg-teal-200/[0.30]",
            barActive:
              "bg-teal-100 shadow-[0_0_6px_rgba(153,246,228,0.65)]",
            barIdle: "bg-white/30",
            speedBtn:
              "border-teal-100/45 bg-teal-200/[0.12] hover:bg-teal-200/[0.24]",
          }
        : {
            container:
              "border-white/50 bg-white/[0.10] shadow-[0_4px_14px_-6px_rgba(15,23,42,0.14),inset_0_1px_1px_rgba(255,255,255,0.78)]",
            playBtn:
              "border-white/65 bg-white/[0.18] hover:bg-white/[0.30]",
            barActive:
              "bg-white shadow-[0_0_6px_rgba(255,255,255,0.55)]",
            barIdle: "bg-white/30",
            speedBtn:
              "border-white/45 bg-white/[0.12] hover:bg-white/[0.24]",
          };

  return (
    <div
      className={`flex items-center rounded-2xl border ${
        tone === "neutral" ? "backdrop-blur-md" : ""
      } ${toneStyles.container} ${
        compact
          ? "flex-1 min-w-0 gap-1.5 px-2 py-1.5 md:gap-2.5 md:px-2.5"
          : "w-full min-w-[200px] max-w-[248px] gap-2 px-2.5 py-1.5 md:w-[272px] md:max-w-none md:gap-2.5 md:px-3 md:py-2"
      }`}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="auto"
        onLoadedMetadata={handleLoadedMetadata}
        onDurationChange={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={handleEnded}
        onError={() => {
          setAudioError(true);
          setIsPlaying(false);
        }}
        className="hidden"
      />

      <button
        type="button"
        onClick={() => void togglePlay()}
        aria-label={isPlaying ? "Metti in pausa vocale" : "Riproduci vocale"}
        className={`flex shrink-0 items-center justify-center rounded-full border text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all hover:scale-105 active:scale-95 cursor-pointer ${toneStyles.playBtn} ${
          compact ? "h-8 w-8" : "h-9 w-9"
        }`}
      >
        {isPlaying ? (
          <Pause className="h-4 w-4 fill-white" />
        ) : (
          <Play className="h-4 w-4 fill-white ml-0.5" />
        )}
      </button>

      <div className="min-w-0 flex-1 space-y-1">
        <div
          onClick={handleSeek}
          role="slider"
          aria-label="Avanzamento vocale"
          aria-valuemin={0}
          aria-valuemax={Math.round(effectiveDuration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          className={`flex items-center gap-[3px] cursor-pointer select-none ${
            compact ? "h-6" : "h-7"
          }`}
        >
          {bars.map((heightPct, idx) => {
            const barRatio = (idx + 0.5) / bars.length;
            const active = barRatio <= progressRatio;
            return (
              <span
                key={idx}
                style={{ height: `${heightPct}%` }}
                className={`flex-1 rounded-full transition-all duration-150 ${
                  active ? toneStyles.barActive : toneStyles.barIdle
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] text-white/85">
          <span className="font-medium tabular-nums">
            {audioError
              ? "Audio non disponibile"
              : isPlaying || currentTime > 0
                ? `${formatDuration(currentTime)} / ${formatTotalDuration(
                    effectiveDuration
                  )}`
                : formatTotalDuration(effectiveDuration)}
          </span>

          {!compact && (
            <button
              type="button"
              onClick={cycleSpeed}
              title="Velocità di riproduzione"
              className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold text-white transition-colors cursor-pointer ${toneStyles.speedBtn}`}
            >
              {playbackRate}x
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface MessageMediaListProps {
  messageId: string;
  attachments: SharedAttachment[];
  onImageClick: (img: { url: string; name: string }) => void;
  isMe?: boolean;
}

export const MessageMediaList = memo(function MessageMediaList({
  messageId,
  attachments,
  onImageClick,
  isMe,
}: MessageMediaListProps) {
  if (attachments.length === 0) return null;

  const voiceTone: "neutral" | "sent" | "received" =
    isMe === true ? "sent" : isMe === false ? "received" : "neutral";

  const images = attachments.filter((a) => a.mimeType.startsWith("image/"));
  const audios = attachments.filter((a) => a.mimeType.startsWith("audio/"));
  const docs = attachments.filter(
    (a) => !a.mimeType.startsWith("image/") && !a.mimeType.startsWith("audio/")
  );

  return (
    <div className="space-y-2">
      {images.length > 0 && (
        <div
          className={images.length > 1 ? "grid grid-cols-2 gap-1.5" : "block"}
        >
          {images.map((att, idx) => {
            const src = att.url || att.dataUrl || "";
            if (!src) return null;
            return (
              <button
                key={att.id || `${messageId}-img-${idx}`}
                type="button"
                onClick={() => onImageClick({ url: src, name: att.name })}
                className="block w-full overflow-hidden rounded-xl border border-white/40 cursor-zoom-in hover:opacity-95 transition-opacity"
                title="Clicca per ingrandire"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={att.name}
                  loading="lazy"
                  decoding="async"
                  className={
                    images.length > 1
                      ? "h-32 w-full object-cover"
                      : "max-h-64 w-auto object-cover"
                  }
                />
              </button>
            );
          })}
        </div>
      )}

      {audios.map((att, idx) => {
        const src = att.url || att.dataUrl || "";
        if (!src) return null;
        return (
          <VoiceAudioPlayer
            key={att.id || `${messageId}-aud-${idx}`}
            src={src}
            seedKey={att.id || `${messageId}-${att.name}-${idx}`}
            fallbackDurationSec={parseFallbackDuration(att.name)}
            tone={voiceTone}
          />
        );
      })}

      {docs.map((att, idx) => {
        const src = att.url || att.dataUrl || "";
        if (!src) return null;
        return (
          <a
            key={att.id || `${messageId}-doc-${idx}`}
            href={src}
            download={att.name}
            className="flex items-center gap-2.5 rounded-xl border border-white/45 bg-white/14 px-3 py-2 hover:bg-white/24 transition-colors"
          >
            <FileText className="h-5 w-5 shrink-0 text-white" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {att.name}
              </p>
              <p className="text-[10px] text-white/75">
                {formatFileSize(att.size)}
              </p>
            </div>
            <Download className="h-4 w-4 shrink-0 text-white/85" />
          </a>
        );
      })}
    </div>
  );
});

interface ChatComposerBarProps {
  draft?: string;
  onDraftChange?: (value: string) => void;
  onTypingChange?: (typing: boolean) => void;
  onVoiceRecordingChange?: (recording: boolean) => void;
  pendingFiles: PendingFile[];
  onAddFiles: (files: FileList) => void;
  onRemoveFile: (id: string) => void;
  onSend: (text?: string) => Promise<boolean | void> | boolean | void;
  onSendVoiceFile: (voiceFile: File) => Promise<void> | void;
  onOpenPostPicker?: () => void;
  sending: boolean;
  sendError: string | null;
  disabled?: boolean;
  textInputRef: React.RefObject<HTMLInputElement | null>;
}

export function LiveActivityInline({
  kind,
  showLabel = true,
}: {
  kind: "typing" | "recording";
  showLabel?: boolean;
}) {
  if (kind === "recording") {
    return (
      <span className="inline-flex items-center gap-1.5 text-teal-100">
        <Mic className="h-3.5 w-3.5 shrink-0 text-rose-200 chat-mic-blink" />
        {showLabel && (
          <span className="truncate font-medium">
            sta registrando un vocale...
          </span>
        )}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-teal-100">
      <span className="inline-flex items-center gap-0.5 py-0.5" aria-hidden="true">
        <span
          className="h-1.5 w-1.5 rounded-full bg-teal-100 chat-typing-dot"
          style={{ animationDelay: "0ms" }}
        />
        <span
          className="h-1.5 w-1.5 rounded-full bg-teal-100 chat-typing-dot"
          style={{ animationDelay: "160ms" }}
        />
        <span
          className="h-1.5 w-1.5 rounded-full bg-teal-100 chat-typing-dot"
          style={{ animationDelay: "320ms" }}
        />
      </span>
      {showLabel && (
        <span className="truncate font-medium">sta scrivendo...</span>
      )}
    </span>
  );
}

export function LiveActivityBubble({
  senderName,
  kind,
}: {
  senderName: string;
  kind: "typing" | "recording";
}) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex flex-1 min-w-0 justify-start">
        <div
          aria-live="polite"
          className="max-w-[88%] md:max-w-[65%] rounded-2xl rounded-bl-sm border border-teal-100/45 bg-teal-200/[0.08] px-3.5 py-2.5 text-white shadow-[0_4px_14px_-6px_rgba(45,212,191,0.14),inset_0_1px_1px_rgba(255,255,255,0.80)] space-y-1.5"
        >
          <p className="text-[11px] font-semibold leading-tight text-teal-100/90">
            {senderName}
          </p>

          {kind === "recording" ? (
            <div className="flex items-center gap-2 py-0.5">
              <Mic className="h-5 w-5 text-rose-200 chat-mic-blink" />
              <span className="text-xs text-white/80">Sta registrando un vocale...</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 py-1.5 px-0.5" aria-label="Sta scrivendo">
              <span
                className="h-2 w-2 rounded-full bg-white/95 chat-typing-dot"
                style={{ animationDelay: "0ms" }}
              />
              <span
                className="h-2 w-2 rounded-full bg-white/95 chat-typing-dot"
                style={{ animationDelay: "160ms" }}
              />
              <span
                className="h-2 w-2 rounded-full bg-white/95 chat-typing-dot"
                style={{ animationDelay: "320ms" }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const DEFAULT_LIVE_BARS = [24, 38, 52, 34, 62, 44, 70, 48, 58, 36, 46, 28];

export const ChatComposerBar = memo(function ChatComposerBar({
  draft,
  onDraftChange,
  onTypingChange,
  onVoiceRecordingChange,
  pendingFiles,
  onAddFiles,
  onRemoveFile,
  onSend,
  onSendVoiceFile,
  onOpenPostPicker,
  sending,
  sendError,
  disabled = false,
  textInputRef,
}: ChatComposerBarProps) {
  const isControlled = draft !== undefined;
  const [internalDraft, setInternalDraft] = useState("");
  const effectiveDraft = isControlled ? draft : internalDraft;
  const prevTypingRef = useRef(false);

  const updateDraftValue = (next: string) => {
    if (isControlled) {
      onDraftChange?.(next);
    } else {
      setInternalDraft(next);
    }
    const nextTyping = next.trim().length > 0;
    if (nextTyping !== prevTypingRef.current) {
      prevTypingRef.current = nextTyping;
      onTypingChange?.(nextTyping);
    }
  };

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const attachMenuRef = useRef<HTMLDivElement | null>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [voiceHint, setVoiceHint] = useState<string | null>(null);
  const [slideProgress, setSlideProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [liveBars, setLiveBars] = useState<number[]>(DEFAULT_LIVE_BARS);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const startTimeRef = useRef<number>(0);
  const lockedRef = useRef(false);
  const pausedRef = useRef(false);
  const cancelledRef = useRef(false);
  const activeRecordingRef = useRef(false);
  const elapsedSecRef = useRef(0);
  const previewUrlRef = useRef<string | null>(null);

  const hasContent = effectiveDraft.trim().length > 0 || pendingFiles.length > 0;

  useEffect(() => {
    onVoiceRecordingChange?.(isRecording);
  }, [isRecording, onVoiceRecordingChange]);

  function revokePreviewUrl() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
  }

  function rebuildPreviewBlobUrl() {
    const rec = mediaRecorderRef.current;
    const mimeType = rec?.mimeType || "audio/webm";
    if (chunksRef.current.length === 0) return;
    const blob = new Blob(chunksRef.current, { type: mimeType });
    if (blob.size < 100) return;
    const nextUrl = URL.createObjectURL(blob);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
  }

  function stopLiveMeter() {
    if (analyserRafRef.current !== null) {
      cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    setLiveBars(DEFAULT_LIVE_BARS);
  }

  function startLiveMeter(stream: MediaStream) {
    stopLiveMeter();
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 32;
      source.connect(analyser);
      audioContextRef.current = ctx;

      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastTick = 0;

      const loop = (now: number) => {
        if (!activeRecordingRef.current) return;
        if (now - lastTick > 75) {
          lastTick = now;
          if (!pausedRef.current) {
            analyser.getByteFrequencyData(data);
            const next: number[] = [];
            for (let i = 0; i < 12; i += 1) {
              const v = data[i % data.length] ?? 0;
              next.push(Math.max(20, Math.min(100, Math.round((v / 255) * 100))));
            }
            setLiveBars(next);
          }
        }
        analyserRafRef.current = requestAnimationFrame(loop);
      };

      analyserRafRef.current = requestAnimationFrame(loop);
    } catch {
      // Fallback bars remain static
    }
  }

  useEffect(() => {
    if (!attachMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        attachMenuRef.current &&
        !attachMenuRef.current.contains(e.target as Node)
      ) {
        setAttachMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [attachMenuOpen]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (analyserRafRef.current !== null) {
        cancelAnimationFrame(analyserRafRef.current);
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  function startElapsedTimer() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (!pausedRef.current) {
        elapsedSecRef.current += 1;
        setElapsedSec(elapsedSecRef.current);
      }
    }, 1000);
  }

  function cleanupRecorderUI() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopLiveMeter();
    revokePreviewUrl();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    activeRecordingRef.current = false;
    lockedRef.current = false;
    pausedRef.current = false;
    elapsedSecRef.current = 0;
    setIsRecording(false);
    setIsLocked(false);
    setIsPaused(false);
    setElapsedSec(0);
    setSlideProgress(0);
  }

  async function startRecording(clientX: number, clientY: number) {
    if (activeRecordingRef.current || disabled || sending) return;
    setVoiceHint(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setVoiceHint("Microfono non supportato su questo browser.");
      return;
    }

    startPosRef.current = { x: clientX, y: clientY };
    startTimeRef.current = Date.now();
    lockedRef.current = false;
    pausedRef.current = false;
    cancelledRef.current = false;
    activeRecordingRef.current = true;
    elapsedSecRef.current = 0;
    chunksRef.current = [];
    revokePreviewUrl();

    setIsRecording(true);
    setIsLocked(false);
    setIsPaused(false);
    setElapsedSec(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!activeRecordingRef.current || cancelledRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        cleanupRecorderUI();
        return;
      }

      mediaStreamRef.current = stream;
      startLiveMeter(stream);

      const preferredType = MediaRecorder.isTypeSupported(
        "audio/webm;codecs=opus"
      )
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : MediaRecorder.isTypeSupported("audio/mp4")
            ? "audio/mp4"
            : "";

      const recorder = preferredType
        ? new MediaRecorder(stream, { mimeType: preferredType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
          if (pausedRef.current) {
            rebuildPreviewBlobUrl();
          }
        }
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelledRef.current;
        const mimeType = recorder.mimeType || "audio/webm";
        const recordedChunks = [...chunksRef.current];
        const recordedSec = Math.max(
          1,
          elapsedSecRef.current ||
            Math.round((Date.now() - startTimeRef.current) / 1000)
        );
        cleanupRecorderUI();

        if (wasCancelled || recordedChunks.length === 0) return;

        const blob = new Blob(recordedChunks, { type: mimeType });
        if (blob.size < 200) return;

        const ext = mimeType.includes("mp4") ? "m4a" : "webm";
        const voiceFile = new File(
          [blob],
          `vocale-${recordedSec}s-${Date.now()}.${ext}`,
          { type: mimeType }
        );
        await onSendVoiceFile(voiceFile);
      };

      recorder.start(200);
      startElapsedTimer();
    } catch (err) {
      cleanupRecorderUI();
      const errName = err instanceof DOMException ? err.name : "";
      setVoiceHint(
        errName === "NotFoundError"
          ? "Nessun microfono rilevato sul dispositivo."
          : "Consenti il microfono per registrare vocali."
      );
    }
  }

  function pauseRecording() {
    const rec = mediaRecorderRef.current;
    if (!rec || pausedRef.current) return;

    pausedRef.current = true;
    lockedRef.current = true;
    setIsLocked(true);
    setIsPaused(true);

    if (rec.state === "recording") {
      try {
        rec.requestData();
      } catch {
        // ignore
      }
      if (typeof rec.pause === "function") {
        try {
          rec.pause();
        } catch {
          // ignore
        }
      }
    }

    setTimeout(() => {
      if (pausedRef.current) {
        rebuildPreviewBlobUrl();
      }
    }, 120);
  }

  function resumeRecording() {
    const rec = mediaRecorderRef.current;
    if (!rec || !pausedRef.current) return;

    pausedRef.current = false;
    setIsPaused(false);
    revokePreviewUrl();

    if (rec.state === "paused" && typeof rec.resume === "function") {
      try {
        rec.resume();
      } catch {
        // ignore
      }
    }
  }

  function lockRecording() {
    lockedRef.current = true;
    setIsLocked(true);
    setSlideProgress(0);
  }

  function stopAndSendRecording() {
    cancelledRef.current = false;
    pausedRef.current = false;
    revokePreviewUrl();
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    } else {
      cleanupRecorderUI();
    }
  }

  function cancelRecording(hint?: string) {
    cancelledRef.current = true;
    pausedRef.current = false;
    revokePreviewUrl();
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    } else {
      cleanupRecorderUI();
    }
    if (hint) {
      setVoiceHint(hint);
      setTimeout(() => {
        setVoiceHint((prev) => (prev === hint ? null : prev));
      }, 2500);
    }
  }

  function handleMicPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    if (hasContent || disabled || sending) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    void startRecording(e.clientX, e.clientY);
  }

  function handleMicPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    if (!activeRecordingRef.current || lockedRef.current || !startPosRef.current) {
      return;
    }
    const dy = startPosRef.current.y - e.clientY;
    const dx = startPosRef.current.x - e.clientX;

    if (dy > 0) {
      setSlideProgress(Math.min(1, dy / 32));
    } else {
      setSlideProgress(0);
    }

    if (dy > 32) {
      lockRecording();
      return;
    }

    if (dx > 75) {
      cancelRecording("Registrazione annullata");
    }
  }

  function handleMicPointerUp() {
    if (!activeRecordingRef.current) return;
    if (lockedRef.current) return;

    const heldMs = Date.now() - startTimeRef.current;
    if (heldMs < 380 || !mediaRecorderRef.current) {
      // Quick click locks recording so user can pause, listen, or send
      lockRecording();
      return;
    }
    stopAndSendRecording();
  }

  function handleMicPointerCancel() {
    if (!activeRecordingRef.current || lockedRef.current) return;
    if (!mediaRecorderRef.current) {
      cancelRecording();
      return;
    }
    cancelRecording();
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      onAddFiles(e.target.files);
    }
    e.target.value = "";
    setTimeout(() => textInputRef.current?.focus({ preventScroll: true }), 0);
  }

  async function triggerSend() {
    if (!hasContent || sending) return;
    const textToSend = effectiveDraft;
    if (!isControlled) {
      setInternalDraft("");
      if (prevTypingRef.current) {
        prevTypingRef.current = false;
        onTypingChange?.(false);
      }
    }
    const res = await onSend(textToSend);
    if (res === false && !isControlled) {
      setInternalDraft(textToSend);
      const restoredTyping = textToSend.trim().length > 0;
      if (restoredTyping !== prevTypingRef.current) {
        prevTypingRef.current = restoredTyping;
        onTypingChange?.(restoredTyping);
      }
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void triggerSend();
  }

  return (
    <div className="relative shrink-0">
      {/* Pending Attachments / Error / Voice Hint */}
      {(pendingFiles.length > 0 || sendError || voiceHint) && (
        <div className="border-t border-white/20 bg-transparent px-2.5 py-2 md:px-4 md:py-2.5 space-y-2">
          {sendError && <p className="text-xs text-rose-200">{sendError}</p>}
          {voiceHint && <p className="text-xs text-white/85">{voiceHint}</p>}
          {pendingFiles.length > 0 && (
            <div className="liquid-glass-scroll flex items-center gap-2 overflow-x-auto pb-1">
              {pendingFiles.map((item) => (
                <div
                  key={item.id}
                  className="flex shrink-0 items-center gap-2 rounded-xl border border-white/45 bg-white/16 px-2.5 py-1.5"
                >
                  {item.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.previewUrl}
                      alt={item.name}
                      className="h-9 w-9 rounded-lg border border-white/50 object-cover"
                    />
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/50 bg-white/16">
                      <FileText className="h-4 w-4 text-white" />
                    </div>
                  )}
                  <div className="max-w-36 min-w-0">
                    <p className="truncate text-xs font-medium text-white">
                      {item.name}
                    </p>
                    <p className="text-[10px] text-white/75">
                      {formatFileSize(item.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveFile(item.id)}
                    className="rounded-full p-1 text-white/80 hover:bg-white/20 hover:text-white cursor-pointer"
                    aria-label={`Rimuovi ${item.name}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Slide-up Lock Indicator while holding mic */}
      {isRecording && !isLocked && (
        <div
          style={{ transform: `translateY(-${Math.round(slideProgress * 10)}px)` }}
          className="pointer-events-none absolute -top-20 right-2.5 md:right-4 z-30 flex flex-col items-center gap-1 rounded-full border border-white/60 bg-white/20 px-2.5 py-2 text-white backdrop-blur-xl backdrop-brightness-[0.86] shadow-lg transition-transform"
        >
          <Lock className="h-4 w-4" />
          <ArrowUp className="h-3.5 w-3.5 animate-bounce" />
        </div>
      )}

      {/* Composer Bar */}
      {isRecording && isLocked ? (
        <div className="flex items-center gap-1.5 md:gap-2.5 border-t border-white/20 bg-transparent px-2.5 py-2 md:px-4 md:py-3">
          {/* Delete / Discard */}
          <button
            type="button"
            onClick={() => cancelRecording()}
            aria-label="Elimina vocale"
            title="Elimina registrazione"
            className="flex h-9 w-9 md:h-11 md:w-11 shrink-0 items-center justify-center rounded-full border border-rose-200/55 bg-rose-400/20 text-white transition-all hover:scale-105 hover:bg-rose-400/35 active:scale-95 cursor-pointer"
          >
            <Trash2 className="h-4.5 w-4.5" />
          </button>

          {isPaused ? (
            <>
              {/* Paused State: Listen preview BEFORE sending or resuming */}
              {previewUrl ? (
                <VoiceAudioPlayer
                  src={previewUrl}
                  seedKey={`preview-${elapsedSec}`}
                  fallbackDurationSec={elapsedSec}
                  compact
                />
              ) : (
                <div className="flex flex-1 min-w-0 items-center justify-center gap-2 rounded-2xl border border-white/45 bg-white/12 px-3 py-2 md:px-4 md:py-2.5 text-xs text-white/85">
                  <span className="truncate">In pausa • {formatDuration(elapsedSec)}</span>
                </div>
              )}

              {/* Resume Recording */}
              <button
                type="button"
                onClick={resumeRecording}
                aria-label="Riprendi registrazione"
                title="Riprendi registrazione"
                className="flex h-9 w-9 md:h-11 md:w-11 shrink-0 items-center justify-center rounded-full border border-rose-200/65 bg-rose-500/28 text-white shadow-[0_8px_22px_-6px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all hover:scale-105 hover:bg-rose-500/42 active:scale-95 cursor-pointer"
              >
                <Mic className="h-4.5 w-4.5" />
              </button>
            </>
          ) : (
            /* Actively Recording Locked State: Live Waveform + Pause */
            <div className="flex flex-1 items-center justify-between gap-2 md:gap-3 rounded-full border border-white/50 bg-white/12 px-2.5 py-1.5 md:px-3.5 md:py-2 text-sm text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.75)] min-w-0">
              <div className="flex items-center gap-2 shrink-0">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse" />
                <span className="font-semibold tabular-nums">
                  {formatDuration(elapsedSec)}
                </span>
              </div>

              <div className="hidden sm:flex flex-1 items-center justify-center gap-1 h-5 max-w-44">
                {liveBars.map((h, i) => (
                  <span
                    key={i}
                    style={{ height: `${h}%` }}
                    className="w-1 rounded-full bg-white/80 transition-all duration-100"
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={pauseRecording}
                aria-label="Metti in pausa registrazione"
                title="Metti in pausa e riascolta"
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-white/55 bg-white/16 px-2.5 md:px-3 text-xs font-semibold text-white hover:bg-white/28 transition-colors cursor-pointer"
              >
                <Pause className="h-3.5 w-3.5 fill-white" />
                <span>Pausa</span>
              </button>
            </div>
          )}

          {/* Send Voice */}
          <button
            type="button"
            onClick={stopAndSendRecording}
            disabled={sending}
            aria-label="Invia vocale"
            title="Invia vocale"
            className="flex h-9 w-9 md:h-11 md:w-11 shrink-0 items-center justify-center rounded-full border border-white/55 bg-white/14 text-white shadow-[0_8px_22px_-6px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all hover:scale-105 hover:bg-white/26 active:scale-95 cursor-pointer"
          >
            <Send className="h-4.5 w-4.5" />
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleFormSubmit}
          className="flex items-center gap-1.5 md:gap-2.5 border-t border-white/20 bg-transparent px-2.5 py-2 md:px-4 md:py-3"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileInputChange}
            className="hidden"
          />

          {isRecording ? (
            <div className="flex flex-1 min-w-0 items-center justify-between gap-2 md:gap-3 rounded-full border border-white/50 bg-white/12 px-3 py-2 md:px-4 md:py-2.5 text-sm text-white">
              <div className="flex items-center gap-2 shrink-0">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse" />
                <span className="font-semibold tabular-nums">
                  {formatDuration(elapsedSec)}
                </span>
              </div>
              <span className="text-xs text-white/75 truncate">
                ← Scorri per annullare • ↑ Blocca / Tocca per pausa
              </span>
            </div>
          ) : (
            <>
              <div ref={attachMenuRef} className="relative shrink-0">
                {attachMenuOpen && onOpenPostPicker && (
                  <div className="absolute bottom-13 md:bottom-14 left-0 z-40 w-48 md:w-52 rounded-2xl border border-white/60 bg-slate-900/65 p-1.5 text-white backdrop-blur-2xl backdrop-saturate-150 shadow-[0_18px_42px_-12px_rgba(15,23,42,0.45),inset_0_1px_1px_rgba(255,255,255,0.65)] space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAttachMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-white hover:bg-white/18 transition-colors cursor-pointer"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/40 bg-white/12">
                        <Paperclip className="h-3.5 w-3.5" />
                      </span>
                      <span>Foto o documenti</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachMenuOpen(false);
                        onOpenPostPicker();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-white hover:bg-sky-300/24 transition-colors cursor-pointer"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-200/55 bg-sky-300/22">
                        <Plus className="h-4 w-4 text-sky-50" />
                      </span>
                      <span>Post social</span>
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenPostPicker) {
                      setAttachMenuOpen((prev) => !prev);
                    } else {
                      fileInputRef.current?.click();
                    }
                  }}
                  aria-label="Allega foto, documenti o post"
                  aria-expanded={onOpenPostPicker ? attachMenuOpen : undefined}
                  title="Allega foto, file o condividi un post"
                  className={`flex h-10 w-10 md:h-11 md:w-11 items-center justify-center rounded-full border text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.75)] transition-all hover:scale-105 cursor-pointer ${
                    attachMenuOpen
                      ? "border-white/75 bg-white/26"
                      : "border-white/50 bg-white/12 hover:bg-white/22"
                  }`}
                >
                  <Paperclip className="h-4.5 w-4.5" />
                </button>
              </div>

              <input
                ref={textInputRef}
                type="text"
                value={effectiveDraft}
                onChange={(e) => updateDraftValue(e.target.value)}
                placeholder="Scrivi un messaggio..."
                className="flex-1 min-w-0 rounded-full border border-white/50 bg-white/12 px-3.5 py-2 md:px-4 md:py-2.5 text-sm text-white placeholder:text-white/70 shadow-[inset_0_1px_1px_rgba(255,255,255,0.75)] focus:outline-none focus:ring-2 focus:ring-white/60 focus:bg-white/18 transition-all"
              />
            </>
          )}

          {hasContent ? (
            <button
              type="button"
              onClick={() => void triggerSend()}
              disabled={sending}
              aria-label="Invia messaggio"
              className="flex h-10 w-10 md:h-11 md:w-11 shrink-0 items-center justify-center rounded-full border border-white/55 bg-white/14 text-white shadow-[0_8px_22px_-6px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all hover:scale-105 hover:bg-white/26 active:scale-95 disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-4.5 w-4.5" />
            </button>
          ) : (
            <button
              type="button"
              onPointerDown={handleMicPointerDown}
              onPointerMove={handleMicPointerMove}
              onPointerUp={handleMicPointerUp}
              onPointerCancel={handleMicPointerCancel}
              disabled={disabled || sending}
              aria-label="Registra messaggio vocale"
              title="Tieni premuto per inviare • Tocca o scorri su per bloccare e mettere in pausa"
              className={`flex h-10 w-10 md:h-11 md:w-11 shrink-0 touch-none select-none items-center justify-center rounded-full border shadow-[0_8px_22px_-6px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all cursor-pointer ${
                isRecording
                  ? "scale-115 border-rose-200/80 bg-rose-500/40 text-white"
                  : "border-white/55 bg-white/14 text-white hover:scale-105 hover:bg-white/26"
              }`}
            >
              <Mic className="h-4.5 w-4.5" />
            </button>
          )}
        </form>
      )}
    </div>
  );
});
