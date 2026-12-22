"use client";

import { useMemo, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  Copy,
  Download,
  ImagePlus,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { GlassNavbar } from "@/components/ui/GlassNavbar";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { GlassModal } from "@/components/ui/GlassModal";
import { GlassSelect, type GlassSelectOption } from "@/components/ui/GlassSelect";
import { StatusBadge, type PostStatus } from "@/components/ui/StatusBadge";

export type SocialChannel =
  | "instagram"
  | "facebook"
  | "tiktok"
  | "linkedin"
  | "x"
  | "other";

export interface ClientRecord {
  id: string;
  name: string;
  contact_email: string;
  language_code: string;
  public_token: string;
  reminder_days: number;
}

export interface PostRecord {
  id: string;
  client_id: string;
  channel: SocialChannel;
  scheduled_date: string | null;
  image_url: string | null;
  caption: string;
  status: PostStatus;
  client_feedback: string | null;
}

interface ClientBoardClientProps {
  initialClient: ClientRecord;
  initialPosts: PostRecord[];
}

type FilterTab = "all" | PostStatus;

const SELECTABLE_CHANNELS: Exclude<SocialChannel, "x">[] = [
  "instagram",
  "facebook",
  "tiktok",
  "linkedin",
  "other",
];

function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function formatItalianDate(iso: string | null, fallback: string): string {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function ClientBoardClient({
  initialClient,
  initialPosts,
}: ClientBoardClientProps) {
  const t = useTranslations("clientBoard");
  const tChannels = useTranslations("channels");
  const tStatus = useTranslations("status");

  const [client, setClient] = useState<ClientRecord>(initialClient);
  const [posts, setPosts] = useState<PostRecord[]>(initialPosts);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [reminderInput, setReminderInput] = useState(
    String(initialClient.reminder_days)
  );
  const [savingReminder, setSavingReminder] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Modale creazione/modifica post
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<PostRecord | null>(null);
  const [channel, setChannel] = useState<SocialChannel>("instagram");
  const [scheduledDate, setScheduledDate] = useState("");
  const [caption, setCaption] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [postError, setPostError] = useState<string | null>(null);
  const [savingPost, setSavingPost] = useState(false);

  // Modale conferma eliminazione
  const [deleteTarget, setDeleteTarget] = useState<PostRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }

  const filteredPosts = useMemo(() => {
    const sorted = [...posts].sort((a, b) => {
      if (!a.scheduled_date && !b.scheduled_date) return 0;
      if (!a.scheduled_date) return 1;
      if (!b.scheduled_date) return -1;
      return (
        new Date(a.scheduled_date).getTime() -
        new Date(b.scheduled_date).getTime()
      );
    });
    if (activeTab === "all") return sorted;
    return sorted.filter((p) => p.status === activeTab);
  }, [posts, activeTab]);

  async function handleCopyPublicLink() {
    const url = `${window.location.origin}/review/${client.public_token}`;
    await navigator.clipboard.writeText(url);
    showToast(t("linkCopied"));
  }

  async function handleSaveReminder() {
    setSavingReminder(true);
    const parsed = Math.max(1, Number.parseInt(reminderInput, 10) || 3);
    const supabase = createClient();
    const { error } = await supabase
      .from("clients")
      .update({ reminder_days: parsed })
      .eq("id", client.id);

    setSavingReminder(false);
    if (!error) {
      setClient((prev) => ({ ...prev, reminder_days: parsed }));
      setReminderInput(String(parsed));
      showToast(t("reminderSaved"));
    }
  }

  async function handleSendReminderNow() {
    setSendingReminder(true);
    try {
      const res = await fetch(`/api/clients/${client.id}/remind`, {
        method: "POST",
      });
      const data = (await res.json()) as { ok?: boolean; noPending?: boolean };
      if (!res.ok) {
        showToast(t("remindNowError"));
      } else if (data.noPending) {
        showToast(t("remindNowNoPending"));
      } else {
        showToast(t("remindNowSuccess"));
      }
    } catch {
      showToast(t("remindNowError"));
    } finally {
      setSendingReminder(false);
    }
  }

  function handleExportCsv() {
    const approvedPosts = posts
      .filter((p) => p.status === "approved")
      .sort((a, b) => {
        if (!a.scheduled_date && !b.scheduled_date) return 0;
        if (!a.scheduled_date) return 1;
        if (!b.scheduled_date) return -1;
        return (
          new Date(a.scheduled_date).getTime() -
          new Date(b.scheduled_date).getTime()
        );
      });

    if (approvedPosts.length === 0) {
      showToast(t("exportCsvEmpty"));
      return;
    }

    const escapeCsv = (value: string) =>
      `"${value.replace(/"/g, '""')}"`;

    const headers = [
      t("exportCsvColumns.scheduledDate"),
      t("exportCsvColumns.channel"),
      t("exportCsvColumns.caption"),
      t("exportCsvColumns.imageUrl"),
      t("exportCsvColumns.status"),
    ];

    const rows = approvedPosts.map((post) => [
      escapeCsv(formatItalianDate(post.scheduled_date, t("noDate"))),
      escapeCsv(tChannels(post.channel)),
      escapeCsv(post.caption ?? ""),
      escapeCsv(post.image_url ?? ""),
      escapeCsv(tStatus(post.status)),
    ]);

    const csvContent =
      "\uFEFF" +
      [headers.map(escapeCsv).join(","), ...rows.map((r) => r.join(","))].join(
        "\r\n"
      );

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${client.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}-approvati.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function openCreateModal() {
    setEditingPost(null);
    setChannel("instagram");
    setScheduledDate("");
    setCaption("");
    setImageFile(null);
    setImagePreview(null);
    setPostError(null);
    setPostModalOpen(true);
  }

  function openEditModal(post: PostRecord) {
    setEditingPost(post);
    setChannel(post.channel);
    setScheduledDate(toLocalInputValue(post.scheduled_date));
    setCaption(post.caption);
    setImageFile(null);
    setImagePreview(post.image_url);
    setPostError(null);
    setPostModalOpen(true);
  }

  function handleFileSelected(file: File | null) {
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    handleFileSelected(file);
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0] ?? null;
    handleFileSelected(file);
  }

  async function handleSavePost(e: FormEvent) {
    e.preventDefault();
    setPostError(null);
    setSavingPost(true);

    const supabase = createClient();
    let finalImageUrl = editingPost?.image_url ?? null;

    if (imageFile) {
      const ext = imageFile.name.split(".").pop() ?? "png";
      const filePath = `${client.id}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("post-images")
        .upload(filePath, imageFile, { upsert: false });

      if (uploadError) {
        setPostError(t("postModal.uploadError"));
        setSavingPost(false);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("post-images")
        .getPublicUrl(filePath);
      finalImageUrl = publicUrlData.publicUrl;
    }

    const isoDate = scheduledDate ? new Date(scheduledDate).toISOString() : null;

    if (editingPost) {
      const { data, error } = await supabase
        .from("posts")
        .update({
          channel,
          scheduled_date: isoDate,
          image_url: finalImageUrl,
          caption: caption.trim(),
        })
        .eq("id", editingPost.id)
        .select(
          "id, client_id, channel, scheduled_date, image_url, caption, status, client_feedback"
        )
        .single();

      setSavingPost(false);
      if (error || !data) {
        setPostError(t("postModal.saveError"));
        return;
      }

      setPosts((prev) =>
        prev.map((p) => (p.id === data.id ? (data as PostRecord) : p))
      );
      setPostModalOpen(false);
      showToast(t("postModal.updatedSuccess"));
    } else {
      const { data, error } = await supabase
        .from("posts")
        .insert({
          client_id: client.id,
          channel,
          scheduled_date: isoDate,
          image_url: finalImageUrl,
          caption: caption.trim(),
          status: "pending",
        })
        .select(
          "id, client_id, channel, scheduled_date, image_url, caption, status, client_feedback"
        )
        .single();

      setSavingPost(false);
      if (error || !data) {
        setPostError(t("postModal.saveError"));
        return;
      }

      setPosts((prev) => [...prev, data as PostRecord]);
      setPostModalOpen(false);
      showToast(t("postModal.createdSuccess"));
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("posts")
      .delete()
      .eq("id", deleteTarget.id);

    setDeleting(false);
    if (!error) {
      setPosts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast(t("deleteConfirm.success"));
    }
  }

  const tabs: { key: FilterTab; label: string }[] = [
    { key: "all", label: t("tabs.all") },
    { key: "pending", label: t("tabs.pending") },
    { key: "approved", label: t("tabs.approved") },
    { key: "changes_requested", label: t("tabs.changes_requested") },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <GlassNavbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 md:px-6 md:py-8 space-y-5 md:space-y-6">
        {/* Intestazione cliente */}
        <GlassCard intensity="medium" className="p-4 md:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{t("backToDashboard")}</span>
              </Link>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                {client.name}
              </h1>
              <p className="text-xs text-slate-600">{client.contact_email}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:gap-3">
              <div className="flex max-md:w-full max-md:justify-between items-center gap-2 rounded-2xl border border-white/75 bg-white/60 px-3 py-1.5 backdrop-blur-xl">
                <label
                  htmlFor="reminderDaysInput"
                  className="text-xs font-medium text-slate-700"
                >
                  {t("reminderLabel")}
                </label>
                <input
                  id="reminderDaysInput"
                  type="number"
                  min={1}
                  max={30}
                  value={reminderInput}
                  onChange={(e) => setReminderInput(e.target.value)}
                  className="w-14 rounded-xl border border-white/80 bg-white/80 px-2 py-1 text-xs text-center font-semibold text-slate-900 focus:outline-none"
                />
                <GlassButton
                  variant="secondary"
                  size="sm"
                  onClick={handleSaveReminder}
                  disabled={savingReminder}
                >
                  {t("saveReminder")}
                </GlassButton>
              </div>

              <GlassButton
                variant="secondary"
                size="md"
                onClick={handleSendReminderNow}
                disabled={sendingReminder}
              >
                <Bell className="h-4 w-4" />
                <span>
                  {sendingReminder
                    ? t("remindNowSending")
                    : t("remindNowButton")}
                </span>
              </GlassButton>

              <GlassButton
                variant="secondary"
                size="md"
                onClick={handleExportCsv}
              >
                <Download className="h-4 w-4" />
                <span>{t("exportCsvButton")}</span>
              </GlassButton>

              <GlassButton
                variant="secondary"
                size="md"
                onClick={handleCopyPublicLink}
              >
                <Copy className="h-4 w-4" />
                <span>{t("copyPublicLink")}</span>
              </GlassButton>

              <GlassButton
                variant="primary"
                size="md"
                onClick={openCreateModal}
              >
                <Plus className="h-4 w-4" />
                <span>{t("newPostButton").replace(/^\+\s*/, "")}</span>
              </GlassButton>
            </div>
          </div>
        </GlassCard>

        {/* Schede filtro stato */}
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-full px-4 py-2 text-xs sm:text-sm font-medium border backdrop-blur-xl transition-all cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                    : "bg-white/60 text-slate-700 border-white/75 hover:bg-white/80"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Lista / Griglia post */}
        {filteredPosts.length === 0 ? (
          <GlassCard intensity="soft" className="p-10 text-center space-y-2">
            <h2 className="text-lg font-semibold text-slate-900">
              {t("emptyTitle")}
            </h2>
            <p className="text-sm text-slate-600">{t("emptySubtitle")}</p>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredPosts.map((post) => (
              <GlassCard
                key={post.id}
                intensity="medium"
                className="overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {post.image_url ? (
                    <div className="aspect-video w-full bg-slate-100/70 overflow-hidden border-b border-white/60">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={post.image_url}
                        alt={tChannels(post.channel)}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : null}

                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-full border border-white/80 bg-white/75 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                        {tChannels(post.channel)}
                      </span>
                      <StatusBadge status={post.status} />
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-slate-600">
                      <Calendar className="h-3.5 w-3.5 text-slate-500" />
                      <span>
                        {t("scheduledFor")}:{" "}
                        <strong className="text-slate-900">
                          {formatItalianDate(post.scheduled_date, t("noDate"))}
                        </strong>
                      </span>
                    </div>

                    <p className="text-sm text-slate-800 line-clamp-4 whitespace-pre-line">
                      {post.caption}
                    </p>

                    {post.client_feedback ? (
                      <div className="rounded-2xl border border-rose-300/70 bg-rose-400/15 p-3 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-950">
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>{t("feedbackTitle")}</span>
                        </div>
                        <p className="text-xs text-rose-900">
                          {post.client_feedback}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-white/60 flex items-center justify-end gap-2">
                  <GlassButton
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditModal(post)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{t("actions.edit")}</span>
                  </GlassButton>
                  <GlassButton
                    variant="danger"
                    size="sm"
                    onClick={() => setDeleteTarget(post)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t("actions.delete")}</span>
                  </GlassButton>
                </div>
              </GlassCard>
            ))}
          </div>
        )}
      </main>

      {/* Modale Crea / Modifica Post */}
      <GlassModal
        open={postModalOpen}
        onClose={() => setPostModalOpen(false)}
        title={
          editingPost ? t("postModal.editTitle") : t("postModal.createTitle")
        }
      >
        <form onSubmit={handleSavePost} className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-slate-800">
              {t("postModal.imageLabel")}
            </span>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-400/60 bg-white/55 p-4 text-center cursor-pointer hover:bg-white/75 transition-colors"
            >
              {imagePreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imagePreview}
                  alt="Anteprima"
                  className="max-h-44 rounded-xl object-contain"
                />
              ) : (
                <>
                  <ImagePlus className="h-6 w-6 text-slate-500" />
                  <span className="text-xs font-medium text-slate-700">
                    {t("postModal.imageDrop")}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {t("postModal.imageHint")}
                  </span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileInputChange}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="postChannel"
                className="text-sm font-medium text-slate-800"
              >
                {t("postModal.channelLabel")}
              </label>
              <GlassSelect
                id="postChannel"
                value={channel}
                onChange={(val) => setChannel(val as SocialChannel)}
                options={SELECTABLE_CHANNELS.map(
                  (ch): GlassSelectOption<SocialChannel> => ({
                    value: ch,
                    label: tChannels(ch),
                  })
                )}
                ariaLabel={t("postModal.channelLabel")}
                sheetTitle={t("postModal.channelLabel")}
                size="md"
                variant="light-glass"
                fallbackOption={
                  channel === "x"
                    ? { label: `${tChannels("x")} (archiviato)` }
                    : undefined
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="postScheduledDate"
                className="text-sm font-medium text-slate-800"
              >
                {t("postModal.scheduledLabel")}
              </label>
              <input
                id="postScheduledDate"
                type="datetime-local"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-2xl border border-white/75 bg-white/65 px-4 py-2.5 text-sm text-slate-900 backdrop-blur-xl focus:outline-none focus:ring-2 focus:ring-sky-400/50"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="postCaption"
              className="text-sm font-medium text-slate-800"
            >
              {t("postModal.captionLabel")}
            </label>
            <textarea
              id="postCaption"
              rows={4}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={t("postModal.captionPlaceholder")}
              className="w-full rounded-2xl border border-white/75 bg-white/65 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 backdrop-blur-xl focus:outline-none focus:ring-2 focus:ring-sky-400/50"
            />
          </div>

          {postError ? (
            <div className="rounded-2xl border border-rose-300/70 bg-rose-400/15 px-4 py-2.5 text-xs font-medium text-rose-900">
              {postError}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-3 pt-2">
            <GlassButton
              variant="secondary"
              size="md"
              onClick={() => setPostModalOpen(false)}
            >
              {t("postModal.cancel")}
            </GlassButton>
            <GlassButton
              type="submit"
              variant="primary"
              size="md"
              disabled={savingPost}
            >
              {savingPost ? t("postModal.saving") : t("postModal.save")}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* Modale conferma eliminazione */}
      <GlassModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t("deleteConfirm.title")}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-5">
          <p className="text-sm text-slate-700">{t("deleteConfirm.message")}</p>
          <div className="flex items-center justify-end gap-3">
            <GlassButton
              variant="secondary"
              size="md"
              onClick={() => setDeleteTarget(null)}
            >
              {t("deleteConfirm.cancel")}
            </GlassButton>
            <GlassButton
              variant="danger"
              size="md"
              onClick={handleConfirmDelete}
              disabled={deleting}
            >
              {deleting
                ? t("deleteConfirm.deleting")
                : t("deleteConfirm.confirm")}
            </GlassButton>
          </div>
        </div>
      </GlassModal>

      {toast ? (
        <div className="fixed bottom-4 left-4 right-4 md:left-auto md:bottom-5 md:right-5 z-50 flex items-center justify-center md:justify-start gap-2 rounded-2xl border border-white/80 bg-slate-900/90 px-4 py-2.5 text-sm font-medium text-white shadow-xl backdrop-blur-xl">
          <Check className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      ) : null}
    </div>
  );
}
