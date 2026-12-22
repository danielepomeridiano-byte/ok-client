"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Send,
  X,
} from "lucide-react";
import { GlassModal } from "@/components/ui/GlassModal";
import { GlassButton } from "@/components/ui/GlassButton";
import { GlassSelect, type GlassSelectOption } from "@/components/ui/GlassSelect";
import { ShareApprovalToggle } from "@/components/posts/ShareApprovalToggle";
import {
  ASPECT_RATIO_META,
  ASPECT_RATIO_ORDER,
  PLATFORM_META,
  SELECTABLE_PLATFORMS,
  STATUS_META,
  type PostAspectRatio,
  type SelectableSocialPlatform,
  type SocialPost,
} from "@/lib/postTypes";

const PICKER_PLATFORM_OPTIONS: GlassSelectOption<SelectableSocialPlatform>[] =
  SELECTABLE_PLATFORMS.map((key) => ({
    value: key,
    label: PLATFORM_META[key].label,
    description: PLATFORM_META[key].description,
    badge: PLATFORM_META[key].shortLabel,
    badgeClassName: PLATFORM_META[key].badgeClass,
    dotClassName: PLATFORM_META[key].dotClass,
  }));

const PICKER_RATIO_OPTIONS: GlassSelectOption<PostAspectRatio>[] =
  ASPECT_RATIO_ORDER.map((ratio) => ({
    value: ratio,
    label: ASPECT_RATIO_META[ratio].label,
    description: ASPECT_RATIO_META[ratio].description,
  }));

interface ChatPostPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSendPost: (post: SocialPost, approvalEnabled: boolean) => Promise<void> | void;
  activeContactName?: string;
}

export function ChatPostPickerModal({
  open,
  onClose,
  onSendPost,
  activeContactName,
}: ChatPostPickerModalProps) {
  const [view, setView] = useState<"menu" | "list" | "create">("menu");
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [includeApprovalButtons, setIncludeApprovalButtons] = useState(true);

  // Quick create form state
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [platform, setPlatform] =
    useState<SelectableSocialPlatform>("instagram");
  const [aspectRatio, setAspectRatio] = useState<PostAspectRatio>("4:5");
  const [cta, setCta] = useState("");
  const [image, setImage] = useState<{
    id?: string;
    url: string;
    name: string;
    mimeType: string;
    size: number;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setView("menu");
    setSearch("");
    setError(null);
    setIncludeApprovalButtons(true);
    setLoading(true);
    fetch("/api/posts")
      .then((r) => (r.ok ? r.json() : { posts: [] }))
      .then((data: { posts?: SocialPost[] }) => {
        setPosts(Array.isArray(data.posts) ? data.posts : []);
      })
      .catch(() => setPosts([]))
      .finally(() => setLoading(false));
  }, [open]);

  function resetCreateForm() {
    setTitle("");
    setCaption("");
    setTagInput("");
    setTags([]);
    setPlatform("instagram");
    setAspectRatio("4:5");
    setCta("");
    setImage(null);
    setError(null);
  }

  function addTagsFromRaw(raw: string) {
    const parts = raw
      .split(/[\s,;]+/)
      .map((s) => s.trim().replace(/^#+/, ""))
      .filter(Boolean);
    if (parts.length === 0) return;
    setTags((prev) => {
      const seen = new Set(prev.map((t) => t.toLowerCase()));
      const next = [...prev];
      for (const p of parts) {
        if (!seen.has(p.toLowerCase())) {
          seen.add(p.toLowerCase());
          next.push(p);
        }
      }
      return next.slice(0, 30);
    });
    setTagInput("");
  }

  async function handleImagePick(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("files", file);
      const res = await fetch("/api/messaging/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Upload immagine fallito.");
      const data = (await res.json()) as {
        attachments?: Array<{
          id?: string;
          url?: string;
          name: string;
          mimeType: string;
          size: number;
        }>;
      };
      const att = data.attachments?.[0];
      if (att?.url) {
        setImage({
          id: att.id,
          url: att.url,
          name: att.name,
          mimeType: att.mimeType,
          size: att.size,
        });
      }
    } catch {
      setError("Impossibile caricare l'immagine.");
    } finally {
      setUploading(false);
    }
  }

  async function handleCreateAndSend() {
    if (!title.trim() && !caption.trim() && !image) {
      setError("Inserisci almeno un titolo, una didascalia o un'immagine.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          caption,
          tags,
          platform,
          aspectRatio,
          cta: cta.trim() || undefined,
          imageUrl: image?.url,
          imageId: image?.id,
          imageName: image?.name,
          imageMimeType: image?.mimeType,
          imageSize: image?.size,
          status: "inviato",
        }),
      });
      if (!res.ok) throw new Error("Impossibile salvare il post.");
      const data = (await res.json()) as { post: SocialPost };
      await onSendPost(data.post, includeApprovalButtons);
      resetCreateForm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore durante l'invio.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSelectExisting(post: SocialPost) {
    setSendingId(post.id);
    try {
      await onSendPost(post, includeApprovalButtons);
      onClose();
    } finally {
      setSendingId(null);
    }
  }

  const filteredPosts = posts.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.caption.toLowerCase().includes(q) ||
      p.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      title={
        view === "create"
          ? "Nuovo post rapido"
          : view === "list"
            ? "Scegli un post esistente"
            : "Post in chat"
      }
      subtitle={
        activeContactName
          ? `Prepara o seleziona un post da inviare a ${activeContactName}.`
          : "Prepara o seleziona un post social da inviare in chat."
      }
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-3">
        <ShareApprovalToggle
          enabled={includeApprovalButtons}
          onChange={setIncludeApprovalButtons}
          mode="chat"
        />

      {view === "menu" && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              resetCreateForm();
              setView("create");
            }}
            className="flex w-full items-center gap-4 rounded-2xl border border-white/45 bg-white/14 p-4 text-left hover:bg-white/24 transition-all cursor-pointer"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/55 bg-white/20">
              <Plus className="h-6 w-6 text-white" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">
                Crea nuovo post
              </p>
              <p className="text-xs text-white/75 mt-0.5">
                Aggiungi immagine, titolo, didascalia e tag e invialo subito
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setView("list")}
            className="flex w-full items-center gap-4 rounded-2xl border border-white/45 bg-white/14 p-4 text-left hover:bg-white/24 transition-all cursor-pointer"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-sky-200/55 bg-sky-300/20">
              <ImagePlus className="h-6 w-6 text-sky-100" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">
                Seleziona un post esistente
              </p>
              <p className="text-xs text-white/75 mt-0.5">
                {loading
                  ? "Caricamento..."
                  : `${posts.length} ${posts.length === 1 ? "post disponibile" : "post disponibili"} nella sezione Post`}
              </p>
            </div>
          </button>

          <div className="flex items-center justify-end pt-1">
            <Link
              href="/dashboard/posts"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-100 hover:text-white transition-colors"
            >
              Apri sezione Post completa
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {view === "list" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setView("menu")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/40 bg-white/12 hover:bg-white/22 cursor-pointer"
              aria-label="Indietro"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/65" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca tra i tuoi post..."
                className="w-full rounded-xl border border-white/45 bg-white/12 py-2 pl-9 pr-3 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/55"
              />
            </div>
            <GlassButton
              size="sm"
              onClick={() => {
                resetCreateForm();
                setView("create");
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Nuovo
            </GlassButton>
          </div>

          <div className="liquid-glass-scroll max-h-80 space-y-2 overflow-y-auto pr-1">
            {loading ? (
              <p className="py-10 text-center text-xs text-white/75">
                Caricamento post...
              </p>
            ) : filteredPosts.length === 0 ? (
              <div className="rounded-2xl border border-white/25 bg-white/8 p-6 text-center space-y-3">
                <p className="text-xs text-white/75">
                  Nessun post trovato. Creane uno nuovo per inviarlo in chat!
                </p>
                <GlassButton
                  size="sm"
                  onClick={() => {
                    resetCreateForm();
                    setView("create");
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Crea nuovo post
                </GlassButton>
              </div>
            ) : (
              filteredPosts.map((post) => {
                const plat = PLATFORM_META[post.platform] ?? PLATFORM_META.instagram;
                const st = STATUS_META[post.status] ?? STATUS_META.bozza;
                const isSending = sendingId === post.id;
                return (
                  <div
                    key={post.id}
                    className="flex items-center gap-2 md:gap-3 rounded-2xl border border-white/30 bg-white/10 p-2 md:p-2.5 hover:bg-white/16 transition-colors"
                  >
                    {post.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={post.imageUrl}
                        alt={post.title || "Post"}
                        className="h-14 w-14 shrink-0 rounded-xl border border-white/40 object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/30 bg-white/10 text-white/60">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full border px-1.5 py-px text-[9px] font-semibold ${plat.badgeClass}`}
                        >
                          {plat.label}
                        </span>
                        <span
                          className={`rounded-full border px-1.5 py-px text-[9px] font-semibold ${st.badgeClass}`}
                        >
                          {st.label}
                        </span>
                      </div>
                      <p className="truncate text-xs font-semibold text-white">
                        {post.title || "Post senza titolo"}
                      </p>
                      <p className="truncate text-[11px] text-white/75">
                        {post.caption || "Nessuna didascalia"}
                      </p>
                    </div>
                    <GlassButton
                      size="sm"
                      disabled={isSending}
                      onClick={() => void handleSelectExisting(post)}
                    >
                      {isSending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      Invia
                    </GlassButton>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {view === "create" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setView("menu")}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-white/85 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Indietro
            </button>
            <Link
              href="/dashboard/posts?new=1"
              onClick={onClose}
              className="inline-flex items-center gap-1 text-[11px] text-sky-100 hover:text-white"
            >
              Editor completo + Ricerca web
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleImagePick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <GlassSelect
              value={platform}
              onChange={(nextPlatform) => {
                setPlatform(nextPlatform);
                if (nextPlatform === "tiktok") {
                  setAspectRatio("9:16");
                }
              }}
              options={PICKER_PLATFORM_OPTIONS}
              ariaLabel="Piattaforma social"
              sheetTitle="Seleziona piattaforma"
            />
            <GlassSelect
              value={aspectRatio}
              onChange={setAspectRatio}
              options={PICKER_RATIO_OPTIONS}
              ariaLabel="Formato post"
              sheetTitle="Seleziona formato"
            />
          </div>

          {image ? (
            <div className="relative overflow-hidden rounded-2xl border border-white/40 bg-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.name}
                className="max-h-40 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setImage(null)}
                className="absolute top-2 right-2 rounded-full border border-white/50 bg-slate-950/60 p-1 text-white hover:bg-slate-950/80 cursor-pointer"
                aria-label="Rimuovi immagine"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/45 bg-white/8 py-5 text-xs font-medium text-white/85 hover:bg-white/14 transition-colors cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
              {uploading ? "Caricamento immagine..." : "Carica immagine del post"}
            </button>
          )}

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Titolo del post..."
            className="w-full rounded-xl border border-white/45 bg-white/12 px-3 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/55"
          />

          <textarea
            rows={3}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Scrivi la didascalia..."
            className="w-full rounded-xl border border-white/45 bg-white/12 px-3 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/55 resize-none"
          />

          <div className="space-y-1.5">
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addTagsFromRaw(tagInput);
                }
              }}
              onBlur={() => {
                if (tagInput.trim()) addTagsFromRaw(tagInput);
              }}
              placeholder="Aggiungi tag/hashtag (es. marketing social) e premi Invio"
              className="w-full rounded-xl border border-white/45 bg-white/12 px-3 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/55"
            />
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 rounded-full border border-sky-200/40 bg-sky-300/18 px-2 py-0.5 text-[10px] font-medium text-sky-50"
                  >
                    #{t}
                    <button
                      type="button"
                      onClick={() => setTags((prev) => prev.filter((x) => x !== t))}
                      className="cursor-pointer hover:text-white"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <input
            type="text"
            value={cta}
            onChange={(e) => setCta(e.target.value)}
            placeholder="Call to action (es. Link in bio, Prenota ora...)"
            className="w-full rounded-xl border border-white/45 bg-white/12 px-3 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/55"
          />

          {error && (
            <p className="rounded-xl border border-rose-200/50 bg-rose-400/20 px-3 py-2 text-xs text-rose-50">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <GlassButton variant="secondary" size="sm" onClick={onClose}>
              Annulla
            </GlassButton>
            <GlassButton
              size="sm"
              disabled={saving || uploading}
              onClick={() => void handleCreateAndSend()}
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Salva e invia in chat
            </GlassButton>
          </div>
        </div>
      )}
      </div>
    </GlassModal>
  );
}
