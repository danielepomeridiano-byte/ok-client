"use client";

import { useMemo, useState } from "react";
import { NextIntlClientProvider } from "next-intl";
import {
  Calendar,
  Check,
  CheckCircle2,
  MessageSquareWarning,
  PartyPopper,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge, type PostStatus } from "@/components/ui/StatusBadge";
import type { SocialChannel } from "@/components/clients/ClientBoardClient";

export interface PublicPost {
  id: string;
  channel: SocialChannel;
  scheduled_date: string | null;
  image_url: string | null;
  caption: string | null;
  status: PostStatus;
  client_feedback: string | null;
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
      changes_requested: string;
    };
    scheduledFor: string;
    noDate: string;
    emptyTitle: string;
    emptySubtitle: string;
    feedbackSentTitle: string;
    editFeedback: string;
    approveButton: string;
    requestChangesButton: string;
    feedbackPlaceholder: string;
    sendRequestButton: string;
    cancelButton: string;
    approvedToast: string;
    changesToast: string;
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
  messagesByLocale: {
    it: ReviewMessages;
    en: ReviewMessages;
  };
}

type FilterTab = "all" | PostStatus;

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
      ? "1 post awaiting approval"
      : `${count} posts awaiting approval`;
  }
  return count === 1
    ? "1 post in attesa di approvazione"
    : `${count} post in attesa di approvazione`;
}

export function PublicReviewClient({
  publicToken,
  clientName,
  initialLocale,
  initialPosts,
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
  const [toast, setToast] = useState<string | null>(null);

  const m = messagesByLocale[locale];

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }

  const pendingCount = useMemo(
    () => posts.filter((p) => p.status === "pending").length,
    [posts]
  );

  const filteredPosts = useMemo(() => {
    if (activeTab === "all") return posts;
    return posts.filter((p) => p.status === activeTab);
  }, [posts, activeTab]);

  async function handleApprove(post: PublicPost) {
    const previousPosts = posts;
    setSubmittingId(post.id);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, status: "approved", client_feedback: null }
          : p
      )
    );
    if (editingFeedbackId === post.id) {
      setEditingFeedbackId(null);
      setFeedbackDraft("");
    }

    const supabase = createClient();
    const { error } = await supabase.rpc("submit_post_review", {
      p_public_token: publicToken,
      p_post_id: post.id,
      p_status: "approved",
      p_feedback: null,
    });

    setSubmittingId(null);
    if (error) {
      setPosts(previousPosts);
      showToast(m.review.errorToast);
      return;
    }

    showToast(m.review.approvedToast);

    fetch("/api/notify-manager", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publicToken, postId: post.id }),
    }).catch(() => {});
  }

  function openFeedbackBox(post: PublicPost) {
    setEditingFeedbackId(post.id);
    setFeedbackDraft(post.client_feedback ?? "");
  }

  async function handleSendChanges(post: PublicPost) {
    const trimmed = feedbackDraft.trim();
    if (!trimmed) {
      showToast(m.review.feedbackRequired);
      return;
    }

    const previousPosts = posts;
    setSubmittingId(post.id);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, status: "changes_requested", client_feedback: trimmed }
          : p
      )
    );
    setEditingFeedbackId(null);

    const supabase = createClient();
    const { error } = await supabase.rpc("submit_post_review", {
      p_public_token: publicToken,
      p_post_id: post.id,
      p_status: "changes_requested",
      p_feedback: trimmed,
    });

    setSubmittingId(null);
    if (error) {
      setPosts(previousPosts);
      showToast(m.review.errorToast);
      return;
    }

    setFeedbackDraft("");
    showToast(m.review.changesToast);

    fetch("/api/notify-manager", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publicToken, postId: post.id }),
    }).catch(() => {});
  }

  const tabs: { key: FilterTab; label: string }[] = [
    { key: "all", label: m.review.tabs.all },
    { key: "pending", label: m.review.tabs.pending },
    { key: "approved", label: m.review.tabs.approved },
    { key: "changes_requested", label: m.review.tabs.changes_requested },
  ];

  return (
    <NextIntlClientProvider locale={locale} messages={m}>
      <div className="min-h-screen pb-14">
        <div className="mx-auto w-full max-w-2xl px-4 pt-5 sm:px-6 space-y-6">
          {/* Intestazione Liquid Glass mobile-first */}
          <GlassCard intensity="strong" className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white font-bold text-xs shadow-sm">
                  OK
                </div>
                <span className="text-sm font-semibold text-slate-700">
                  {m.brand.name}
                </span>
              </div>

              {/* Selettore lingua IT / EN */}
              <div className="inline-flex rounded-full border border-white/80 bg-white/70 p-0.5 backdrop-blur-xl">
                {(["it", "en"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLocale(lang)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase transition-all cursor-pointer ${
                      locale === lang
                        ? "bg-slate-900 text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {clientName}
              </h1>
              <div
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold border ${
                  pendingCount === 0
                    ? "bg-emerald-400/20 border-emerald-300/60 text-emerald-950"
                    : "bg-amber-400/20 border-amber-300/60 text-amber-950"
                }`}
              >
                {pendingCount === 0 ? (
                  <PartyPopper className="h-3.5 w-3.5" />
                ) : null}
                <span>
                  {formatPendingSummary(
                    pendingCount,
                    locale,
                    m.review.allReviewed
                  )}
                </span>
              </div>
            </div>
          </GlassCard>

          {/* Schede filtro rapide */}
          <div className="flex flex-wrap items-center gap-2">
            {tabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`rounded-full px-3.5 py-2 text-xs font-medium border backdrop-blur-xl transition-all cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                      : "bg-white/65 text-slate-700 border-white/75 hover:bg-white/85"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Lista verticale dei post */}
          {filteredPosts.length === 0 ? (
            <GlassCard intensity="soft" className="p-8 text-center space-y-2">
              <h2 className="text-base font-semibold text-slate-900">
                {m.review.emptyTitle}
              </h2>
              <p className="text-sm text-slate-600">{m.review.emptySubtitle}</p>
            </GlassCard>
          ) : (
            <div className="space-y-5">
              {filteredPosts.map((post) => {
                const isEditingFeedback = editingFeedbackId === post.id;
                const isBusy = submittingId === post.id;

                return (
                  <GlassCard
                    key={post.id}
                    intensity="medium"
                    className="overflow-hidden"
                  >
                    <div className="p-4 sm:p-5 space-y-4">
                      {/* Header card: canale + data + StatusBadge */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center rounded-full border border-white/80 bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                            {m.channels[post.channel]}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                            <Calendar className="h-3.5 w-3.5 text-slate-500" />
                            <span>
                              {m.review.scheduledFor}:{" "}
                              <strong className="text-slate-900">
                                {formatDate(
                                  post.scheduled_date,
                                  locale,
                                  m.review.noDate
                                )}
                              </strong>
                            </span>
                          </span>
                        </div>
                        <StatusBadge status={post.status} />
                      </div>

                      {/* Immagine a tutta larghezza cliccabile */}
                      {post.image_url ? (
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(post.image_url)}
                          className="block w-full overflow-hidden rounded-2xl border border-white/70 bg-slate-100/60 cursor-zoom-in"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={post.image_url}
                            alt={m.channels[post.channel]}
                            className="w-full max-h-[420px] object-cover"
                          />
                        </button>
                      ) : null}

                      {/* Caption completa */}
                      {post.caption ? (
                        <p className="text-sm sm:text-base text-slate-800 leading-relaxed whitespace-pre-line">
                          {post.caption}
                        </p>
                      ) : null}

                      {/* Riquadro feedback esistente */}
                      {post.client_feedback && !isEditingFeedback ? (
                        <div className="rounded-2xl border border-rose-300/70 bg-rose-400/15 p-3.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-rose-950">
                              {m.review.feedbackSentTitle}
                            </span>
                            <button
                              type="button"
                              onClick={() => openFeedbackBox(post)}
                              className="text-xs font-semibold text-rose-900 underline underline-offset-2 cursor-pointer"
                            >
                              {m.review.editFeedback}
                            </button>
                          </div>
                          <p className="text-sm text-rose-900 whitespace-pre-line">
                            {post.client_feedback}
                          </p>
                        </div>
                      ) : null}

                      {/* Area di testo inline per richiesta modifiche */}
                      {isEditingFeedback ? (
                        <div className="space-y-3 rounded-2xl border border-white/75 bg-white/60 p-3.5">
                          <textarea
                            rows={3}
                            value={feedbackDraft}
                            onChange={(e) => setFeedbackDraft(e.target.value)}
                            placeholder={m.review.feedbackPlaceholder}
                            className="w-full rounded-xl border border-white/80 bg-white/80 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-400/50"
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
                              variant="danger"
                              size="sm"
                              onClick={() => handleSendChanges(post)}
                              disabled={isBusy}
                            >
                              {m.review.sendRequestButton}
                            </GlassButton>
                          </div>
                        </div>
                      ) : null}

                      {/* Pulsanti grandi e comodi su mobile */}
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <GlassButton
                          variant="success"
                          size="lg"
                          className="w-full"
                          onClick={() => handleApprove(post)}
                          disabled={isBusy}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>{m.review.approveButton}</span>
                        </GlassButton>

                        <GlassButton
                          variant="danger"
                          size="lg"
                          className="w-full"
                          onClick={() => openFeedbackBox(post)}
                          disabled={isBusy}
                        >
                          <MessageSquareWarning className="h-4 w-4" />
                          <span>{m.review.requestChangesButton}</span>
                        </GlassButton>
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
              className="fixed top-4 right-4 rounded-full bg-white/20 p-2 text-white hover:bg-white/30 cursor-pointer"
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
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl border border-white/80 bg-slate-900/90 px-4 py-2.5 text-sm font-medium text-white shadow-xl backdrop-blur-xl">
            <Check className="h-4 w-4 text-emerald-400" />
            <span>{toast}</span>
          </div>
        ) : null}
      </div>
    </NextIntlClientProvider>
  );
}
