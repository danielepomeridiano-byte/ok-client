"use client";

import { useMemo, useState } from "react";
import { NextIntlClientProvider } from "next-intl";
import {
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  MapPin,
  MessageSquareWarning,
  PartyPopper,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge, type PostStatus } from "@/components/ui/StatusBadge";
import { PostPreviewCard } from "@/components/posts/PostPreviewCard";
import type { SocialChannel } from "@/components/clients/ClientBoardClient";
import type {
  PostAspectRatio,
  SharedPostPreview,
  SocialPlatform,
} from "@/lib/postTypes";

export interface PublicPost {
  id: string;
  social_post_id?: string | null;
  title?: string | null;
  channel: SocialChannel;
  aspect_ratio?: PostAspectRatio | null;
  scheduled_date: string | null;
  image_url: string | null;
  image_name?: string | null;
  image_mime_type?: string | null;
  caption: string | null;
  tags?: string[] | null;
  cta?: string | null;
  link?: string | null;
  location?: string | null;
  status: PostStatus;
  approval_enabled?: boolean | null;
  client_feedback: string | null;
  updated_at?: string | null;
}

interface ReviewMessages {
  brand: { name: string };
  status: Record<PostStatus, string>;
  channels: Record<SocialChannel, string>;
  review: {
    pendingCount: string;
    allReviewed: string;
    tabs: {
      all: string;
      pending: string;
      approved: string;
      rejected: string;
      changes_requested: string;
    };
    scheduledFor: string;
    noDate: string;
    emptyTitle: string;
    emptySubtitle: string;
    feedbackSentTitle: string;
    editFeedback: string;
    approveButton: string;
    rejectButton: string;
    requestChangesButton: string;
    feedbackPlaceholder: string;
    sendRequestButton: string;
    cancelButton: string;
    approvedToast: string;
    rejectedToast: string;
    changesToast: string;
    alreadySentToast: string;
    errorToast: string;
    feedbackRequired: string;
    closeImage: string;
  };
}

interface PublicReviewClientProps {
  publicToken: string;
  clientName: string;
  initialLocale: "it" | "en";
  initialPosts: PublicPost[];
  singlePostMode?: boolean;
  messagesByLocale: {
    it: ReviewMessages;
    en: ReviewMessages;
  };
}

type FilterTab = "all" | PostStatus;

function toPreviewPlatform(channel: SocialChannel): SocialPlatform {
  if (
    channel === "instagram" ||
    channel === "facebook" ||
    channel === "tiktok" ||
    channel === "linkedin" ||
    channel === "x"
  ) {
    return channel;
  }
  return "instagram";
}

function toPreviewAspectRatio(
  ratio: PostAspectRatio | null | undefined,
  platform: SocialPlatform
): PostAspectRatio {
  if (
    ratio === "1:1" ||
    ratio === "4:5" ||
    ratio === "9:16" ||
    ratio === "16:9"
  ) {
    return ratio;
  }
  return platform === "tiktok" ? "9:16" : "4:5";
}

function publicPostToPreview(post: PublicPost): SharedPostPreview {
  const platform = toPreviewPlatform(post.channel);
  return {
    id: post.id,
    title: post.title ?? "",
    caption: post.caption ?? "",
    tags: Array.isArray(post.tags) ? post.tags : [],
    platform,
    aspectRatio: toPreviewAspectRatio(post.aspect_ratio, platform),
    imageUrl: post.image_url ?? undefined,
    imageName: post.image_name ?? undefined,
    imageMimeType: post.image_mime_type ?? undefined,
    cta: post.cta ?? undefined,
    link: post.link ?? undefined,
    location: post.location ?? undefined,
    scheduledAt: post.scheduled_date ?? undefined,
  };
}

function formatDate(
  iso: string | null,
  locale: "it" | "en",
  fallback: string
): string {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;
  return new Intl.DateTimeFormat(locale === "it" ? "it-IT" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function formatPendingSummary(
  count: number,
  locale: "it" | "en",
  allReviewedText: string
): string {
  if (count === 0) return allReviewedText;
  if (locale === "en") {
    return count === 1
      ? "1 post awaiting review"
      : `${count} posts awaiting review`;
  }
  return count === 1
    ? "1 post in attesa di revisione"
    : `${count} post in attesa di revisione`;
}

export function PublicReviewClient({
  publicToken,
  clientName,
  initialLocale,
  initialPosts,
  singlePostMode = false,
  messagesByLocale,
}: PublicReviewClientProps) {
  const [locale, setLocale] = useState<"it" | "en">(initialLocale);
  const [posts, setPosts] = useState<PublicPost[]>(initialPosts);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [editingFeedbackId, setEditingFeedbackId] = useState<string | null>(
    null
  );
  const [feedbackDraft, setFeedbackDraft] = useState("");
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    tone: "ok" | "error";
  } | null>(null);

  const m = messagesByLocale[locale];

  function showToast(message: string, tone: "ok" | "error" = "ok") {
    setToast({ message, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  }

  const pendingCount = useMemo(
    () =>
      posts.filter(
        (p) => p.approval_enabled !== false && p.status === "pending"
      ).length,
    [posts]
  );

  const hasAnyApprovalEnabled = useMemo(
    () => posts.some((p) => p.approval_enabled !== false),
    [posts]
  );

  const filteredPosts = useMemo(() => {
    if (singlePostMode || activeTab === "all") return posts;
    return posts.filter((p) => p.status === activeTab);
  }, [posts, activeTab, singlePostMode]);

  async function submitDecision(
    post: PublicPost,
    nextStatus: "approved" | "rejected" | "changes_requested",
    feedback?: string | null
  ) {
    const cleanFeedback =
      nextStatus === "changes_requested" ? (feedback ?? "").trim() : null;

    if (nextStatus === "changes_requested" && !cleanFeedback) {
      showToast(m.review.feedbackRequired, "error");
      return;
    }

    const previousPosts = posts;
    setSubmittingId(post.id);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, status: nextStatus, client_feedback: cleanFeedback }
          : p
      )
    );
    if (editingFeedbackId === post.id) {
      setEditingFeedbackId(null);
      setFeedbackDraft("");
    }

    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("submit_post_review", {
        p_public_token: publicToken,
        p_post_id: post.id,
        p_status: nextStatus,
        p_feedback: cleanFeedback,
      });

      if (error) {
        setPosts(previousPosts);
        showToast(error.message || m.review.errorToast, "error");
        return;
      }

      const idempotent = Boolean(
        (data as { idempotent?: boolean } | null)?.idempotent
      );

      if (idempotent) {
        showToast(m.review.alreadySentToast, "ok");
      } else if (nextStatus === "approved") {
        showToast(m.review.approvedToast, "ok");
      } else if (nextStatus === "rejected") {
        showToast(m.review.rejectedToast, "ok");
      } else {
        showToast(m.review.changesToast, "ok");
      }

      // Optional email notify hook (in-app manager notification is already persisted atomically by submit_post_review)
      if (!idempotent) {
        fetch("/api/notify-manager", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ publicToken, postId: post.id }),
        }).catch(() => {});
      }
    } catch {
      setPosts(previousPosts);
      showToast(m.review.errorToast, "error");
    } finally {
      setSubmittingId(null);
    }
  }

  function openFeedbackBox(post: PublicPost) {
    setEditingFeedbackId(post.id);
    setFeedbackDraft(post.client_feedback ?? "");
  }

  const tabs: { key: FilterTab; label: string }[] = [
    { key: "all", label: m.review.tabs.all },
    { key: "pending", label: m.review.tabs.pending },
    { key: "approved", label: m.review.tabs.approved },
    { key: "rejected", label: m.review.tabs.rejected },
    { key: "changes_requested", label: m.review.tabs.changes_requested },
  ];

  return (
    <NextIntlClientProvider locale={locale} messages={m}>
      <div className="min-h-dvh pb-14">
        <div
          className={`mx-auto w-full px-3 pt-4 md:px-6 md:pt-6 space-y-5 ${
            singlePostMode ? "max-w-4xl" : "max-w-3xl"
          }`}
        >
          {/* Intestazione Liquid Glass trasparente tema app */}
          <GlassCard intensity="strong" className="p-4 md:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/ok-icon.png"
                  alt={m.brand.name}
                  className="h-8 w-8 shrink-0 rounded-xl object-cover border border-white/55 shadow-sm"
                />
                <div className="min-w-0">
                  <span className="block truncate text-xs font-semibold uppercase tracking-wider text-white/80">
                    {m.brand.name} • Revisione post
                  </span>
                  <h1 className="truncate text-lg md:text-xl font-bold tracking-tight text-white">
                    {clientName}
                  </h1>
                </div>
              </div>

              {/* Selettore lingua IT / EN */}
              <div className="inline-flex shrink-0 rounded-full border border-white/55 bg-white/14 p-0.5 backdrop-blur-xl">
                {(["it", "en"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLocale(lang)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase transition-all cursor-pointer ${
                      locale === lang
                        ? "bg-white/32 text-white border border-white/70 shadow-sm"
                        : "text-white/75 hover:text-white"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/20">
              {hasAnyApprovalEnabled ? (
                <div
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold border backdrop-blur-md ${
                    pendingCount === 0
                      ? "bg-emerald-400/22 border-emerald-200/60 text-emerald-50"
                      : "bg-sky-400/20 border-sky-200/55 text-sky-50"
                  }`}
                >
                  {pendingCount === 0 ? (
                    <PartyPopper className="h-3.5 w-3.5" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {formatPendingSummary(
                      pendingCount,
                      locale,
                      m.review.allReviewed
                    )}
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold border border-white/45 bg-white/14 text-white/95 backdrop-blur-md">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {locale === "it" ? "Anteprima post" : "Post preview"}
                  </span>
                </div>
              )}
              <span className="text-[11px] text-white/75">
                {locale === "it"
                  ? "Link privato e sicuro — nessun accesso richiesto"
                  : "Private secure link — no login required"}
              </span>
            </div>
          </GlassCard>

          {/* Schede filtro rapide (solo in vista multi-post) */}
          {!singlePostMode && posts.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              {tabs.map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border backdrop-blur-xl transition-all cursor-pointer ${
                      active
                        ? "bg-white/30 text-white border-white/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]"
                        : "bg-white/12 text-white/85 border-white/40 hover:bg-white/22"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Lista / Scheda post */}
          {filteredPosts.length === 0 ? (
            <GlassCard intensity="medium" className="p-8 text-center space-y-2">
              <h2 className="text-base font-semibold text-white">
                {m.review.emptyTitle}
              </h2>
              <p className="text-sm text-white/75">{m.review.emptySubtitle}</p>
            </GlassCard>
          ) : (
            <div className="space-y-5">
              {filteredPosts.map((post) => {
                const approvalEnabled = post.approval_enabled !== false;
                const isEditingFeedback =
                  approvalEnabled && editingFeedbackId === post.id;
                const isBusy = submittingId === post.id;
                const preview = publicPostToPreview(post);
                const channelLabel =
                  m.channels[post.channel] ?? post.channel ?? "Social";
                const safeLink = post.link?.trim()
                  ? /^https?:\/\//i.test(post.link.trim())
                    ? post.link.trim()
                    : `https://${post.link.trim()}`
                  : null;

                return (
                  <GlassCard
                    key={post.id}
                    intensity="medium"
                    data-review-post-card={post.id}
                    className="p-4 sm:p-6"
                  >
                    <div
                      className={`grid gap-5 items-start ${
                        singlePostMode
                          ? "md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
                          : "md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]"
                      }`}
                    >
                      {/* Colonna Sinistra: Anteprima Social autentica (IG/FB feed o TikTok 9:16) */}
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-white/30 bg-white/8 p-3 sm:p-4">
                        <PostPreviewCard
                          post={preview}
                          authorName={clientName || "Brand"}
                          onImageClick={(img) => setLightboxUrl(img.url)}
                        />
                      </div>

                      {/* Colonna Destra: Dettagli, stato e pulsanti Approva / Rifiuta / Chiedi modifica */}
                      <div className="flex flex-col justify-between gap-4 min-w-0">
                        <div className="space-y-3.5">
                          {/* Badge canale + stato */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/20">
                            <span className="inline-flex items-center rounded-full border border-white/50 bg-white/16 px-3 py-1 text-xs font-semibold text-white">
                              {channelLabel}
                            </span>
                            {approvalEnabled ? (
                              <StatusBadge status={post.status} />
                            ) : (
                              <span className="inline-flex items-center rounded-full border border-white/40 bg-white/14 px-3 py-1 text-xs font-semibold text-white/90">
                                {locale === "it"
                                  ? "Solo anteprima"
                                  : "Preview only"}
                              </span>
                            )}
                          </div>

                          {/* Titolo & Didascalia */}
                          <div className="space-y-2">
                            {post.title ? (
                              <h2 className="text-base sm:text-lg font-bold text-white leading-snug">
                                {post.title}
                              </h2>
                            ) : null}

                            {post.caption ? (
                              <div className="rounded-2xl border border-white/30 bg-white/10 p-3.5">
                                <p className="text-xs sm:text-sm text-white/95 leading-relaxed whitespace-pre-line break-words">
                                  {post.caption}
                                </p>
                              </div>
                            ) : null}
                          </div>

                          {/* Hashtags & Dettagli */}
                          {((post.tags && post.tags.length > 0) ||
                            post.scheduled_date ||
                            post.location ||
                            post.cta ||
                            safeLink) && (
                            <div className="space-y-2.5 rounded-2xl border border-white/25 bg-white/8 p-3.5 text-xs text-white/90">
                              <div className="flex items-center gap-1.5 text-white/85">
                                <Calendar className="h-3.5 w-3.5 shrink-0 text-white/75" />
                                <span>
                                  {m.review.scheduledFor}:{" "}
                                  <strong className="text-white">
                                    {formatDate(
                                      post.scheduled_date,
                                      locale,
                                      m.review.noDate
                                    )}
                                  </strong>
                                </span>
                              </div>

                              {post.location ? (
                                <div className="flex items-center gap-1.5 text-white/85">
                                  <MapPin className="h-3.5 w-3.5 shrink-0 text-white/75" />
                                  <span>{post.location}</span>
                                </div>
                              ) : null}

                              {post.tags && post.tags.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5 pt-0.5">
                                  {post.tags.map((tag) => (
                                    <span
                                      key={tag}
                                      className="rounded-full border border-sky-200/45 bg-sky-400/16 px-2.5 py-0.5 text-[11px] font-medium text-sky-50"
                                    >
                                      #{tag}
                                    </span>
                                  ))}
                                </div>
                              ) : null}

                              {(post.cta || safeLink) && (
                                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/15">
                                  {post.cta ? (
                                    <span className="rounded-full border border-white/45 bg-white/16 px-2.5 py-1 text-[11px] font-semibold text-white">
                                      CTA: {post.cta}
                                    </span>
                                  ) : null}
                                  {safeLink ? (
                                    <a
                                      href={safeLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 rounded-full border border-sky-200/50 bg-sky-400/18 px-2.5 py-1 text-[11px] font-semibold text-sky-50 hover:bg-sky-400/28 transition-colors"
                                    >
                                      <ExternalLink className="h-3 w-3" />
                                      Apri link
                                    </a>
                                  ) : null}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Riquadro feedback inviato */}
                          {approvalEnabled &&
                          post.client_feedback &&
                          !isEditingFeedback ? (
                            <div className="rounded-2xl border border-amber-200/60 bg-amber-400/18 p-3.5 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-amber-50">
                                  {m.review.feedbackSentTitle}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openFeedbackBox(post)}
                                  className="text-xs font-semibold text-white underline underline-offset-2 cursor-pointer"
                                >
                                  {m.review.editFeedback}
                                </button>
                              </div>
                              <p className="text-xs sm:text-sm text-white/95 whitespace-pre-line">
                                {post.client_feedback}
                              </p>
                            </div>
                          ) : null}

                          {/* Area di testo inline per richiesta modifiche */}
                          {isEditingFeedback ? (
                            <div className="space-y-3 rounded-2xl border border-amber-200/55 bg-white/14 p-3.5 backdrop-blur-xl">
                              <label className="block text-xs font-semibold text-white">
                                {m.review.requestChangesButton}
                              </label>
                              <textarea
                                rows={3}
                                value={feedbackDraft}
                                onChange={(e) =>
                                  setFeedbackDraft(e.target.value)
                                }
                                placeholder={m.review.feedbackPlaceholder}
                                data-review-feedback-input="true"
                                className="w-full rounded-xl border border-white/50 bg-white/14 px-3 py-2 text-sm text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-amber-200/70 resize-none"
                              />
                              <div className="flex items-center justify-end gap-2">
                                <GlassButton
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => setEditingFeedbackId(null)}
                                  disabled={isBusy}
                                >
                                  {m.review.cancelButton}
                                </GlassButton>
                                <GlassButton
                                  size="sm"
                                  className="!border-amber-200/70 !bg-amber-400/28 hover:!bg-amber-400/40"
                                  onClick={() =>
                                    void submitDecision(
                                      post,
                                      "changes_requested",
                                      feedbackDraft
                                    )
                                  }
                                  disabled={isBusy}
                                  data-review-send-changes="true"
                                >
                                  {m.review.sendRequestButton}
                                </GlassButton>
                              </div>
                            </div>
                          ) : null}
                        </div>

                        {/* 3 Pulsanti Azione: Approva, Rifiuta, Chiedi modifica (solo se abilitati) */}
                        {approvalEnabled ? (
                          <div className="space-y-2.5 pt-2 border-t border-white/20">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <GlassButton
                                variant="success"
                                size="lg"
                                className={`w-full ${
                                  post.status === "approved"
                                    ? "!border-emerald-200 !bg-emerald-400/35 ring-2 ring-emerald-200/60"
                                    : ""
                                }`}
                                onClick={() =>
                                  void submitDecision(post, "approved")
                                }
                                disabled={isBusy}
                                data-review-action="approve"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                <span>{m.review.approveButton}</span>
                              </GlassButton>

                              <GlassButton
                                variant="danger"
                                size="lg"
                                className={`w-full ${
                                  post.status === "rejected"
                                    ? "!border-rose-200 !bg-rose-500/40 ring-2 ring-rose-200/60"
                                    : ""
                                }`}
                                onClick={() =>
                                  void submitDecision(post, "rejected")
                                }
                                disabled={isBusy}
                                data-review-action="reject"
                              >
                                <XCircle className="h-4 w-4" />
                                <span>{m.review.rejectButton}</span>
                              </GlassButton>
                            </div>

                            <button
                              type="button"
                              onClick={() => openFeedbackBox(post)}
                              disabled={isBusy}
                              data-review-action="changes_requested"
                              className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold text-white backdrop-blur-xl transition-all cursor-pointer disabled:opacity-55 ${
                                post.status === "changes_requested" ||
                                isEditingFeedback
                                  ? "border-amber-200/85 bg-amber-400/30 ring-2 ring-amber-200/50"
                                  : "border-amber-200/60 bg-amber-400/18 hover:bg-amber-400/28 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6)]"
                              }`}
                            >
                              <MessageSquareWarning className="h-4 w-4" />
                              <span>{m.review.requestChangesButton}</span>
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </div>

        {/* Lightbox immagine a schermo intero */}
        {lightboxUrl ? (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
            onClick={() => setLightboxUrl(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label={m.review.closeImage}
              className="fixed top-4 right-4 rounded-full border border-white/45 bg-white/18 p-2 text-white hover:bg-white/30 cursor-pointer"
            >
              <X className="h-6 w-6" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxUrl}
              alt="Anteprima"
              className="max-h-[90vh] max-w-full rounded-2xl object-contain shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        ) : null}

        {toast ? (
          <div className="fixed bottom-4 left-4 right-4 md:left-auto md:bottom-5 md:right-5 z-50 flex items-center justify-center md:justify-start gap-2 rounded-2xl border border-white/60 bg-white/20 px-4 py-2.5 text-sm font-medium text-white shadow-xl backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.82]">
            {toast.tone === "error" ? (
              <XCircle className="h-4 w-4 shrink-0 text-rose-200" />
            ) : (
              <Check className="h-4 w-4 shrink-0 text-emerald-200" />
            )}
            <span>{toast.message}</span>
          </div>
        ) : null}
      </div>
    </NextIntlClientProvider>
  );
}
