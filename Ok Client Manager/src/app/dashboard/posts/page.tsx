"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import dynamic from "next/dynamic";
import {
  CalendarClock,
  Check,
  Copy,
  Eye,
  Globe,
  Hash,
  ImagePlus,
  LayoutGrid,
  Link2,
  Loader2,
  MapPin,
  PenSquare,
  Plus,
  Save,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { GlassModal } from "@/components/ui/GlassModal";
import { GlassSelect, type GlassSelectOption } from "@/components/ui/GlassSelect";
import { PostPreviewCard } from "@/components/posts/PostPreviewCard";
import { SharePostModal } from "@/components/posts/SharePostModal";
import {
  fetchSocialPostsCached,
  getCachedSocialPosts,
  setCachedSocialPosts,
} from "@/lib/sectionCache";

const MiniWebBrowser = dynamic(
  () =>
    import("@/components/posts/MiniWebBrowser").then((m) => m.MiniWebBrowser),
  { ssr: false }
);
import {
  ASPECT_RATIO_META,
  ASPECT_RATIO_ORDER,
  PLATFORM_META,
  REVIEW_STATUS_META,
  SELECTABLE_PLATFORMS,
  STATUS_META,
  STATUS_ORDER,
  toPostPreviewClient,
  type PostAspectRatio,
  type PostReviewStatus,
  type PostStatus,
  type SelectableSocialPlatform,
  type SocialPlatform,
  type SocialPost,
} from "@/lib/postTypes";

function AspectRatioThumb({ ratio }: { ratio: PostAspectRatio }) {
  const dims: Record<PostAspectRatio, string> = {
    "4:5": "h-4 w-3",
    "1:1": "h-3.5 w-3.5",
    "9:16": "h-4.5 w-2.5",
    "16:9": "h-2.5 w-4.5",
  };
  return (
    <span className="flex h-5 w-5 items-center justify-center">
      <span
        className={`rounded-[3px] border border-white/75 bg-white/15 ${dims[ratio]}`}
      />
    </span>
  );
}

interface DraftState {
  id: string | null;
  title: string;
  caption: string;
  tags: string[];
  platform: SocialPlatform;
  aspectRatio: PostAspectRatio;
  imageUrl?: string;
  imageId?: string;
  imageName?: string;
  imageMimeType?: string;
  imageSize?: number;
  altText: string;
  cta: string;
  link: string;
  location: string;
  scheduledAt: string;
  notes: string;
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  reviewStatus?: PostReviewStatus;
  reviewFeedback?: string;
  status: PostStatus;
  sharedWith: SocialPost["sharedWith"];
}

const EMPTY_DRAFT: DraftState = {
  id: null,
  title: "",
  caption: "",
  tags: [],
  platform: "instagram",
  aspectRatio: "4:5",
  altText: "",
  cta: "",
  link: "",
  location: "",
  scheduledAt: "",
  notes: "",
  status: "bozza",
  sharedWith: [],
};

const CTA_PRESETS = [
  "Link in bio",
  "Scopri di più",
  "Prenota ora",
  "Scrivici in DM",
  "Acquista ora",
];

function postToDraft(post: SocialPost): DraftState {
  return {
    id: post.id,
    title: post.title,
    caption: post.caption,
    tags: [...post.tags],
    platform: post.platform,
    aspectRatio: post.aspectRatio,
    imageUrl: post.imageUrl,
    imageId: post.imageId,
    imageName: post.imageName,
    imageMimeType: post.imageMimeType,
    imageSize: post.imageSize,
    altText: post.altText ?? "",
    cta: post.cta ?? "",
    link: post.link ?? "",
    location: post.location ?? "",
    scheduledAt: post.scheduledAt ?? "",
    notes: post.notes ?? "",
    clientId: post.clientId,
    clientName: post.clientName,
    clientPhone: post.clientPhone,
    reviewStatus: post.reviewStatus,
    reviewFeedback: post.reviewFeedback,
    status: post.status,
    sharedWith: post.sharedWith ?? [],
  };
}

export default function PostsPage() {
  const [posts, setPosts] = useState<SocialPost[]>(
    () => getCachedSocialPosts() ?? []
  );
  const [loading, setLoading] = useState(() => getCachedSocialPosts() === null);
  const [view, setView] = useState<"library" | "editor">("library");
  const [mobilePanel, setMobilePanel] = useState<"editor" | "web">("editor");

  const [draft, setDraft] = useState<DraftState>(EMPTY_DRAFT);
  const [tagInput, setTagInput] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"tutti" | PostStatus>("tutti");
  const [platformFilter, setPlatformFilter] = useState<"tutti" | SocialPlatform>(
    "tutti"
  );

  const [previewPost, setPreviewPost] = useState<SocialPost | null>(null);
  const [sharePost, setSharePost] = useState<SocialPost | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SocialPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [toast, setToast] = useState<{
    text: string;
    tone: "ok" | "error";
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((text: string, tone: "ok" | "error" = "ok") => {
    setToast({ text, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const loadPosts = useCallback(async () => {
    try {
      const list = await fetchSocialPostsCached(true);
      if (Array.isArray(list)) {
        setPosts(list);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("new") === "1") {
        setDraft(EMPTY_DRAFT);
        setTagInput("");
        setDirty(false);
        setView("editor");
      }
    }
  }, [loadPosts]);

  function updateDraft<K extends keyof DraftState>(
    key: K,
    value: DraftState[K]
  ) {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  }

  function handleStartNewPost() {
    setDraft(EMPTY_DRAFT);
    setTagInput("");
    setDirty(false);
    setMobilePanel("editor");
    setView("editor");
  }

  function handleOpenPost(post: SocialPost) {
    setDraft(postToDraft(post));
    setTagInput("");
    setDirty(false);
    setMobilePanel("editor");
    setView("editor");
  }

  function addTagsFromRaw(raw: string) {
    const parts = raw
      .split(/[\s,;]+/)
      .map((s) => s.trim().replace(/^#+/, ""))
      .filter(Boolean);
    if (parts.length === 0) return;
    setDraft((prev) => {
      const seen = new Set(prev.tags.map((t) => t.toLowerCase()));
      const next = [...prev.tags];
      for (const p of parts) {
        if (!seen.has(p.toLowerCase())) {
          seen.add(p.toLowerCase());
          next.push(p);
        }
      }
      return { ...prev, tags: next.slice(0, 30) };
    });
    setTagInput("");
    setDirty(true);
  }

  function removeTag(tag: string) {
    setDraft((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tag),
    }));
    setDirty(true);
  }

  async function uploadImageFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Seleziona un file immagine valido.", "error");
      return;
    }
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("files", file);
      const res = await fetch("/api/messaging/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Upload fallito");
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
        setDraft((prev) => ({
          ...prev,
          imageUrl: att.url,
          imageId: att.id,
          imageName: att.name,
          imageMimeType: att.mimeType,
          imageSize: att.size,
        }));
        setDirty(true);
        showToast("Immagine caricata");
      }
    } catch {
      showToast("Errore durante il caricamento dell'immagine.", "error");
    } finally {
      setUploadingImage(false);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadImageFile(file);
  }

  async function saveDraft(silent = false): Promise<SocialPost | null> {
    if (
      !draft.title.trim() &&
      !draft.caption.trim() &&
      !draft.imageUrl &&
      draft.tags.length === 0
    ) {
      if (!silent) {
        showToast("Inserisci almeno un contenuto prima di salvare.", "error");
      }
      return null;
    }

    setSaving(true);
    try {
      const payload = {
        title: draft.title,
        caption: draft.caption,
        tags: draft.tags,
        platform: draft.platform,
        aspectRatio: draft.aspectRatio,
        imageUrl: draft.imageUrl ?? null,
        imageId: draft.imageId ?? null,
        imageName: draft.imageName ?? null,
        imageMimeType: draft.imageMimeType ?? null,
        imageSize: draft.imageSize ?? null,
        altText: draft.altText || null,
        cta: draft.cta || null,
        link: draft.link || null,
        location: draft.location || null,
        scheduledAt: draft.scheduledAt || null,
        notes: draft.notes || null,
        status: draft.status,
      };

      const isUpdate = Boolean(draft.id);
      const res = await fetch(
        isUpdate
          ? `/api/posts/${encodeURIComponent(draft.id!)}`
          : "/api/posts",
        {
          method: isUpdate ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok) throw new Error("Salvataggio fallito");
      const data = (await res.json()) as { post: SocialPost };
      const saved = data.post;

      setDraft(postToDraft(saved));
      setDirty(false);
      setPosts((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        const next = (
          exists
            ? prev.map((p) => (p.id === saved.id ? saved : p))
            : [saved, ...prev]
        ).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        setCachedSocialPosts(next);
        return next;
      });
      if (!silent) showToast(isUpdate ? "Post aggiornato" : "Post salvato");
      return saved;
    } catch {
      if (!silent) showToast("Impossibile salvare il post.", "error");
      return null;
    } finally {
      setSaving(false);
    }
  }

  function draftToPreviewPost(): SocialPost {
    const now = new Date().toISOString();
    return {
      id: draft.id ?? "preview-temp",
      title: draft.title,
      caption: draft.caption,
      tags: draft.tags,
      platform: draft.platform,
      aspectRatio: draft.aspectRatio,
      imageUrl: draft.imageUrl,
      imageId: draft.imageId,
      imageName: draft.imageName,
      imageMimeType: draft.imageMimeType,
      imageSize: draft.imageSize,
      altText: draft.altText || undefined,
      cta: draft.cta || undefined,
      link: draft.link || undefined,
      location: draft.location || undefined,
      scheduledAt: draft.scheduledAt || undefined,
      notes: draft.notes || undefined,
      status: draft.status,
      sharedWith: draft.sharedWith,
      createdAt: now,
      updatedAt: now,
    };
  }

  async function handleShareFromEditor() {
    const hasContent =
      draft.title.trim() ||
      draft.caption.trim() ||
      draft.imageUrl ||
      draft.tags.length > 0;
    if (!hasContent) {
      showToast("Compila il post prima di condividerlo.", "error");
      return;
    }
    if (draft.id && !dirty) {
      const existing = posts.find((p) => p.id === draft.id);
      if (existing) {
        setSharePost(existing);
        return;
      }
    }
    const saved = await saveDraft(true);
    if (saved) setSharePost(saved);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/posts/${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Eliminazione fallita");
      setPosts((prev) => {
        const next = prev.filter((p) => p.id !== deleteTarget.id);
        setCachedSocialPosts(next);
        return next;
      });
      if (draft.id === deleteTarget.id) {
        setDraft(EMPTY_DRAFT);
        setDirty(false);
        setView("library");
      }
      setDeleteTarget(null);
      showToast("Post eliminato");
    } catch {
      showToast("Impossibile eliminare il post.", "error");
    } finally {
      setDeleting(false);
    }
  }

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (statusFilter !== "tutti" && p.status !== statusFilter) return false;
      if (platformFilter !== "tutti" && p.platform !== platformFilter)
        return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.caption.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        (p.notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [posts, search, statusFilter, platformFilter]);

  const maxChars = (PLATFORM_META[draft.platform] ?? PLATFORM_META.instagram).maxChars;
  const captionCount = draft.caption.length;

  const hasHistoricalXPosts = useMemo(
    () => posts.some((p) => p.platform === "x"),
    [posts]
  );

  const platformFilterOptions = useMemo<
    GlassSelectOption<"tutti" | SocialPlatform>[]
  >(() => {
    const base: GlassSelectOption<"tutti" | SocialPlatform>[] = [
      {
        value: "tutti",
        label: "Tutte le piattaforme",
        dotClassName: "bg-white/70",
      },
      ...SELECTABLE_PLATFORMS.map((key) => {
        const meta = PLATFORM_META[key];
        return {
          value: key as "tutti" | SocialPlatform,
          label: meta.label,
          badge: meta.shortLabel,
          badgeClassName: meta.badgeClass,
          dotClassName: meta.dotClass,
        };
      }),
    ];
    if (hasHistoricalXPosts) {
      base.push({
        value: "x",
        label: "X (archivio)",
        badge: "X",
        badgeClassName: PLATFORM_META.x.badgeClass,
        dotClassName: PLATFORM_META.x.dotClass,
      });
    }
    return base;
  }, [hasHistoricalXPosts]);

  const statusFilterOptions = useMemo<
    GlassSelectOption<"tutti" | PostStatus>[]
  >(
    () => [
      {
        value: "tutti",
        label: "Tutti gli stati",
        dotClassName: "bg-white/70",
      },
      ...STATUS_ORDER.map((st) => ({
        value: st as "tutti" | PostStatus,
        label: STATUS_META[st].label,
        description: STATUS_META[st].description,
        dotClassName: STATUS_META[st].dotClass,
      })),
    ],
    []
  );

  const editorPlatformOptions = useMemo<
    GlassSelectOption<SelectableSocialPlatform>[]
  >(
    () =>
      SELECTABLE_PLATFORMS.map((key) => {
        const meta = PLATFORM_META[key];
        return {
          value: key,
          label: meta.label,
          description: meta.description,
          badge: meta.shortLabel,
          badgeClassName: meta.badgeClass,
          dotClassName: meta.dotClass,
        };
      }),
    []
  );

  const editorAspectRatioOptions = useMemo<
    GlassSelectOption<PostAspectRatio>[]
  >(
    () =>
      ASPECT_RATIO_ORDER.map((ratio) => ({
        value: ratio,
        label: ASPECT_RATIO_META[ratio].label,
        description: ASPECT_RATIO_META[ratio].description,
        icon: <AspectRatioThumb ratio={ratio} />,
      })),
    []
  );

  const editorStatusOptions = useMemo<GlassSelectOption<PostStatus>[]>(
    () =>
      STATUS_ORDER.map((st) => ({
        value: st,
        label: STATUS_META[st].editorLabel,
        description: STATUS_META[st].description,
        dotClassName: STATUS_META[st].dotClass,
      })),
    []
  );

  return (
    <DashboardShell>
      <div className="mx-auto max-w-[1460px] space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Post
            </h1>
            <p className="mt-0.5 text-sm text-white/80">
              Prepara i tuoi contenuti social, fai ricerche in tempo reale e
              condividili direttamente in chat con i clienti.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 max-md:w-full max-md:justify-between">
            <div className="flex items-center rounded-full border border-white/45 bg-white/12 p-1 backdrop-blur-xl">
              <button
                type="button"
                onClick={() => setView("library")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  view === "library"
                    ? "bg-white/28 text-white"
                    : "text-white/75 hover:text-white"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Tutti ({posts.length})
              </button>
              <button
                type="button"
                onClick={() => setView("editor")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  view === "editor"
                    ? "bg-white/28 text-white"
                    : "text-white/75 hover:text-white"
                }`}
              >
                <PenSquare className="h-3.5 w-3.5" />
                Editor
              </button>
            </div>

            <GlassButton
              onClick={handleStartNewPost}
              className="!bg-white/26 hover:!bg-white/36 !border-white/75"
            >
              <Plus className="h-4 w-4" />
              Nuovo post
            </GlassButton>
          </div>
        </div>

        {/* LIBRARY VIEW */}
        {view === "library" && (
          <div className="space-y-4">
            {/* Filters */}
            <GlassCard className="p-3.5 md:p-4">
              <div className="flex flex-wrap items-center gap-2.5 md:gap-3">
                <div className="relative flex-1 min-w-0 max-md:w-full max-md:basis-full md:min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/65" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cerca per titolo, didascalia o hashtag..."
                    className="w-full rounded-2xl border border-white/45 bg-white/12 py-2 pl-9 pr-3 text-sm text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/55"
                  />
                </div>

                <GlassSelect
                  value={platformFilter}
                  onChange={setPlatformFilter}
                  options={platformFilterOptions}
                  ariaLabel="Filtra per piattaforma"
                  sheetTitle="Filtra per piattaforma"
                  className="max-md:flex-1 max-md:min-w-0 md:w-52"
                />

                <GlassSelect
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={statusFilterOptions}
                  ariaLabel="Filtra per stato post"
                  sheetTitle="Filtra per stato"
                  className="max-md:flex-1 max-md:min-w-0 md:w-44"
                />
              </div>
            </GlassCard>

            {loading ? (
              <GlassCard className="flex items-center justify-center gap-2 p-16 text-sm text-white/80">
                <Loader2 className="h-5 w-5 animate-spin" />
                Caricamento post...
              </GlassCard>
            ) : filteredPosts.length === 0 ? (
              <GlassCard className="flex flex-col items-center justify-center gap-4 px-6 py-16 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-3xl border border-white/50 bg-white/16">
                  <Sparkles className="h-8 w-8 text-sky-100" />
                </span>
                <div className="space-y-1 max-w-md">
                  <h2 className="text-lg font-semibold text-white">
                    {posts.length === 0
                      ? "Crea il tuo primo post social"
                      : "Nessun post corrisponde ai filtri"}
                  </h2>
                  <p className="text-sm text-white/75">
                    {posts.length === 0
                      ? "Carica un'immagine, scrivi titolo, didascalia e hashtag con la finestra web integrata, poi condividilo in chat con i tuoi clienti."
                      : "Prova a cambiare la ricerca o i filtri di piattaforma e stato."}
                  </p>
                </div>
                <GlassButton onClick={handleStartNewPost}>
                  <Plus className="h-4 w-4" />
                  Nuovo post
                </GlassButton>
              </GlassCard>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {/* Quick create card */}
                <button
                  type="button"
                  onClick={handleStartNewPost}
                  className="group flex min-h-[140px] py-5 md:min-h-[280px] md:p-6 flex-col items-center justify-center gap-2.5 md:gap-3 rounded-3xl border border-dashed border-white/50 bg-white/10 p-4 text-white backdrop-blur-xl hover:bg-white/18 transition-all cursor-pointer"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/60 bg-white/16 transition-transform group-hover:scale-110">
                    <Plus className="h-7 w-7" />
                  </span>
                  <span className="text-sm font-semibold">Nuovo post</span>
                  <span className="text-xs text-white/70">
                    Apri editor con ricerca web live
                  </span>
                </button>

                {filteredPosts.map((post) => {
                  const plat =
                    PLATFORM_META[post.platform] ?? PLATFORM_META.instagram;
                  const st = STATUS_META[post.status] ?? STATUS_META.bozza;
                  return (
                    <GlassCard
                      key={post.id}
                      className="flex flex-col overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenPost(post)}
                        className="relative h-44 w-full overflow-hidden bg-slate-900/35 border-b border-white/20 cursor-pointer group"
                      >
                        {post.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={post.imageUrl}
                            alt={post.title || "Immagine post"}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-white/55">
                            <ImagePlus className="h-7 w-7 opacity-70" />
                            <span className="text-[11px]">Nessuna immagine</span>
                          </div>
                        )}
                        <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md ${plat.badgeClass}`}
                          >
                            {plat.label}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md ${st.badgeClass}`}
                          >
                            {st.label}
                          </span>
                          {post.reviewStatus && REVIEW_STATUS_META[post.reviewStatus] && (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md ${REVIEW_STATUS_META[post.reviewStatus].badgeClass}`}
                            >
                              {REVIEW_STATUS_META[post.reviewStatus].label}
                            </span>
                          )}
                        </div>
                      </button>

                      <div className="flex flex-1 flex-col p-4 space-y-2.5">
                        <div
                          onClick={() => handleOpenPost(post)}
                          className="cursor-pointer space-y-1 flex-1"
                        >
                          <h3 className="truncate text-sm font-bold text-white">
                            {post.title || "Post senza titolo"}
                          </h3>
                          <p className="text-xs text-white/80 line-clamp-2 leading-relaxed">
                            {post.caption || "Nessuna didascalia inserita."}
                          </p>
                          {post.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {post.tags.slice(0, 4).map((t) => (
                                <span
                                  key={t}
                                  className="rounded-full border border-sky-200/35 bg-sky-300/14 px-2 py-px text-[10px] text-sky-100"
                                >
                                  #{t}
                                </span>
                              ))}
                              {post.tags.length > 4 && (
                                <span className="text-[10px] text-white/65 self-center">
                                  +{post.tags.length - 4}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {post.reviewFeedback && (
                          <p className="rounded-xl border border-amber-200/40 bg-amber-400/14 px-2.5 py-1.5 text-[11px] text-amber-50 line-clamp-2">
                            <span className="font-semibold">Feedback: </span>
                            {post.reviewFeedback}
                          </p>
                        )}

                        {post.sharedWith.length > 0 && (
                          <p className="text-[10px] text-emerald-100/90 truncate">
                            Inviato a:{" "}
                            {post.sharedWith
                              .map((s) => s.clientName)
                              .slice(-2)
                              .join(", ")}
                            {post.sharedWith.length > 2
                              ? ` (+${post.sharedWith.length - 2})`
                              : ""}
                          </p>
                        )}

                        <div className="flex items-center gap-1.5 pt-2 border-t border-white/20">
                          <button
                            type="button"
                            onClick={() => handleOpenPost(post)}
                            title="Modifica"
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-white/40 bg-white/12 py-1.5 text-[11px] font-medium hover:bg-white/24 transition-colors cursor-pointer"
                          >
                            <PenSquare className="h-3.5 w-3.5" />
                            Modifica
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewPost(post)}
                            title="Anteprima"
                            aria-label="Anteprima"
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/40 bg-white/12 hover:bg-white/24 transition-colors cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSharePost(post)}
                            title="Condividi in chat"
                            aria-label="Condividi in chat"
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-200/50 bg-sky-300/20 hover:bg-sky-300/32 transition-colors cursor-pointer"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(post)}
                            title="Elimina"
                            aria-label="Elimina"
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200/45 bg-rose-400/18 hover:bg-rose-400/30 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* EDITOR + MINI WEB BROWSER VIEW */}
        {view === "editor" && (
          <div className="space-y-4">
            {/* Mobile panel switcher */}
            <div className="flex lg:hidden items-center gap-2 rounded-2xl border border-white/40 bg-white/12 p-1 backdrop-blur-xl">
              <button
                type="button"
                onClick={() => setMobilePanel("editor")}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold cursor-pointer ${
                  mobilePanel === "editor"
                    ? "bg-white/26 text-white"
                    : "text-white/75"
                }`}
              >
                <PenSquare className="h-3.5 w-3.5" />
                Preparazione Post
              </button>
              <button
                type="button"
                onClick={() => setMobilePanel("web")}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold cursor-pointer ${
                  mobilePanel === "web"
                    ? "bg-white/26 text-white"
                    : "text-white/75"
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                Ricerca Web Live
              </button>
            </div>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)] items-start">
              {/* LEFT: Post Preparation Form */}
              <GlassCard
                className={`p-4 md:p-6 space-y-4 md:space-y-5 ${
                  mobilePanel === "web" ? "hidden lg:block" : "block"
                }`}
              >
                {/* Action Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/25">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="truncate text-sm font-semibold text-white">
                      {draft.id ? "Modifica post" : "Nuovo post"}
                    </span>
                    {draft.clientName && (
                      <span className="rounded-full border border-white/45 bg-white/14 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                        Cliente: {draft.clientName}
                      </span>
                    )}
                    {draft.reviewStatus && REVIEW_STATUS_META[draft.reviewStatus] && (
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${REVIEW_STATUS_META[draft.reviewStatus].badgeClass}`}
                      >
                        {REVIEW_STATUS_META[draft.reviewStatus].label}
                      </span>
                    )}
                    {dirty && (
                      <span className="rounded-full border border-amber-200/50 bg-amber-400/20 px-2 py-0.5 text-[10px] font-medium text-amber-50">
                        Non salvato
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setPreviewPost(draftToPreviewPost())}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Anteprima
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      disabled={saving}
                      onClick={() => void saveDraft(false)}
                    >
                      {saving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      Salva
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      className="!border-sky-200/65 !bg-sky-400/24 hover:!bg-sky-400/36"
                      disabled={saving}
                      onClick={() => void handleShareFromEditor()}
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Condividi
                    </GlassButton>
                    {draft.id && (
                      <GlassButton
                        size="sm"
                        variant="danger"
                        onClick={() => setDeleteTarget(draftToPreviewPost())}
                        aria-label="Elimina post"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </GlassButton>
                    )}
                  </div>
                </div>

                {/* Platform, Format, Status */}
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="post-editor-platform"
                      className="text-xs font-medium text-white/85"
                    >
                      Piattaforma
                    </label>
                    <GlassSelect
                      id="post-editor-platform"
                      value={draft.platform}
                      onChange={(nextPlatform) => {
                        setDraft((prev) => ({
                          ...prev,
                          platform: nextPlatform,
                          aspectRatio:
                            nextPlatform === "tiktok" ? "9:16" : prev.aspectRatio,
                        }));
                        setDirty(true);
                      }}
                      options={editorPlatformOptions}
                      ariaLabel="Piattaforma social"
                      sheetTitle="Seleziona piattaforma"
                      fallbackOption={
                        draft.platform === "x"
                          ? {
                              label: "X (archiviato)",
                              badge: "X",
                              badgeClassName: PLATFORM_META.x.badgeClass,
                              dotClassName: PLATFORM_META.x.dotClass,
                            }
                          : undefined
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="post-editor-format"
                      className="text-xs font-medium text-white/85"
                    >
                      Formato
                    </label>
                    <GlassSelect
                      id="post-editor-format"
                      value={draft.aspectRatio}
                      onChange={(val) => updateDraft("aspectRatio", val)}
                      options={editorAspectRatioOptions}
                      ariaLabel="Formato post"
                      sheetTitle="Seleziona formato"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="post-editor-status"
                      className="text-xs font-medium text-white/85"
                    >
                      Stato
                    </label>
                    <GlassSelect
                      id="post-editor-status"
                      value={draft.status}
                      onChange={(val) => updateDraft("status", val)}
                      options={editorStatusOptions}
                      ariaLabel="Stato del post"
                      sheetTitle="Seleziona stato post"
                    />
                  </div>
                </div>

                {/* Image Upload */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-white/85">
                    Immagine del post
                  </label>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void uploadImageFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />

                  {draft.imageUrl ? (
                    <div className="relative overflow-hidden rounded-2xl border border-white/45 bg-slate-900/30">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={draft.imageUrl}
                        alt={draft.altText || draft.title || "Immagine post"}
                        className="max-h-72 w-full object-contain bg-slate-950/30"
                      />
                      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => imageInputRef.current?.click()}
                          className="inline-flex items-center gap-1 rounded-full border border-white/60 bg-slate-950/60 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md hover:bg-slate-950/80 cursor-pointer"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Cambia
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDraft((prev) => ({
                              ...prev,
                              imageUrl: undefined,
                              imageId: undefined,
                              imageName: undefined,
                              imageMimeType: undefined,
                              imageSize: undefined,
                            }));
                            setDirty(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-rose-200/55 bg-rose-500/55 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md hover:bg-rose-500/75 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Rimuovi
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={handleDrop}
                      onClick={() => imageInputRef.current?.click()}
                      className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed py-10 px-4 text-center transition-all cursor-pointer ${
                        dragActive
                          ? "border-sky-200 bg-sky-300/20"
                          : "border-white/50 bg-white/8 hover:bg-white/14"
                      }`}
                    >
                      {uploadingImage ? (
                        <Loader2 className="h-7 w-7 animate-spin text-white" />
                      ) : (
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/45 bg-white/14">
                          <ImagePlus className="h-6 w-6 text-white" />
                        </span>
                      )}
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {uploadingImage
                            ? "Caricamento in corso..."
                            : "Trascina qui un'immagine o clicca per caricare"}
                        </p>
                        <p className="text-[11px] text-white/70 mt-0.5">
                          PNG, JPG, WebP — verrà inclusa anche nell&apos;invio in
                          chat
                        </p>
                      </div>
                    </div>
                  )}

                  {draft.imageUrl && (
                    <input
                      type="text"
                      value={draft.altText}
                      onChange={(e) => updateDraft("altText", e.target.value)}
                      placeholder="Testo alternativo (accessibilità / SEO, opzionale)"
                      className="w-full rounded-xl border border-white/35 bg-white/10 px-3 py-1.5 text-xs text-white placeholder:text-white/55 focus:outline-none focus:ring-2 focus:ring-white/50"
                    />
                  )}
                </div>

                {/* Title */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-white/85">
                    Titolo / Hook
                  </label>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => updateDraft("title", e.target.value)}
                    placeholder="Es. 5 errori che bloccano la crescita su Instagram..."
                    className="w-full rounded-2xl border border-white/45 bg-white/12 px-4 py-2.5 text-sm text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/60"
                  />
                </div>

                {/* Caption */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-white/85">
                      Didascalia
                    </label>
                    <span
                      className={`text-[11px] tabular-nums ${
                        captionCount > maxChars
                          ? "text-rose-200 font-semibold"
                          : "text-white/70"
                      }`}
                    >
                      {captionCount} / {maxChars}
                    </span>
                  </div>
                  <textarea
                    rows={6}
                    value={draft.caption}
                    onChange={(e) => updateDraft("caption", e.target.value)}
                    placeholder="Scrivi qui il testo del post, oppure inserisci spunti dalla finestra di ricerca web qui accanto..."
                    className="liquid-glass-scroll w-full rounded-2xl border border-white/45 bg-white/12 px-4 py-3 text-sm leading-relaxed text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/60 resize-y"
                  />
                </div>

                {/* Hashtags / Tags */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-white/85">
                      <Hash className="h-3.5 w-3.5" />
                      Tag e Hashtag ({draft.tags.length})
                    </label>
                    {draft.tags.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(
                            draft.tags.map((t) => `#${t}`).join(" ")
                          );
                          showToast("Hashtag copiati negli appunti");
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-sky-100 hover:text-white cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        Copia tutti
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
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
                      placeholder="Es. marketing, socialmedia #branding (premi Invio)"
                      className="flex-1 min-w-0 rounded-2xl border border-white/45 bg-white/12 px-3.5 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/55"
                    />
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      onClick={() => addTagsFromRaw(tagInput)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Aggiungi
                    </GlassButton>
                  </div>
                  {draft.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {draft.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-full border border-sky-200/45 bg-sky-300/18 px-2.5 py-1 text-[11px] font-medium text-sky-50"
                        >
                          #{tag}
                          <button
                            type="button"
                            onClick={() => removeTag(tag)}
                            aria-label={`Rimuovi ${tag}`}
                            className="hover:text-white cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Extra metadata: CTA, Link, Location, Schedule */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-white/85">
                      Call to Action (CTA)
                    </label>
                    <input
                      type="text"
                      value={draft.cta}
                      onChange={(e) => updateDraft("cta", e.target.value)}
                      placeholder="Es. Scopri di più"
                      className="w-full rounded-2xl border border-white/45 bg-white/12 px-3.5 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/55"
                    />
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {CTA_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => updateDraft("cta", preset)}
                          className="rounded-full border border-white/30 bg-white/10 px-2 py-0.5 text-[10px] text-white/85 hover:bg-white/22 cursor-pointer"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-white/85">
                        <Link2 className="h-3.5 w-3.5" />
                        Link / URL
                      </label>
                      <input
                        type="url"
                        value={draft.link}
                        onChange={(e) => updateDraft("link", e.target.value)}
                        placeholder="https://tuosito.it/pagina"
                        className="w-full rounded-2xl border border-white/45 bg-white/12 px-3.5 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/55"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="inline-flex items-center gap-1 text-[11px] font-medium text-white/80">
                          <MapPin className="h-3 w-3" />
                          Luogo
                        </label>
                        <input
                          type="text"
                          value={draft.location}
                          onChange={(e) =>
                            updateDraft("location", e.target.value)
                          }
                          placeholder="Milano, Italia"
                          className="w-full rounded-xl border border-white/40 bg-white/12 px-3 py-1.5 text-xs text-white placeholder:text-white/55 focus:outline-none focus:ring-2 focus:ring-white/55"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="inline-flex items-center gap-1 text-[11px] font-medium text-white/80">
                          <CalendarClock className="h-3 w-3" />
                          Programmazione
                        </label>
                        <input
                          type="datetime-local"
                          value={draft.scheduledAt}
                          onChange={(e) =>
                            updateDraft("scheduledAt", e.target.value)
                          }
                          className="w-full rounded-xl border border-white/40 bg-white/12 px-2.5 py-1.5 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-white/55"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Internal notes */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-white/85">
                    Note interne / indicazioni grafiche
                  </label>
                  <textarea
                    rows={2}
                    value={draft.notes}
                    onChange={(e) => updateDraft("notes", e.target.value)}
                    placeholder="Appunti per te o per il cliente (non inclusi nella didascalia pubblica)..."
                    className="w-full rounded-2xl border border-white/40 bg-white/10 px-3.5 py-2 text-xs text-white placeholder:text-white/55 focus:outline-none focus:ring-2 focus:ring-white/55 resize-none"
                  />
                </div>
              </GlassCard>

              {/* RIGHT: Interactive Mini Web Browser */}
              <div
                className={`lg:sticky lg:top-6 ${
                  mobilePanel === "editor" ? "hidden lg:block" : "block"
                }`}
              >
                <MiniWebBrowser
                  onInsertText={(text) => {
                    setDraft((prev) => ({
                      ...prev,
                      caption: prev.caption.trim()
                        ? `${prev.caption.trim()}\n\n${text}`
                        : text,
                    }));
                    setDirty(true);
                    showToast("Testo inserito nella didascalia");
                  }}
                  onInsertLink={(url) => {
                    updateDraft("link", url);
                    showToast("Link aggiunto al post");
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Preview Modal */}
      <GlassModal
        open={Boolean(previewPost)}
        onClose={() => setPreviewPost(null)}
        title="Anteprima post"
        subtitle="Ecco come apparirà il tuo post pronto per la pubblicazione e la chat."
        maxWidthClass="max-w-lg"
      >
        {previewPost && (
          <div className="space-y-4">
            <PostPreviewCard
              post={toPostPreviewClient(previewPost)}
              authorName="Il tuo brand"
            />
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/20">
              <GlassButton
                size="sm"
                variant="secondary"
                onClick={() => setPreviewPost(null)}
              >
                Chiudi
              </GlassButton>
              <GlassButton
                size="sm"
                onClick={() => {
                  const p = previewPost;
                  setPreviewPost(null);
                  if (p.id === "preview-temp") {
                    void handleShareFromEditor();
                  } else {
                    setSharePost(p);
                  }
                }}
              >
                <Share2 className="h-3.5 w-3.5" />
                Condividi in chat
              </GlassButton>
            </div>
          </div>
        )}
      </GlassModal>

      {/* Share Modal */}
      <SharePostModal
        open={Boolean(sharePost)}
        post={sharePost}
        onClose={() => setSharePost(null)}
        onShared={(updated) => {
          setPosts((prev) => {
            const next = prev.map((p) => (p.id === updated.id ? updated : p));
            setCachedSocialPosts(next);
            return next;
          });
          if (draft.id === updated.id) {
            setDraft(postToDraft(updated));
          }
          showToast("Post condiviso!");
        }}
      />

      {/* Delete Confirm Modal */}
      <GlassModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Elimina post"
        subtitle="Questa azione è definitiva e rimuoverà la bozza dalla sezione Post."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-white/85">
            Vuoi davvero eliminare{" "}
            <strong className="text-white">
              &ldquo;{deleteTarget?.title || "Post senza titolo"}&rdquo;
            </strong>
            ?
          </p>
          <div className="flex justify-end gap-2">
            <GlassButton
              size="sm"
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
            >
              Annulla
            </GlassButton>
            <GlassButton
              size="sm"
              variant="danger"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              Elimina
            </GlassButton>
          </div>
        </div>
      </GlassModal>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 z-[80] -translate-x-1/2 max-w-[calc(100vw-1.5rem)] md:max-w-none animate-slide-in-right">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold text-white backdrop-blur-xl shadow-lg ${
              toast.tone === "error"
                ? "border-rose-200/60 bg-rose-500/45"
                : "border-emerald-200/60 bg-emerald-500/35"
            }`}
          >
            {toast.tone === "ok" && <Check className="h-3.5 w-3.5" />}
            {toast.text}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
