"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  MessageSquareWarning,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { GlassCard } from "@/components/ui/GlassCard";
import { getInitialManagerProfile } from "@/lib/avatarCache";
import {
  markConversationReadSmart,
  useMessagingSync,
  type MessagingMessage,
} from "@/lib/messagingStore";
import {
  fetchAuthUserCached,
  fetchSecurityNotificationsCached,
  getCachedClients,
  getCachedSecurityState,
  updateCachedSecurityState,
  type CachedManagerNotification,
  type CachedPostReviewNotification,
  type CachedSecurityNotification,
} from "@/lib/sectionCache";
import { PLATFORM_META, type SocialPlatform } from "@/lib/postTypes";
import { resolveChatContactIdentity } from "@/lib/chatContactDisplay";

type SharedMessage = MessagingMessage;

interface NotificationGroup {
  peerPhone: string;
  displayName: string;
  isSavedContact: boolean;
  usernameLabel: string | null;
  role?: "manager" | "client";
  roleLabel: string;
  avatarSeed: string;
  count: number;
  latestTime: string;
  messages: Array<{
    id: string;
    preview: string;
    timeLabel: string;
  }>;
}

function phonesMatch(a: string, b: string): boolean {
  const na = a.replace(/\D/g, "");
  const nb = b.replace(/\D/g, "");
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 9 && nb.length >= 9) {
    return na.endsWith(nb) || nb.endsWith(na);
  }
  return false;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function formatDateTimeIt(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(ts));
}

function reviewActionMeta(status: CachedPostReviewNotification["reviewStatus"]) {
  if (status === "approved") {
    return {
      label: "Approvato",
      summary: "ha approvato il post",
      pillClass: "border-emerald-200/65 bg-emerald-400/25 text-emerald-50",
      rowBg: "bg-emerald-500/10",
      Icon: CheckCircle2,
    };
  }
  if (status === "rejected") {
    return {
      label: "Rifiutato",
      summary: "ha rifiutato il post",
      pillClass: "border-rose-200/70 bg-rose-500/30 text-rose-50",
      rowBg: "bg-rose-500/12",
      Icon: XCircle,
    };
  }
  return {
    label: "Modifiche richieste",
    summary: "ha richiesto modifiche al post",
    pillClass: "border-amber-200/70 bg-amber-400/25 text-amber-50",
    rowBg: "bg-amber-500/10",
    Icon: MessageSquareWarning,
  };
}

export default function NotificationsPage() {
  const router = useRouter();
  const [myPhone, setMyPhone] = useState(
    () => getInitialManagerProfile()?.phone ?? ""
  );
  const [isManager, setIsManager] = useState(true);

  const messaging = useMessagingSync(myPhone);
  const messages = messaging.messages;
  const aliases = messaging.aliases;
  const accounts = messaging.accounts;
  const readCursors = messaging.readCursors;

  const [expandedPhones, setExpandedPhones] = useState<Record<string, boolean>>(
    {}
  );

  // Unified Manager notifications state (post reviews + security alerts)
  const [managerNotifications, setManagerNotifications] = useState<
    CachedManagerNotification[]
  >(() => getCachedSecurityState().notifications ?? []);
  const [managerUnreadCount, setManagerUnreadCount] = useState(
    () => getCachedSecurityState().unreadCount
  );
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const reviewNotifications = useMemo(
    () =>
      managerNotifications.filter(
        (n): n is CachedPostReviewNotification => n.type === "post_review"
      ),
    [managerNotifications]
  );

  const securityNotifications = useMemo(
    () =>
      managerNotifications.filter(
        (n): n is CachedSecurityNotification => n.type === "account_blocked"
      ),
    [managerNotifications]
  );

  const reviewUnreadCount = useMemo(
    () => reviewNotifications.filter((n) => !n.read).length,
    [reviewNotifications]
  );

  const securityUnreadCount = useMemo(
    () => securityNotifications.filter((n) => !n.read).length,
    [securityNotifications]
  );

  useEffect(() => {
    let active = true;
    void fetchAuthUserCached().then((user) => {
      if (!active || !user) return;
      const meta = user.user_metadata;
      const phone = user.phone?.trim() || meta?.phone?.trim() || "";
      if (phone) setMyPhone(phone);
      const role = user.role ?? meta?.role ?? "manager";
      setIsManager(role === "manager");
    });
    return () => {
      active = false;
    };
  }, []);

  const loadManagerNotifications = useCallback(
    async (force = false) => {
      if (!isManager) return;
      const data = await fetchSecurityNotificationsCached(force, 8_000);
      if (data) {
        setManagerNotifications(data.notifications);
        setManagerUnreadCount(data.unreadCount);
      }
    },
    [isManager]
  );

  useEffect(() => {
    if (!isManager) return;
    void loadManagerNotifications(true);
    const timer = setInterval(() => {
      if (document.visibilityState !== "hidden") {
        void loadManagerNotifications(false);
      }
    }, 10_000);
    return () => clearInterval(timer);
  }, [isManager, loadManagerNotifications]);

  async function handleMarkRead(id: string) {
    setMarkingId(id);
    try {
      const res = await fetch("/api/auth/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        const nextUnread = Math.max(0, managerUnreadCount - 1);
        setManagerNotifications((prev) => {
          const next = prev.map((n) =>
            n.id === id
              ? { ...n, read: true, readAt: new Date().toISOString() }
              : n
          );
          updateCachedSecurityState(next, nextUnread);
          return next;
        });
        setManagerUnreadCount(nextUnread);
        window.dispatchEvent(
          new CustomEvent("okclient-security-notifications-updated")
        );
      }
    } finally {
      setMarkingId(null);
    }
  }

  async function handleMarkAllRead() {
    setMarkingAll(true);
    try {
      const res = await fetch("/api/auth/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
      if (res.ok) {
        const nowIso = new Date().toISOString();
        setManagerNotifications((prev) => {
          const next = prev.map((n) =>
            n.read ? n : { ...n, read: true, readAt: nowIso }
          );
          updateCachedSecurityState(next, 0);
          return next;
        });
        setManagerUnreadCount(0);
        window.dispatchEvent(
          new CustomEvent("okclient-security-notifications-updated")
        );
      }
    } finally {
      setMarkingAll(false);
    }
  }

  const groups = useMemo<NotificationGroup[]>(() => {
    if (!myPhone) return [];
    const byPeer = new Map<string, SharedMessage[]>();

    for (const m of messages) {
      if (phonesMatch(m.fromPhone, myPhone)) continue;
      const cursor = readCursors.find((c) =>
        phonesMatch(c.peerPhone, m.fromPhone)
      );
      if (cursor && m.createdAt <= cursor.lastReadAt) continue;

      const existingKey = Array.from(byPeer.keys()).find((k) =>
        phonesMatch(k, m.fromPhone)
      );
      const key = existingKey ?? m.fromPhone;
      const arr = byPeer.get(key) ?? [];
      arr.push(m);
      byPeer.set(key, arr);
    }

    const cachedClients = getCachedClients() ?? [];
    const result: NotificationGroup[] = [];
    for (const [peerPhone, msgs] of byPeer.entries()) {
      msgs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const latest = msgs[0];
      const alias = aliases.find((a) => phonesMatch(a.contactPhone, peerPhone));
      const savedClient = cachedClients.find(
        (c) => c.phone && phonesMatch(c.phone, peerPhone)
      );
      const acc = accounts.find((a) => phonesMatch(a.phone, peerPhone));
      const identity = resolveChatContactIdentity({
        phone: peerPhone,
        aliasName: alias?.customName,
        savedClientName: savedClient?.name,
        account: acc,
        fallbackRole: latest.senderRole,
      });

      result.push({
        peerPhone,
        displayName: identity.displayName,
        isSavedContact: identity.isSavedContact,
        usernameLabel: identity.usernameLabel,
        role: identity.role,
        roleLabel: identity.roleLabel,
        avatarSeed: identity.avatarSeed,
        count: msgs.length,
        latestTime: latest.timeLabel,
        messages: msgs.map((m) => ({
          id: m.id,
          preview:
            m.text ||
            (m.attachments?.[0]?.name || m.attachment?.name
              ? `📎 ${m.attachments?.[0]?.name || m.attachment?.name}`
              : "Nuovo messaggio"),
          timeLabel: m.timeLabel,
        })),
      });
    }

    return result;
  }, [myPhone, messages, readCursors, aliases, accounts]);

  function handleOpenGroup(peerPhone: string) {
    if (myPhone) {
      markConversationReadSmart(myPhone, peerPhone, { force: true });
    }
    router.push(`/dashboard/chat?phone=${encodeURIComponent(peerPhone)}`);
  }

  function toggleExpand(peerPhone: string) {
    setExpandedPhones((prev) => ({
      ...prev,
      [peerPhone]: !prev[peerPhone],
    }));
  }

  return (
    <DashboardShell>
      <div className="w-full max-w-[1200px] mx-auto space-y-6">
        {/* 1. Notifiche Revisioni Post dai Clienti — Manager */}
        {isManager && reviewNotifications.length > 0 && (
          <GlassCard
            intensity="strong"
            className="overflow-hidden"
            data-review-notifications-section="true"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/25 bg-white/10 px-4 py-3.5 md:px-5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/55 bg-white/18 text-white">
                  <Sparkles className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-white truncate">
                      Revisioni post dai clienti
                    </h2>
                    {reviewUnreadCount > 0 && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white">
                        {reviewUnreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-white/80">
                    Approvazioni, rifiuti e richieste di modifica inviate tramite link pubblico.
                  </p>
                </div>
              </div>

              {managerUnreadCount > 0 && (
                <button
                  type="button"
                  disabled={markingAll}
                  onClick={() => void handleMarkAllRead()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/55 bg-white/18 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/30 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>
                    {markingAll ? "Aggiornamento..." : "Segna tutte come lette"}
                  </span>
                </button>
              )}
            </div>

            <div className="divide-y divide-white/20">
              {reviewNotifications.map((notif) => {
                const meta = reviewActionMeta(notif.reviewStatus);
                const ActionIcon = meta.Icon;
                const platMeta =
                  PLATFORM_META[notif.platform as SocialPlatform] ??
                  PLATFORM_META.instagram;

                return (
                  <div
                    key={notif.id}
                    data-review-notification-item={notif.reviewStatus}
                    className={`p-3.5 md:p-5 transition-colors space-y-2.5 ${
                      notif.read ? "bg-white/6 opacity-80" : meta.rowBg
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.pillClass}`}
                          >
                            <ActionIcon className="h-3.5 w-3.5" />
                            {meta.label}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${platMeta.badgeClass}`}
                          >
                            {platMeta.label}
                          </span>
                          {!notif.read ? (
                            <span className="rounded-full border border-white/50 bg-rose-500/80 px-2 py-0.5 text-[10px] font-bold text-white">
                              Nuova
                            </span>
                          ) : (
                            <span className="rounded-full border border-white/35 bg-white/12 px-2 py-0.5 text-[10px] font-medium text-white/80">
                              Letta
                            </span>
                          )}
                        </div>

                        <p className="text-sm text-white leading-snug">
                          <strong className="font-semibold">
                            {notif.clientName}
                          </strong>{" "}
                          {meta.summary}{" "}
                          <strong className="font-semibold">
                            &ldquo;{notif.postTitle}&rdquo;
                          </strong>
                        </p>

                        {notif.feedback ? (
                          <div className="rounded-xl border border-amber-200/45 bg-amber-400/14 px-3 py-2 text-xs text-white/95 whitespace-pre-line">
                            <span className="font-semibold text-amber-100">
                              Nota cliente:{" "}
                            </span>
                            {notif.feedback}
                          </div>
                        ) : null}

                        <p className="text-[11px] text-white/75">
                          {formatDateTimeIt(notif.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-start">
                        <Link
                          href="/dashboard/posts"
                          className="inline-flex items-center gap-1 rounded-xl border border-white/50 bg-white/14 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/26 transition-colors"
                        >
                          <span>Apri post</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        {!notif.read && (
                          <button
                            type="button"
                            disabled={markingId === notif.id}
                            onClick={() => void handleMarkRead(notif.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/55 bg-white/18 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/30 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>
                              {markingId === notif.id
                                ? "Salvataggio..."
                                : "Segna letta"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        )}

        {/* 2. Notifiche di sicurezza (Blocco account) — solo gestore */}
        {isManager && securityNotifications.length > 0 && (
          <GlassCard intensity="strong" className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/25 bg-red-500/15 px-4 py-3.5 md:px-5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-red-300/65 bg-red-500/25 text-red-100">
                  <ShieldAlert className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-white truncate">
                      Notifiche di sicurezza • Blocco account
                    </h2>
                    {securityUnreadCount > 0 && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">
                        {securityUnreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-white/80">
                    Avvisi generati automaticamente al blocco definitivo (livello 5).
                  </p>
                </div>
              </div>

              {securityUnreadCount > 0 && (
                <button
                  type="button"
                  disabled={markingAll}
                  onClick={() => void handleMarkAllRead()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/55 bg-white/18 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/30 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>
                    {markingAll
                      ? "Aggiornamento..."
                      : "Segna tutte come lette"}
                  </span>
                </button>
              )}
            </div>

            <div className="divide-y divide-white/20">
              {securityNotifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-3.5 md:p-5 transition-colors space-y-2.5 ${
                    notif.read ? "bg-white/6 opacity-80" : "bg-red-500/12"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white">
                          @{notif.blockedUsername}
                        </span>
                        <span className="rounded-full border border-white/40 bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-white/95">
                          {notif.blockedRole === "manager" ? "Manager" : "Cliente"}
                        </span>
                        {!notif.read ? (
                          <span className="rounded-full border border-red-300/75 bg-red-500/35 px-2 py-0.5 text-[10px] font-bold text-red-50">
                            Non letta
                          </span>
                        ) : (
                          <span className="rounded-full border border-emerald-300/50 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-medium text-emerald-100">
                            Letta
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-white/90 leading-relaxed">
                        {notif.reason}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/75">
                        {notif.blockedEmail ? (
                          <span>Email: {notif.blockedEmail}</span>
                        ) : null}
                        {notif.blockedPhone ? (
                          <span>Telefono: {notif.blockedPhone}</span>
                        ) : null}
                        <span>Bloccato il: {formatDateTimeIt(notif.blockedAt)}</span>
                      </div>

                      <p className="text-[11px] text-white/70">
                        Canale:{" "}
                        {notif.emailSent ||
                        notif.deliveryChannel === "in_app_d1_and_resend" ||
                        notif.deliveryChannel === "in_app_d1_and_email"
                          ? "In-app + Email inviata"
                          : "Solo in-app (email non inviata: provider email non configurato)"}
                      </p>
                    </div>

                    {!notif.read && (
                      <button
                        type="button"
                        disabled={markingId === notif.id}
                        onClick={() => void handleMarkRead(notif.id)}
                        className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/55 bg-white/18 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/30 transition-colors cursor-pointer disabled:opacity-50 self-start"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>
                          {markingId === notif.id
                            ? "Salvataggio..."
                            : "Segna letta"}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        )}

        {/* 3. Notifiche Messaggi Chat */}
        <GlassCard
          intensity="strong"
          className="divide-y divide-white/25 overflow-hidden"
        >
          {groups.map((group) => {
            const isExpanded = Boolean(expandedPhones[group.peerPhone]);
            const latestPreview = group.messages[0]?.preview ?? "";

            return (
              <div
                key={group.peerPhone}
                onClick={() => handleOpenGroup(group.peerPhone)}
                className="p-3.5 md:p-5 bg-white/10 hover:bg-white/20 cursor-pointer transition-colors space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/60 bg-white/18 text-xs font-bold text-white">
                      {getInitials(group.avatarSeed) || (
                        <MessageCircle className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {group.displayName}
                        </p>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            group.role === "manager"
                              ? "border-sky-200/55 bg-sky-400/20 text-sky-100"
                              : group.role === "client"
                                ? "border-emerald-200/55 bg-emerald-400/20 text-emerald-100"
                                : "border-white/35 bg-white/10 text-white/75"
                          }`}
                        >
                          {group.roleLabel}
                        </span>
                        <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white">
                          {group.count > 99 ? "99+" : group.count}
                        </span>
                      </div>
                      {!group.isSavedContact && (
                        <p className="text-[11px] font-medium text-sky-100/90 truncate">
                          {group.usernameLabel ?? "Username non disponibile"}
                        </p>
                      )}
                      <p className="mt-0.5 text-xs text-white/80 truncate">
                        {latestPreview}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-white/75">
                      {group.latestTime}
                    </span>
                    {group.count > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(group.peerPhone);
                        }}
                        aria-label="Mostra anteprima messaggi"
                        className="rounded-full border border-white/45 bg-white/14 p-1.5 text-white hover:bg-white/28 cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {isExpanded && group.messages.length > 1 && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="ml-0 md:ml-13 space-y-1.5 rounded-2xl border border-white/35 bg-white/10 p-3"
                  >
                    {group.messages.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-3 text-xs text-white/90"
                      >
                        <span className="truncate">{m.preview}</span>
                        <span className="shrink-0 text-[10px] text-white/70">
                          {m.timeLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {groups.length === 0 && (
            <div className="p-8 md:p-12 text-center text-sm text-white/75 flex flex-col items-center gap-2">
              <Bell className="h-6 w-6 text-white/60" />
              {reviewNotifications.length > 0 || securityNotifications.length > 0
                ? "Nessuna notifica messaggi chat non letta."
                : "Nessuna notifica al momento."}
            </div>
          )}
        </GlassCard>
      </div>
    </DashboardShell>
  );
}
