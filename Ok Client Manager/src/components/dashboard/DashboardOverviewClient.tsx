"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ImagePlus,
  MessageCircle,
  MessageSquareWarning,
  Phone,
  Plus,
  ShieldAlert,
  Users,
  XCircle,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import {
  getInitialManagerProfile,
  hydrateManagerProfileFromStorage,
  isRecentLocalAvatarMutation,
  markClientHydrated,
  saveManagerProfileCache,
  setManagerAvatarResolved,
} from "@/lib/avatarCache";
import type { ManagerProfileSnapshot } from "@/lib/managerProfile";
import {
  PLATFORM_META,
  STATUS_META,
  type SharedPostPreview,
  type SocialPlatform,
  type SocialPost,
} from "@/lib/postTypes";
import { resolveChatContactIdentity } from "@/lib/chatContactDisplay";
import { useMessagingSync } from "@/lib/messagingStore";
import {
  fetchSecurityNotificationsCached,
  fetchSocialPostsCached,
  getCachedSecurityState,
  setCachedClients,
  setCachedSocialPosts,
  type CachedManagerNotification,
  type CachedSecurityNotification,
} from "@/lib/sectionCache";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function DashboardHorizontalRail({
  panelKey,
  ariaLabel,
  children,
}: {
  panelKey: string;
  ariaLabel: string;
  children: ReactNode;
}) {
  const railRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 1) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.deltaY !== 0) {
        const multiplier =
          e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? el.clientWidth : 1;
        const delta = e.deltaY * multiplier;
        const prev = el.scrollLeft;
        el.scrollLeft += delta;
        if (el.scrollLeft !== prev) {
          e.preventDefault();
        }
      }
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
    };
  }, []);

  return (
    <div
      ref={railRef}
      role="region"
      aria-label={ariaLabel}
      data-dashboard-rail={panelKey}
      className="dashboard-h-scroll flex-1 min-h-0 min-w-0 flex flex-row items-stretch gap-2 md:gap-2.5 pb-0.5 md:pb-1"
    >
      {children}
    </div>
  );
}

const CALENDAR_STORAGE_KEY = "okclient_calendar_events";

export interface DashboardInitialProfile {
  id: string;
  name: string;
  username?: string;
  email: string;
  phone: string;
  phoneVerified: boolean;
  role: "manager" | "client";
  avatarUrl?: string;
  subscriptionStatus?: string | null;
  trialEndsAt?: string | null;
  currentPeriodEnd?: string | null;
}

export interface DashboardClientApprovalItem {
  id: string;
  clientId: string;
  clientName: string;
  channel: string;
  status: "pending" | "approved" | "rejected" | "changes_requested";
  caption: string;
  scheduledDate: string | null;
  feedback: string | null;
  updatedAt: string | null;
}

export interface DashboardClientSummary {
  id: string;
  name: string;
  contact_email: string;
  phone?: string;
  language_code: string;
  public_token: string;
  counts: {
    pending: number;
    approved: number;
    rejected?: number;
    changes_requested: number;
  };
}

interface DashboardOverviewClientProps {
  initialProfile: DashboardInitialProfile;
  initialClients: DashboardClientSummary[];
  initialApprovalItems: DashboardClientApprovalItem[];
  initialSocialPosts: SocialPost[];
}

interface SharedMessage {
  id: string;
  fromPhone: string;
  toPhone: string;
  senderRole: "manager" | "client";
  senderName: string;
  text: string;
  attachment?: { name: string };
  attachments?: Array<{ name: string }>;
  postPreview?: SharedPostPreview;
  createdAt: string;
  timeLabel: string;
}

interface SharedAccount {
  id: string;
  role: "manager" | "client";
  name: string;
  phone: string;
  avatarUrl?: string;
  lastSeenAt?: string;
}

interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  clientName?: string;
  notes?: string;
  category: "call" | "scadenza" | "personale";
}

interface ChatPreviewThread {
  phone: string;
  displayName: string;
  isSavedContact: boolean;
  usernameLabel: string | null;
  avatarSeed: string;
  avatarFallback: string;
  role?: "manager" | "client";
  roleLabel: string;
  avatarUrl?: string;
  online: boolean;
  unreadCount: number;
  lastPreview: string;
  lastTimeLabel: string;
  lastCreatedAt: string;
}

interface UpcomingAgendaItem {
  id: string;
  kind: "event" | "post" | "approval";
  dotColor: string;
  title: string;
  dateKey: string;
  timeLabel: string;
  subtitle?: string;
  notes?: string;
  badgeLabel: string;
  badgeClass: string;
  href: string;
}

interface DashboardNotificationPreview {
  id: string;
  kind: "post_review" | "security" | "chat";
  statusTone: "approved" | "rejected" | "changes" | "security" | "chat";
  badgeLabel: string;
  badgeClass: string;
  title: string;
  subtitle?: string;
  body: string;
  timeLabel: string;
  unread: boolean;
  sortAt: string;
  href: string;
}

interface CalendarStripDay {
  dateKey: string;
  weekdayShort: string;
  dayNum: number;
  monthShort: string;
  isToday: boolean;
  count: number;
  dotColors: string[];
}

const CALENDAR_CATEGORY_STYLES: Record<CalendarEvent["category"], string> = {
  call: "border-sky-200/75 bg-sky-500/38 text-white",
  scadenza: "border-amber-200/75 bg-amber-500/38 text-white",
  personale: "border-emerald-200/75 bg-emerald-500/38 text-white",
};

const CALENDAR_CATEGORY_DOTS: Record<CalendarEvent["category"], string> = {
  call: "bg-sky-300",
  scadenza: "bg-amber-300",
  personale: "bg-emerald-300",
};

const CALENDAR_CATEGORY_LABELS: Record<CalendarEvent["category"], string> = {
  call: "Call",
  scadenza: "Scadenza",
  personale: "Personale",
};

const WEEKDAYS_SHORT_IT = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
const MONTHS_SHORT_IT = [
  "Gen",
  "Feb",
  "Mar",
  "Apr",
  "Mag",
  "Giu",
  "Lug",
  "Ago",
  "Set",
  "Ott",
  "Nov",
  "Dic",
];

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

function isAccountOnline(lastSeenAt?: string): boolean {
  if (!lastSeenAt) return false;
  const ts = Date.parse(lastSeenAt);
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts < 25_000;
}

function getMessagePreview(m: SharedMessage): string {
  const cleanText = m.text?.trim();
  if (cleanText) return cleanText;
  if (m.postPreview) {
    const title = m.postPreview.title?.trim() || "Bozza post";
    return `Post condiviso: ${title}`;
  }
  const attName = m.attachments?.[0]?.name || m.attachment?.name;
  if (attName) return `Allegato: ${attName}`;
  return "Nuovo messaggio";
}

function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatShortDateIt(isoOrDateKey: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDateKey)) {
    const [y, m, d] = isoOrDateKey.split("-").map(Number);
    const localDate = new Date(y, (m || 1) - 1, d || 1);
    const wd = WEEKDAYS_SHORT_IT[localDate.getDay()] ?? "";
    const mo = MONTHS_SHORT_IT[localDate.getMonth()] ?? "";
    return `${wd} ${localDate.getDate()} ${mo}`;
  }
  const ts = Date.parse(isoOrDateKey);
  if (Number.isNaN(ts)) return isoOrDateKey;
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(ts));
}

function formatDateTimeIt(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(ts));
}

function formatSubscriptionPill(
  status?: string | null,
  trialEndsAt?: string | null
): { label: string; className: string } | null {
  if (!status) return null;
  if (status === "active") {
    return {
      label: "Piano attivo",
      className: "border-emerald-200/65 bg-emerald-500/30 text-white",
    };
  }
  if (status === "trialing") {
    let suffix = "";
    if (trialEndsAt) {
      const ts = Date.parse(trialEndsAt);
      if (!Number.isNaN(ts)) {
        const formatted = new Intl.DateTimeFormat("it-IT", {
          day: "2-digit",
          month: "short",
        }).format(new Date(ts));
        suffix = ` · ${formatted}`;
      }
    }
    return {
      label: `Prova${suffix}`,
      className: "border-sky-200/65 bg-sky-500/30 text-white",
    };
  }
  if (status === "past_due" || status === "canceled" || status === "expired") {
    return {
      label: "Rinnovo richiesto",
      className: "border-amber-200/65 bg-amber-500/32 text-white",
    };
  }
  return null;
}

export function DashboardOverviewClient({
  initialProfile,
  initialClients,
  initialApprovalItems,
  initialSocialPosts,
}: DashboardOverviewClientProps) {
  const [profile, setProfile] = useState<DashboardInitialProfile>(() => {
    const cached = getInitialManagerProfile(initialProfile.id);
    if (!cached) return initialProfile;
    return {
      ...initialProfile,
      name: cached.name || initialProfile.name,
      username: cached.username ?? initialProfile.username,
      email: cached.email || initialProfile.email,
      phone: cached.phone || initialProfile.phone,
      phoneVerified:
        cached.phoneVerified !== undefined
          ? cached.phoneVerified
          : initialProfile.phoneVerified,
      avatarUrl: initialProfile.avatarUrl ?? cached.avatarUrl,
    };
  });

  const [avatarResolved, setAvatarResolved] = useState<boolean>(() => {
    const cached = getInitialManagerProfile(initialProfile.id);
    return Boolean(
      initialProfile.avatarUrl || cached?.avatarResolved || !initialProfile.phone
    );
  });

  const messaging = useMessagingSync(profile.phone, {
    avatarCacheScope: profile.id,
  });
  const [fallbackAccounts, setFallbackAccounts] = useState<SharedAccount[]>([]);
  const [fallbackLoaded, setFallbackLoaded] = useState(Boolean(profile.phone));

  const messages = messaging.messages;
  const accounts = profile.phone ? messaging.accounts : fallbackAccounts;
  const aliases = messaging.aliases;
  const readCursors = messaging.readCursors;
  const messagingLoaded = profile.phone ? messaging.loaded : fallbackLoaded;

  const [socialPosts, setSocialPosts] = useState<SocialPost[]>(initialSocialPosts);
  const [managerNotifications, setManagerNotifications] = useState<
    CachedManagerNotification[]
  >(() => getCachedSecurityState().notifications ?? []);
  const [managerNotifUnreadCount, setManagerNotifUnreadCount] = useState(
    () => getCachedSecurityState().unreadCount
  );
  const [notificationsLoaded, setNotificationsLoaded] = useState(
    () =>
      initialProfile.role !== "manager" ||
      getCachedSecurityState().notifications !== null
  );

  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [todayKey, setTodayKey] = useState<string>("");
  const [todayLabel, setTodayLabel] = useState<string>("");
  const [monthYearLabel, setMonthYearLabel] = useState<string>("");
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(
    null
  );
  const [copiedClientId, setCopiedClientId] = useState<string | null>(null);
  const [postView, setPostView] = useState<"posts" | "approvals">(() =>
    initialSocialPosts.length === 0 &&
    initialApprovalItems.some((item) => item.status !== "approved")
      ? "approvals"
      : "posts"
  );

  const isManager = profile.role === "manager";

  // Synchronously hydrate cached avatar before browser paint to eliminate avatar flicker
  useIsomorphicLayoutEffect(() => {
    const cached = hydrateManagerProfileFromStorage(initialProfile.id);
    if (!cached) return;
    setProfile((prev) => ({
      ...prev,
      name: cached.name || prev.name,
      username: cached.username ?? prev.username,
      email: cached.email || prev.email,
      phone: cached.phone || prev.phone,
      phoneVerified:
        cached.phoneVerified !== undefined
          ? cached.phoneVerified
          : prev.phoneVerified,
      avatarUrl: cached.avatarUrl ?? prev.avatarUrl,
    }));
    if (cached.avatarResolved || cached.avatarUrl) {
      setAvatarResolved(true);
    }
  }, [initialProfile.id]);

  // Seed/update manager profile cache on mount & listen to shell profile events
  useEffect(() => {
    markClientHydrated();

    const sameUserCached = hydrateManagerProfileFromStorage(initialProfile.id);
    const preservedAvatar =
      initialProfile.avatarUrl ?? sameUserCached?.avatarUrl ?? undefined;
    const alreadyResolved = Boolean(
      initialProfile.avatarUrl ||
        sameUserCached?.avatarResolved ||
        !initialProfile.phone
    );

    const saved = saveManagerProfileCache({
      id: initialProfile.id,
      email: initialProfile.email,
      username: initialProfile.username,
      name: initialProfile.name,
      phone: initialProfile.phone,
      phoneVerified: initialProfile.phoneVerified,
      avatarUrl: preservedAvatar,
      avatarResolved: alreadyResolved,
    });

    setProfile((prev) => ({
      ...prev,
      name: saved.name,
      username: saved.username ?? prev.username,
      email: saved.email,
      phone: saved.phone,
      phoneVerified:
        saved.phoneVerified !== undefined
          ? saved.phoneVerified
          : prev.phoneVerified,
      avatarUrl: saved.avatarUrl,
    }));
    if (saved.avatarResolved) {
      setAvatarResolved(true);
    }

    const onAccountUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<ManagerProfileSnapshot | undefined>)
        .detail;
      if (!detail || detail.id !== initialProfile.id) return;
      setProfile((prev) => ({
        ...prev,
        name: detail.name || prev.name,
        username: detail.username ?? prev.username,
        email: detail.email || prev.email,
        phone: detail.phone,
        phoneVerified:
          detail.phoneVerified !== undefined
            ? detail.phoneVerified
            : prev.phoneVerified,
        avatarUrl: detail.avatarUrl,
      }));
      setAvatarResolved(true);
    };

    window.addEventListener("okclient-account-updated", onAccountUpdated);
    return () => {
      window.removeEventListener("okclient-account-updated", onAccountUpdated);
    };
  }, [initialProfile]);

  // Load local calendar events & today's local date cleanly on client
  const loadLocalCalendar = useCallback(() => {
    const now = new Date();
    setTodayKey(formatDateKey(now));
    setTodayLabel(
      new Intl.DateTimeFormat("it-IT", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(now)
    );
    setMonthYearLabel(
      new Intl.DateTimeFormat("it-IT", {
        month: "long",
        year: "numeric",
      }).format(now)
    );

    try {
      const raw = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
      if (!raw) {
        setCalendarEvents([]);
        return;
      }
      const parsed = JSON.parse(raw) as CalendarEvent[];
      if (Array.isArray(parsed)) {
        setCalendarEvents(
          parsed.filter(
            (ev) =>
              ev &&
              typeof ev.id === "string" &&
              !ev.id.startsWith("demo-") &&
              typeof ev.date === "string"
          )
        );
      }
    } catch {
      setCalendarEvents([]);
    }
  }, []);

  useEffect(() => {
    loadLocalCalendar();
  }, [loadLocalCalendar]);

  // Seed shared section caches from SSR props so navigating to Posts / Chat is instant
  useEffect(() => {
    setCachedSocialPosts(initialSocialPosts);
    if (initialClients.length > 0) {
      setCachedClients(
        initialClients.map((c) => ({
          id: c.id,
          name: c.name,
          contact_email: c.contact_email,
          phone: c.phone,
        }))
      );
    }
  }, [initialSocialPosts, initialClients]);

  // Sync own avatar from shared messaging store when accounts update
  useEffect(() => {
    if (!profile.phone || isRecentLocalAvatarMutation()) return;
    if (messaging.accounts.length === 0) return;
    const selfAcc =
      messaging.accounts.find(
        (a) => phonesMatch(a.phone, profile.phone) && a.role === profile.role
      ) ?? messaging.accounts.find((a) => phonesMatch(a.phone, profile.phone));
    if (selfAcc) {
      const nextAvatar = selfAcc.avatarUrl?.trim() || undefined;
      setManagerAvatarResolved(profile.id, nextAvatar);
      setProfile((prev) =>
        prev.avatarUrl === nextAvatar ? prev : { ...prev, avatarUrl: nextAvatar }
      );
    }
    setAvatarResolved(true);
  }, [profile.id, profile.phone, profile.role, messaging.accounts]);

  // Background live sync for accounts (if no phone), social posts, and notifications
  const fetchLiveData = useCallback(
    async (skipInitialPosts = false, forceNotifications = false) => {
      const tasks: Promise<void>[] = [];

      if (!profile.phone) {
        tasks.push(
          fetch("/api/messaging/accounts")
            .then((res) => (res.ok ? res.json() : null))
            .then((data: { accounts?: SharedAccount[] } | null) => {
              if (Array.isArray(data?.accounts)) {
                setFallbackAccounts(data.accounts);
              }
            })
            .catch(() => {})
            .finally(() => {
              setFallbackLoaded(true);
              setAvatarResolved(true);
            })
        );
      }

      if (!skipInitialPosts) {
        tasks.push(
          fetchSocialPostsCached(false)
            .then((posts) => {
              if (Array.isArray(posts)) {
                setSocialPosts(posts);
              }
            })
            .catch(() => {})
        );
      }

      if (isManager) {
        tasks.push(
          fetchSecurityNotificationsCached(forceNotifications)
            .then((data) => {
              if (!data) return;
              setManagerNotifications(data.notifications);
              setManagerNotifUnreadCount(data.unreadCount);
            })
            .catch(() => {})
            .finally(() => setNotificationsLoaded(true))
        );
      }

      await Promise.all(tasks);
    },
    [profile.phone, isManager]
  );

  useEffect(() => {
    void fetchLiveData(true, false);
    const timer = setInterval(() => {
      if (document.visibilityState !== "hidden") {
        void fetchLiveData(false, false);
      }
    }, 15_000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchLiveData(false, false);
        loadLocalCalendar();
      }
    };
    const onSecurityUpdated = () => {
      void fetchLiveData(true, true);
    };
    const onStorage = (ev: StorageEvent) => {
      if (!ev.key || ev.key === CALENDAR_STORAGE_KEY) {
        loadLocalCalendar();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener(
      "okclient-security-notifications-updated",
      onSecurityUpdated
    );
    window.addEventListener("storage", onStorage);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener(
        "okclient-security-notifications-updated",
        onSecurityUpdated
      );
      window.removeEventListener("storage", onStorage);
    };
  }, [fetchLiveData, loadLocalCalendar]);

  // Derived Chat Preview Threads & Unread Counts
  const { chatThreads, totalUnreadMessages } = useMemo(() => {
    if (!profile.phone) {
      return {
        chatThreads: [] as ChatPreviewThread[],
        totalUnreadMessages: 0,
      };
    }

    const byPeer = new Map<string, SharedMessage[]>();
    for (const m of messages) {
      const peerPhone = phonesMatch(m.fromPhone, profile.phone)
        ? m.toPhone
        : m.fromPhone;
      if (!peerPhone || phonesMatch(peerPhone, profile.phone)) continue;

      const existingKey = Array.from(byPeer.keys()).find((k) =>
        phonesMatch(k, peerPhone)
      );
      const key = existingKey ?? peerPhone;
      const arr = byPeer.get(key) ?? [];
      arr.push(m);
      byPeer.set(key, arr);
    }

    const threads: ChatPreviewThread[] = [];
    let unreadTotal = 0;

    for (const [peerPhone, msgs] of byPeer.entries()) {
      const sorted = [...msgs].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      const latest = sorted[0];
      const cursor = readCursors.find((c) => phonesMatch(c.peerPhone, peerPhone));

      const unreadCount = sorted.filter(
        (m) =>
          !phonesMatch(m.fromPhone, profile.phone) &&
          (!cursor || m.createdAt > cursor.lastReadAt)
      ).length;
      unreadTotal += unreadCount;

      const alias = aliases.find((a) => phonesMatch(a.contactPhone, peerPhone));
      const matchedClient = initialClients.find(
        (c) => c.phone && phonesMatch(c.phone, peerPhone)
      );
      const matchedAcc =
        accounts.find(
          (acc) => phonesMatch(acc.phone, peerPhone) && acc.role === "client"
        ) ?? accounts.find((acc) => phonesMatch(acc.phone, peerPhone));

      const latestIncomingRole = sorted.find(
        (m) => !phonesMatch(m.fromPhone, profile.phone)
      )?.senderRole;

      const identity = resolveChatContactIdentity({
        phone: peerPhone,
        aliasName: alias?.customName,
        savedClientName: matchedClient?.name,
        account: matchedAcc,
        fallbackRole: latestIncomingRole,
      });

      threads.push({
        phone: peerPhone,
        displayName: identity.displayName,
        isSavedContact: identity.isSavedContact,
        usernameLabel: identity.usernameLabel,
        avatarSeed: identity.avatarSeed,
        avatarFallback: identity.avatarFallback,
        role: identity.role,
        roleLabel: identity.roleLabel,
        avatarUrl: matchedAcc?.avatarUrl,
        online: isAccountOnline(matchedAcc?.lastSeenAt),
        unreadCount,
        lastPreview: getMessagePreview(latest),
        lastTimeLabel: latest.timeLabel,
        lastCreatedAt: latest.createdAt,
      });
    }

    threads.sort((a, b) => {
      if (a.unreadCount > 0 && b.unreadCount === 0) return -1;
      if (b.unreadCount > 0 && a.unreadCount === 0) return 1;
      return b.lastCreatedAt.localeCompare(a.lastCreatedAt);
    });

    return {
      chatThreads: threads,
      totalUnreadMessages: unreadTotal,
    };
  }, [profile.phone, messages, readCursors, aliases, accounts, initialClients]);

  // Derived Post & Approval Counters
  const postStats = useMemo(() => {
    let bozze = 0;
    let pronti = 0;
    let inviati = 0;
    for (const p of socialPosts) {
      if (p.status === "bozza") bozze += 1;
      else if (p.status === "pronto") pronti += 1;
      else if (p.status === "inviato") inviati += 1;
    }

    let pendingApprovals = 0;
    let approvedApprovals = 0;
    let rejectedApprovals = 0;
    let changesRequested = 0;
    for (const client of initialClients) {
      pendingApprovals += client.counts.pending;
      approvedApprovals += client.counts.approved;
      rejectedApprovals += client.counts.rejected ?? 0;
      changesRequested += client.counts.changes_requested;
    }

    return {
      totalSocial: socialPosts.length,
      bozze,
      pronti,
      inviati,
      pendingApprovals,
      approvedApprovals,
      rejectedApprovals,
      changesRequested,
    };
  }, [socialPosts, initialClients]);

  // Approval items needing manager attention (changes_requested & rejected first, then pending)
  const attentionApprovals = useMemo(() => {
    const priority = (s: DashboardClientApprovalItem["status"]) => {
      if (s === "changes_requested") return 0;
      if (s === "rejected") return 1;
      if (s === "pending") return 2;
      return 3;
    };
    return [...initialApprovalItems]
      .filter((item) => item.status !== "approved")
      .sort((a, b) => {
        const pDiff = priority(a.status) - priority(b.status);
        if (pDiff !== 0) return pDiff;
        return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
      })
      .slice(0, 12);
  }, [initialApprovalItems]);

  // Clients prioritized by attention needed
  const previewClients = useMemo(() => {
    return [...initialClients]
      .sort((a, b) => {
        const aScore =
          a.counts.changes_requested * 3 +
          (a.counts.rejected ?? 0) * 3 +
          a.counts.pending * 2;
        const bScore =
          b.counts.changes_requested * 3 +
          (b.counts.rejected ?? 0) * 3 +
          b.counts.pending * 2;
        return bScore - aScore;
      })
      .slice(0, 12);
  }, [initialClients]);

  // Upcoming Calendar Items (real local events + real scheduled social posts + scheduled client posts)
  const upcomingAgenda = useMemo<UpcomingAgendaItem[]>(() => {
    if (!todayKey) return [];
    const items: UpcomingAgendaItem[] = [];
    const seenScheduledKeys = new Set<string>();

    for (const ev of calendarEvents) {
      if (ev.date < todayKey) continue;
      items.push({
        id: `ev-${ev.id}`,
        kind: "event",
        dotColor: CALENDAR_CATEGORY_DOTS[ev.category] ?? "bg-sky-300",
        title: ev.title,
        dateKey: ev.date,
        timeLabel: `${ev.startTime}–${ev.endTime}`,
        subtitle: ev.clientName,
        notes: ev.notes,
        badgeLabel: CALENDAR_CATEGORY_LABELS[ev.category],
        badgeClass: CALENDAR_CATEGORY_STYLES[ev.category],
        href: "/dashboard/calendar",
      });
    }

    for (const post of socialPosts) {
      if (!post.scheduledAt) continue;
      const d = new Date(post.scheduledAt);
      if (Number.isNaN(d.getTime())) continue;
      const dateKey = formatDateKey(d);
      if (dateKey < todayKey) continue;
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      const timeLabel = `${hh}:${mm}`;
      const platMeta = PLATFORM_META[post.platform] ?? PLATFORM_META.instagram;
      seenScheduledKeys.add(
        `${dateKey}|${timeLabel}|${post.caption.trim().slice(0, 40).toLowerCase()}`
      );
      items.push({
        id: `post-${post.id}`,
        kind: "post",
        dotColor: "bg-fuchsia-300",
        title: post.title.trim() || "Post programmato",
        dateKey,
        timeLabel,
        subtitle: platMeta.label,
        notes: post.caption.trim() || undefined,
        badgeLabel: platMeta.shortLabel,
        badgeClass: platMeta.badgeClass,
        href: "/dashboard/posts",
      });
    }

    for (const item of initialApprovalItems) {
      if (!item.scheduledDate) continue;
      const d = new Date(item.scheduledDate);
      if (Number.isNaN(d.getTime())) continue;
      const dateKey = formatDateKey(d);
      if (dateKey < todayKey) continue;
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      const timeLabel = `${hh}:${mm}`;
      const dedupeKey = `${dateKey}|${timeLabel}|${item.caption
        .trim()
        .slice(0, 40)
        .toLowerCase()}`;
      if (seenScheduledKeys.has(dedupeKey)) continue;
      items.push({
        id: `appr-${item.id}`,
        kind: "approval",
        dotColor: "bg-indigo-300",
        title: item.caption.trim() || `Post per ${item.clientName}`,
        dateKey,
        timeLabel,
        subtitle: `${item.clientName} · ${item.channel}`,
        badgeLabel: "Post cliente",
        badgeClass: "border-indigo-200/75 bg-indigo-500/38 text-white",
        href: "/dashboard/clients",
      });
    }

    items.sort((a, b) => {
      const dateCmp = a.dateKey.localeCompare(b.dateKey);
      if (dateCmp !== 0) return dateCmp;
      return a.timeLabel.localeCompare(b.timeLabel);
    });

    return items;
  }, [calendarEvents, socialPosts, initialApprovalItems, todayKey]);

  // Real 7-day strip starting from today with real event indicators
  const weekDays = useMemo<CalendarStripDay[]>(() => {
    if (!todayKey) return [];
    const [y, m, d] = todayKey.split("-").map(Number);
    const base = new Date(y, (m || 1) - 1, d || 1);
    const byDate = new Map<string, UpcomingAgendaItem[]>();
    for (const item of upcomingAgenda) {
      const list = byDate.get(item.dateKey) ?? [];
      list.push(item);
      byDate.set(item.dateKey, list);
    }

    return Array.from({ length: 7 }, (_, offset) => {
      const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
      const dateKey = formatDateKey(dt);
      const dayItems = byDate.get(dateKey) ?? [];
      return {
        dateKey,
        weekdayShort: WEEKDAYS_SHORT_IT[dt.getDay()] ?? "",
        dayNum: dt.getDate(),
        monthShort: MONTHS_SHORT_IT[dt.getMonth()] ?? "",
        isToday: offset === 0,
        count: dayItems.length,
        dotColors: dayItems.slice(0, 3).map((i) => i.dotColor),
      };
    });
  }, [todayKey, upcomingAgenda]);

  const displayedAgenda = useMemo(() => {
    if (!selectedCalendarDate) return upcomingAgenda;
    return upcomingAgenda.filter((item) => item.dateKey === selectedCalendarDate);
  }, [upcomingAgenda, selectedCalendarDate]);

  // Security alerts (for optional urgent bar) + Unified real Notifications preview list
  const securityNotifications = useMemo(
    () =>
      managerNotifications.filter(
        (n): n is CachedSecurityNotification => n.type === "account_blocked"
      ),
    [managerNotifications]
  );

  const securityUnreadCount = useMemo(
    () => securityNotifications.filter((n) => !n.read).length,
    [securityNotifications]
  );

  const latestUnreadSecurityAlert = useMemo(() => {
    if (!isManager || securityUnreadCount === 0) return null;
    return (
      securityNotifications.find((n) => !n.read) ??
      securityNotifications[0] ??
      null
    );
  }, [isManager, securityUnreadCount, securityNotifications]);

  const dashboardNotifications = useMemo<DashboardNotificationPreview[]>(() => {
    const list: DashboardNotificationPreview[] = [];

    if (isManager) {
      for (const notif of managerNotifications) {
        if (notif.type === "post_review") {
          const platMeta =
            PLATFORM_META[notif.platform as SocialPlatform] ??
            PLATFORM_META.instagram;
          const statusTone =
            notif.reviewStatus === "approved"
              ? "approved"
              : notif.reviewStatus === "rejected"
                ? "rejected"
                : "changes";
          const badgeLabel =
            notif.reviewStatus === "approved"
              ? "Approvato"
              : notif.reviewStatus === "rejected"
                ? "Rifiutato"
                : "Modifiche";
          const badgeClass =
            notif.reviewStatus === "approved"
              ? "border-emerald-200/75 bg-emerald-500/38 text-white"
              : notif.reviewStatus === "rejected"
                ? "border-rose-200/75 bg-rose-500/42 text-white"
                : "border-amber-200/75 bg-amber-500/38 text-white";

          list.push({
            id: `review-${notif.id}`,
            kind: "post_review",
            statusTone,
            badgeLabel,
            badgeClass,
            title: `${notif.clientName} · ${notif.postTitle}`,
            subtitle: platMeta.label,
            body: notif.feedback
              ? `Nota: ${notif.feedback}`
              : notif.reviewStatus === "approved"
                ? "Il cliente ha approvato il post."
                : notif.reviewStatus === "rejected"
                  ? "Il cliente ha rifiutato il post."
                  : "Il cliente ha richiesto modifiche.",
            timeLabel: formatDateTimeIt(notif.createdAt),
            unread: !notif.read,
            sortAt: notif.createdAt,
            href: "/dashboard/notifications",
          });
        } else if (notif.type === "account_blocked") {
          list.push({
            id: `sec-${notif.id}`,
            kind: "security",
            statusTone: "security",
            badgeLabel: "Sicurezza",
            badgeClass: "border-red-200/80 bg-red-500/45 text-white",
            title: `@${notif.blockedUsername}`,
            subtitle: notif.blockedRole === "manager" ? "Manager" : "Cliente",
            body: notif.reason || "Account bloccato per sicurezza.",
            timeLabel: formatDateTimeIt(notif.blockedAt || notif.createdAt),
            unread: !notif.read,
            sortAt: notif.createdAt,
            href: "/dashboard/notifications",
          });
        }
      }
    }

    for (const thread of chatThreads) {
      if (thread.unreadCount <= 0) continue;
      list.push({
        id: `chat-${thread.phone}`,
        kind: "chat",
        statusTone: "chat",
        badgeLabel:
          thread.unreadCount === 1
            ? "1 messaggio"
            : `${thread.unreadCount > 99 ? "99+" : thread.unreadCount} messaggi`,
        badgeClass: "border-sky-200/75 bg-sky-500/38 text-white",
        title: thread.displayName,
        subtitle: thread.roleLabel,
        body: thread.lastPreview,
        timeLabel: thread.lastTimeLabel,
        unread: true,
        sortAt: thread.lastCreatedAt,
        href: `/dashboard/chat?phone=${encodeURIComponent(thread.phone)}`,
      });
    }

    list.sort((a, b) => {
      if (a.unread && !b.unread) return -1;
      if (!a.unread && b.unread) return 1;
      return b.sortAt.localeCompare(a.sortAt);
    });

    return list.slice(0, 12);
  }, [isManager, managerNotifications, chatThreads]);

  const totalUnreadNotifications =
    (isManager ? managerNotifUnreadCount : 0) + totalUnreadMessages;

  const subscriptionPill = formatSubscriptionPill(
    profile.subscriptionStatus,
    profile.trialEndsAt
  );

  const activePostView: "posts" | "approvals" =
    attentionApprovals.length === 0 ? "posts" : postView;

  const totalPendingReviews =
    postStats.pendingApprovals +
    postStats.changesRequested +
    postStats.rejectedApprovals;

  async function handleCopyReviewLink(clientId: string, publicToken: string) {
    try {
      const url = `${window.location.origin}/review/${publicToken}`;
      await navigator.clipboard.writeText(url);
      setCopiedClientId(clientId);
      setTimeout(() => {
        setCopiedClientId((prev) => (prev === clientId ? null : prev));
      }, 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-1.5 md:gap-2.5 overflow-hidden">
      {/* 1. Header Bar: Saluto, Stato essenziale e Azione Rapida (nessun pulsante ricarica) */}
      <GlassCard
        intensity="strong"
        className="shrink-0 mr-14 md:mr-0 rounded-2xl md:rounded-3xl px-3 py-1.5 md:px-4 md:py-2 flex items-center justify-between gap-2 md:gap-3"
      >
        <div className="flex items-center gap-2 md:gap-3 min-w-0 flex-1">
          <ProfileAvatar
            name={profile.name || "Account"}
            avatarUrl={profile.avatarUrl}
            size="sm"
            online
            fallback="M"
            cacheScope={profile.id}
            loading={!avatarResolved && !profile.avatarUrl}
            previewable
            className="md:h-10 md:w-10"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="truncate text-xs sm:text-sm md:text-base font-bold tracking-tight text-white">
                Ciao, {profile.name}
              </h1>
              <span
                className={`hidden sm:inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  isManager
                    ? "border-sky-200/65 bg-sky-500/30 text-white"
                    : "border-emerald-200/65 bg-emerald-500/30 text-white"
                }`}
              >
                {isManager ? "Manager" : "Cliente"}
              </span>
              {subscriptionPill && (
                <span
                  className={`hidden md:inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${subscriptionPill.className}`}
                >
                  {subscriptionPill.label}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] md:text-xs text-white/85 min-w-0">
              {!profile.phone ? (
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1 truncate text-amber-100 hover:text-white transition-colors"
                >
                  <Phone className="h-3 w-3 shrink-0" />
                  <span className="truncate">Aggiungi telefono per Chat</span>
                </Link>
              ) : !profile.phoneVerified ? (
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1 truncate text-amber-100 hover:text-white transition-colors"
                >
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span className="truncate sm:hidden">Verifica telefono</span>
                  <span className="hidden sm:inline truncate">
                    Verifica numero in Impostazioni
                  </span>
                </Link>
              ) : (
                <span className="truncate capitalize">
                  {todayLabel || "Panoramica operativa"}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link href="/dashboard/posts?new=1">
            <GlassButton
              variant="primary"
              size="sm"
              className="px-2.5 py-1 md:px-3.5 md:py-1.5 text-[11px] md:text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="sm:hidden">Post</span>
              <span className="hidden sm:inline">Nuovo post</span>
            </GlassButton>
          </Link>
        </div>
      </GlassCard>

      {/* 2. Conditional Security Alert Bar (solo se esistono avvisi sicurezza non letti) */}
      {isManager &&
        notificationsLoaded &&
        securityUnreadCount > 0 &&
        latestUnreadSecurityAlert && (
          <Link
            href="/dashboard/notifications"
            className="shrink-0 flex items-center justify-between gap-2 rounded-xl md:rounded-2xl border border-red-300/80 bg-red-600/35 px-3 py-1.5 text-[11px] md:text-xs text-white backdrop-blur-xl hover:bg-red-600/45 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="h-3.5 w-3.5 md:h-4 md:w-4 shrink-0 text-red-100" />
              <p className="truncate">
                <span className="font-bold">Sicurezza:</span>{" "}
                <span className="font-semibold">
                  @{latestUnreadSecurityAlert.blockedUsername}
                </span>{" "}
                <span className="text-white/90">
                  (
                  {latestUnreadSecurityAlert.blockedRole === "manager"
                    ? "Manager"
                    : "Cliente"}{" "}
                  · {formatDateTimeIt(latestUnreadSecurityAlert.blockedAt)})
                </span>
                {securityUnreadCount > 1 && (
                  <span className="ml-1.5 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    +{securityUnreadCount - 1}
                  </span>
                )}
              </p>
            </div>
            <span className="shrink-0 inline-flex items-center gap-1 font-semibold text-white">
              <span className="hidden sm:inline">Gestisci</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        )}

      {/* 3. Main Bento Grid: 5 pannelli reali completi in 1 pagina senza scroll verticale, solo rail orizzontali */}
      <div
        data-dashboard-panels-grid="5"
        className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.35fr)] gap-1.5 md:grid-cols-12 md:grid-rows-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.18fr)] md:gap-2.5"
      >
        {/* PANEL 1 (Row 1 Left): Chat non lette & Recenti */}
        <GlassCard
          intensity="medium"
          data-dashboard-panel="chat"
          className="min-h-0 min-w-0 overflow-hidden rounded-2xl md:rounded-3xl p-2 md:p-3 flex flex-col md:col-span-7"
        >
          <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/25 pb-1.5 mb-1.5 md:pb-2 md:mb-2">
            <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
              <span className="flex h-6 w-6 md:h-7 md:w-7 shrink-0 items-center justify-center rounded-lg md:rounded-xl border border-white/50 bg-white/18 text-white">
                <MessageCircle className="h-3.5 w-3.5 md:h-4 md:w-4" />
              </span>
              <h2 className="truncate text-xs md:text-sm font-bold text-white">
                Chat &amp; non letti
              </h2>
              {totalUnreadMessages > 0 ? (
                <span className="inline-flex h-4.5 md:h-5 min-w-4.5 md:min-w-5 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-rose-500 px-1.5 text-[10px] md:text-[11px] font-bold text-white tabular-nums">
                  {totalUnreadMessages > 99 ? "99+" : totalUnreadMessages}
                </span>
              ) : chatThreads.length > 0 ? (
                <span className="inline-flex shrink-0 items-center justify-center rounded-full border border-white/45 bg-white/16 px-2 py-0.5 text-[10px] md:text-[11px] font-semibold text-white tabular-nums">
                  {chatThreads.length}
                </span>
              ) : null}
            </div>
            <Link
              href="/dashboard/chat"
              className="shrink-0 inline-flex items-center gap-1 rounded-full border border-white/50 bg-white/16 px-2.5 py-0.5 md:px-3 md:py-1 text-[11px] md:text-xs font-semibold text-white hover:bg-white/28 transition-colors"
            >
              <span>Apri</span>
              <ArrowRight className="h-3 w-3 md:h-3.5 md:w-3.5" />
            </Link>
          </div>

          <DashboardHorizontalRail
            panelKey="chat"
            ariaLabel="Chat e messaggi non letti"
          >
            {!profile.phone ? (
              <div className="flex h-full min-h-0 w-full items-center justify-between gap-2.5 rounded-xl md:rounded-2xl border border-white/35 bg-white/16 px-3 py-2">
                <p className="truncate text-[11px] md:text-xs text-white/90">
                  Configura il numero di telefono per ricevere i messaggi in tempo
                  reale.
                </p>
                <Link href="/settings" className="shrink-0">
                  <GlassButton
                    variant="primary"
                    size="sm"
                    className="py-1 text-[11px] md:text-xs"
                  >
                    Configura
                  </GlassButton>
                </Link>
              </div>
            ) : !messagingLoaded ? (
              <>
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="snap-start shrink-0 w-[210px] sm:w-[235px] md:w-[250px] h-full min-h-0 flex flex-col justify-between rounded-xl md:rounded-2xl border border-white/25 bg-white/16 p-2 md:p-3 animate-pulse"
                  >
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 md:h-8 md:w-8 rounded-full bg-white/20 shrink-0" />
                      <div className="flex-1 space-y-1 min-w-0">
                        <div className="h-2.5 w-20 rounded bg-white/20" />
                        <div className="h-2 w-14 rounded bg-white/15" />
                      </div>
                    </div>
                    <div className="h-2.5 w-36 max-w-full rounded bg-white/15" />
                  </div>
                ))}
              </>
            ) : chatThreads.length === 0 ? (
              <div className="flex h-full min-h-0 w-full items-center justify-between gap-2.5 rounded-xl md:rounded-2xl border border-white/35 bg-white/16 px-3 py-2">
                <p className="truncate text-[11px] md:text-xs text-white/90">
                  Nessuna conversazione ancora avviata.
                </p>
                <Link href="/dashboard/chat" className="shrink-0">
                  <GlassButton
                    variant="secondary"
                    size="sm"
                    className="py-1 text-[11px] md:text-xs"
                  >
                    Inizia chat
                  </GlassButton>
                </Link>
              </div>
            ) : (
              <>
                {chatThreads.slice(0, 12).map((thread) => (
                  <Link
                    key={thread.phone}
                    href={`/dashboard/chat?phone=${encodeURIComponent(
                      thread.phone
                    )}`}
                    className={`group snap-start shrink-0 w-[215px] sm:w-[240px] md:w-[255px] h-full min-h-0 flex flex-col justify-between gap-1 md:gap-2 rounded-xl md:rounded-2xl border p-2 md:p-3 overflow-hidden transition-all ${
                      thread.unreadCount > 0
                        ? "border-white/65 bg-white/16 hover:bg-white/26"
                        : "border-white/38 bg-white/16 hover:bg-white/26"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ProfileAvatar
                        name={thread.avatarSeed}
                        avatarUrl={thread.avatarUrl}
                        size="sm"
                        online={thread.online}
                        fallback={thread.avatarFallback}
                        cacheScope={profile.id}
                        className="shrink-0 h-7 w-7 md:h-9 md:w-9"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5 min-w-0">
                          <p className="truncate text-xs md:text-sm font-semibold text-white">
                            {thread.displayName}
                          </p>
                          <span className="shrink-0 text-[10px] md:text-[11px] font-medium text-white/80 tabular-nums">
                            {thread.lastTimeLabel}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 min-w-0">
                          <span
                            className={`inline-flex shrink-0 rounded-full border px-1.5 py-px text-[9px] md:text-[10px] font-semibold leading-none ${
                              thread.role === "manager"
                                ? "border-sky-200/65 bg-sky-500/32 text-white"
                                : thread.role === "client"
                                  ? "border-emerald-200/65 bg-emerald-500/32 text-white"
                                  : "border-white/40 bg-white/14 text-white/90"
                            }`}
                          >
                            {thread.roleLabel}
                          </span>
                          {!thread.isSavedContact && (
                            <span className="truncate text-[10px] md:text-[11px] font-medium text-sky-100">
                              {thread.usernameLabel ?? "Username n/d"}
                            </span>
                          )}
                          {thread.unreadCount > 0 && (
                            <span className="ml-auto shrink-0 inline-flex h-4.5 min-w-4.5 items-center justify-center whitespace-nowrap rounded-full bg-rose-500 px-1 text-[9px] md:text-[10px] font-bold text-white tabular-nums">
                              {thread.unreadCount > 99
                                ? "99+"
                                : thread.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <p className="line-clamp-1 md:line-clamp-2 text-[11px] md:text-xs text-white/90 leading-snug">
                      {thread.lastPreview}
                    </p>

                    <div className="hidden md:flex items-center justify-between gap-2 border-t border-white/20 pt-1.5 text-[11px] font-medium text-white/85">
                      <span className="truncate">
                        {thread.online ? "Online ora" : "Apri conversazione"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-white/75 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </Link>
                ))}
              </>
            )}
          </DashboardHorizontalRail>
        </GlassCard>

        {/* PANEL 2 (Row 1 Right): Clienti (con conteggio clienti integrato nel riquadro) */}
        <GlassCard
          intensity="medium"
          data-dashboard-panel="clients"
          className="min-h-0 min-w-0 overflow-hidden rounded-2xl md:rounded-3xl p-2 md:p-3 flex flex-col md:col-span-5"
        >
          <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/25 pb-1.5 mb-1.5 md:pb-2 md:mb-2">
            <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
              <span className="flex h-6 w-6 md:h-7 md:w-7 shrink-0 items-center justify-center rounded-lg md:rounded-xl border border-white/50 bg-white/18 text-white">
                <Users className="h-3.5 w-3.5 md:h-4 md:w-4" />
              </span>
              <h2 className="truncate text-xs md:text-sm font-bold text-white">
                Clienti
              </h2>
              <span
                data-clients-total-count={initialClients.length}
                className="inline-flex shrink-0 items-center justify-center rounded-full border border-white/55 bg-white/16 px-2 py-0.5 text-[10px] md:text-xs font-bold text-white tabular-nums"
              >
                {initialClients.length}
              </span>
              {totalPendingReviews > 0 ? (
                <span className="hidden sm:inline-flex shrink-0 rounded-full border border-amber-200/70 bg-amber-500/35 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {totalPendingReviews} da rivedere
                </span>
              ) : postStats.approvedApprovals > 0 ? (
                <span className="hidden sm:inline-flex shrink-0 rounded-full border border-emerald-200/65 bg-emerald-500/32 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {postStats.approvedApprovals} approvati
                </span>
              ) : null}
            </div>
            <Link
              href="/dashboard/clients"
              className="shrink-0 inline-flex items-center gap-1 rounded-full border border-white/50 bg-white/16 px-2.5 py-0.5 md:px-3 md:py-1 text-[11px] md:text-xs font-semibold text-white hover:bg-white/28 transition-colors"
            >
              <span>Gestisci</span>
              <ArrowRight className="h-3 w-3 md:h-3.5 md:w-3.5" />
            </Link>
          </div>

          <DashboardHorizontalRail
            panelKey="clients"
            ariaLabel="Elenco clienti"
          >
            {previewClients.length === 0 ? (
              <div className="flex h-full min-h-0 w-full items-center justify-between gap-2.5 rounded-xl md:rounded-2xl border border-white/35 bg-white/16 px-3 py-2">
                <p className="truncate text-[11px] md:text-xs text-white/90">
                  Nessun cliente aggiunto.
                </p>
                <Link href="/dashboard/clients" className="shrink-0">
                  <GlassButton
                    variant="secondary"
                    size="sm"
                    className="py-1 text-[11px] md:text-xs"
                  >
                    Aggiungi
                  </GlassButton>
                </Link>
              </div>
            ) : (
              <>
                {previewClients.map((client) => {
                  const matchedAccount = client.phone
                    ? accounts.find((acc) =>
                        phonesMatch(acc.phone, client.phone ?? "")
                      ) ?? null
                    : null;
                  const isCopied = copiedClientId === client.id;

                  return (
                    <div
                      key={client.id}
                      className="snap-start shrink-0 w-[205px] sm:w-[225px] md:w-[235px] h-full min-h-0 flex flex-col justify-between gap-1 md:gap-2 rounded-xl md:rounded-2xl border border-white/38 bg-white/16 hover:bg-white/26 transition-colors p-2 md:p-3 overflow-hidden"
                    >
                      <div className="min-w-0 space-y-0.5 md:space-y-1">
                        <div className="flex items-center justify-between gap-1.5 min-w-0">
                          <Link
                            href="/dashboard/clients"
                            className="truncate text-xs md:text-sm font-semibold text-white hover:underline"
                          >
                            {client.name}
                          </Link>
                          {client.phone && messagingLoaded && (
                            <span
                              className={`shrink-0 rounded-full border px-1.5 py-px text-[9px] md:text-[10px] font-semibold leading-none ${
                                matchedAccount
                                  ? matchedAccount.role === "manager"
                                    ? "border-sky-200/65 bg-sky-500/32 text-white"
                                    : "border-emerald-200/65 bg-emerald-500/32 text-white"
                                  : "border-amber-200/65 bg-amber-500/34 text-white"
                              }`}
                            >
                              {matchedAccount
                                ? matchedAccount.role === "manager"
                                  ? "Manager"
                                  : "Attivo"
                                : "Invita"}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] md:text-xs text-white/85">
                          {client.contact_email || client.phone || "—"}
                        </p>
                        <div className="hidden md:flex flex-wrap items-center gap-1 pt-0.5">
                          {client.counts.changes_requested > 0 && (
                            <span className="rounded-full border border-rose-200/65 bg-rose-500/38 px-2 py-0.5 text-[10px] font-semibold text-white">
                              {client.counts.changes_requested} modifiche
                            </span>
                          )}
                          {client.counts.pending > 0 && (
                            <span className="rounded-full border border-amber-200/65 bg-amber-500/35 px-2 py-0.5 text-[10px] font-semibold text-white">
                              {client.counts.pending} in attesa
                            </span>
                          )}
                          {client.counts.changes_requested === 0 &&
                            client.counts.pending === 0 && (
                              <span className="rounded-full border border-emerald-200/60 bg-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-white">
                                {client.counts.approved} approvati
                              </span>
                            )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-white/20 pt-1 md:pt-1.5">
                        <Link
                          href="/dashboard/clients"
                          className="inline-flex items-center gap-1 text-[11px] md:text-xs font-medium text-white/85 hover:text-white transition-colors"
                        >
                          <span>Dettagli</span>
                          <ArrowRight className="h-3 w-3 md:h-3.5 md:w-3.5" />
                        </Link>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyReviewLink(
                                client.id,
                                client.public_token
                              )
                            }
                            title="Copia link revisione"
                            aria-label={`Copia link revisione per ${client.name}`}
                            className="inline-flex h-6 w-6 md:h-7 md:w-7 items-center justify-center rounded-lg md:rounded-xl border border-white/50 bg-white/16 text-white hover:bg-white/28 transition-colors cursor-pointer"
                          >
                            {isCopied ? (
                              <Check className="h-3 w-3 md:h-3.5 md:w-3.5 text-emerald-200" />
                            ) : (
                              <Copy className="h-3 w-3 md:h-3.5 md:w-3.5" />
                            )}
                          </button>
                          {client.phone && matchedAccount && (
                            <Link
                              href={`/dashboard/chat?phone=${encodeURIComponent(
                                client.phone
                              )}`}
                              title={`Chat con ${client.name}`}
                              aria-label={`Apri chat con ${client.name}`}
                              className="inline-flex h-6 w-6 md:h-7 md:w-7 items-center justify-center rounded-lg md:rounded-xl border border-white/60 bg-white/20 text-white hover:bg-white/32 transition-colors"
                            >
                              <MessageCircle className="h-3 w-3 md:h-3.5 md:w-3.5" />
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </DashboardHorizontalRail>
        </GlassCard>

        {/* PANEL 3 (Row 2 Left): Post & Approvazioni (con conteggio post integrato nel riquadro) */}
        <GlassCard
          intensity="medium"
          data-dashboard-panel="posts"
          className="min-h-0 min-w-0 overflow-hidden rounded-2xl md:rounded-3xl p-2 md:p-3 flex flex-col md:col-span-7"
        >
          <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/25 pb-1.5 mb-1.5 md:pb-2 md:mb-2">
            <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
              <span className="flex h-6 w-6 md:h-7 md:w-7 shrink-0 items-center justify-center rounded-lg md:rounded-xl border border-white/50 bg-white/18 text-white">
                <ImagePlus className="h-3.5 w-3.5 md:h-4 md:w-4" />
              </span>
              <h2 className="truncate text-xs md:text-sm font-bold text-white">
                Post &amp; approvazioni
              </h2>
              <span
                data-posts-total-count={postStats.totalSocial}
                className="inline-flex shrink-0 items-center justify-center rounded-full border border-sky-200/85 bg-sky-500/55 px-2.5 py-0.5 text-[11px] md:text-xs font-extrabold text-white tabular-nums shadow-sm"
              >
                {postStats.totalSocial} post
              </span>
              <span className="hidden lg:inline-flex shrink-0 items-center rounded-full border border-white/35 bg-white/16 px-2 py-0.5 text-[10px] font-medium text-white/90">
                {postStats.bozze} bozze · {postStats.pronti} pronti ·{" "}
                {postStats.inviati} inviati
              </span>
              {attentionApprovals.length > 0 && (
                <div className="hidden sm:inline-flex shrink-0 items-center rounded-full border border-white/45 bg-white/16 p-0.5 text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setPostView("posts")}
                    className={`rounded-full px-2 py-0.5 transition-colors cursor-pointer ${
                      activePostView === "posts"
                        ? "bg-white/28 text-white"
                        : "text-white/80 hover:text-white"
                    }`}
                  >
                    Post ({socialPosts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPostView("approvals")}
                    className={`rounded-full px-2 py-0.5 transition-colors cursor-pointer ${
                      activePostView === "approvals"
                        ? "bg-white/28 text-white"
                        : "text-white/80 hover:text-white"
                    }`}
                  >
                    Revisioni ({attentionApprovals.length})
                  </button>
                </div>
              )}
            </div>
            <Link
              href={
                activePostView === "approvals"
                  ? "/dashboard/clients"
                  : "/dashboard/posts"
              }
              className="shrink-0 inline-flex items-center gap-1 rounded-full border border-white/50 bg-white/16 px-2.5 py-0.5 md:px-3 md:py-1 text-[11px] md:text-xs font-semibold text-white hover:bg-white/28 transition-colors"
            >
              <span>Tutti</span>
              <ArrowRight className="h-3 w-3 md:h-3.5 md:w-3.5" />
            </Link>
          </div>

          <DashboardHorizontalRail
            panelKey="posts"
            ariaLabel="Post e approvazioni"
          >
            {activePostView === "approvals" ? (
              <>
                {attentionApprovals.map((item) => (
                  <Link
                    key={item.id}
                    href="/dashboard/clients"
                    className="group snap-start shrink-0 w-[215px] sm:w-[240px] md:w-[255px] h-full min-h-0 flex flex-col justify-between gap-1 md:gap-2 rounded-xl md:rounded-2xl border border-white/38 bg-white/16 hover:bg-white/26 transition-colors p-2 md:p-3 overflow-hidden"
                  >
                    <div className="flex items-start justify-between gap-1.5 min-w-0">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs md:text-sm font-semibold text-white">
                          {item.clientName}
                        </p>
                        <p className="truncate text-[10px] uppercase tracking-wide text-white/80">
                          {item.channel}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-1.5 py-px text-[9px] md:text-[10px] font-semibold ${
                          item.status === "rejected"
                            ? "border-rose-200/75 bg-rose-500/42 text-white"
                            : item.status === "changes_requested"
                              ? "border-amber-200/75 bg-amber-500/38 text-white"
                              : "border-sky-200/75 bg-sky-500/35 text-white"
                        }`}
                      >
                        {item.status === "rejected"
                          ? "Rifiutato"
                          : item.status === "changes_requested"
                            ? "Modifiche"
                            : "In attesa"}
                      </span>
                    </div>

                    <p className="line-clamp-1 md:line-clamp-2 text-[11px] md:text-xs text-white/90 leading-snug">
                      {item.feedback
                        ? `Feedback: ${item.feedback}`
                        : item.caption || "Contenuto in revisione"}
                    </p>

                    <div className="hidden md:flex items-center justify-between gap-2 border-t border-white/20 pt-1.5 text-[11px] font-medium text-white/85">
                      <span className="truncate">
                        {item.scheduledDate
                          ? formatShortDateIt(item.scheduledDate)
                          : "Apri revisione"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-white/75 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </Link>
                ))}
              </>
            ) : socialPosts.length === 0 ? (
              <div className="flex h-full min-h-0 w-full items-center justify-between gap-2.5 rounded-xl md:rounded-2xl border border-white/35 bg-white/16 px-3 py-2">
                <p className="truncate text-[11px] md:text-xs text-white/90">
                  Nessun post in libreria. Crea la prima bozza social.
                </p>
                <Link href="/dashboard/posts?new=1" className="shrink-0">
                  <GlassButton
                    variant="primary"
                    size="sm"
                    className="py-1 text-[11px] md:text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Crea post</span>
                  </GlassButton>
                </Link>
              </div>
            ) : (
              <>
                {socialPosts.slice(0, 12).map((post) => {
                  const platformMeta =
                    PLATFORM_META[post.platform] ?? PLATFORM_META.instagram;
                  const statusMeta =
                    STATUS_META[post.status] ?? STATUS_META.bozza;
                  return (
                    <Link
                      key={post.id}
                      href="/dashboard/posts"
                      className="group snap-start shrink-0 w-[215px] sm:w-[240px] md:w-[255px] h-full min-h-0 flex flex-col justify-between gap-1 md:gap-2 rounded-xl md:rounded-2xl border border-white/40 bg-white/16 p-2 md:p-3 hover:bg-white/16 hover:border-white/65 transition-all overflow-hidden"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="h-8 w-8 md:h-11 md:w-11 shrink-0 overflow-hidden rounded-lg md:rounded-xl border border-white/45 bg-white/14 flex items-center justify-center">
                          {post.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={post.imageUrl}
                              alt={post.title || "Anteprima post"}
                              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                          ) : (
                            <span className="text-[10px] md:text-xs font-bold text-white">
                              {platformMeta.shortLabel}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <span
                              className={`shrink-0 rounded-full border px-1.5 py-px text-[9px] md:text-[10px] font-semibold leading-none ${platformMeta.badgeClass}`}
                            >
                              {platformMeta.shortLabel}
                            </span>
                            <span
                              className={`shrink-0 rounded-full border px-1.5 py-px text-[9px] md:text-[10px] font-semibold leading-none ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs md:text-sm font-semibold text-white">
                            {post.title.trim() || "Post senza titolo"}
                          </p>
                        </div>
                      </div>

                      <p className="line-clamp-1 md:line-clamp-2 text-[11px] md:text-xs text-white/90 leading-snug">
                        {post.scheduledAt
                          ? `Programmato: ${formatShortDateIt(post.scheduledAt)}`
                          : post.sharedWith.length > 0
                            ? `Condiviso con ${post.sharedWith.length} ${
                                post.sharedWith.length === 1
                                  ? "cliente"
                                  : "clienti"
                              }`
                            : post.caption.trim() || "Nessuna didascalia"}
                      </p>

                      <div className="hidden md:flex items-center justify-between gap-2 border-t border-white/20 pt-1.5 text-[11px] font-medium text-white/85">
                        <span className="truncate">{platformMeta.label}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-white/75 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                      </div>
                    </Link>
                  );
                })}
              </>
            )}
          </DashboardHorizontalRail>
        </GlassCard>

        {/* PANEL 4 (Row 2 Right): Notifiche reali (revisioni post + sicurezza + messaggi non letti) */}
        <GlassCard
          intensity="medium"
          data-dashboard-panel="notifications"
          className="min-h-0 min-w-0 overflow-hidden rounded-2xl md:rounded-3xl p-2 md:p-3 flex flex-col md:col-span-5"
        >
          <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/25 pb-1.5 mb-1.5 md:pb-2 md:mb-2">
            <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
              <span className="flex h-6 w-6 md:h-7 md:w-7 shrink-0 items-center justify-center rounded-lg md:rounded-xl border border-white/50 bg-white/18 text-white">
                <Bell className="h-3.5 w-3.5 md:h-4 md:w-4" />
              </span>
              <h2 className="truncate text-xs md:text-sm font-bold text-white">
                Notifiche
              </h2>
              {totalUnreadNotifications > 0 ? (
                <span className="inline-flex h-4.5 md:h-5 min-w-4.5 md:min-w-5 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-rose-500 px-1.5 text-[10px] md:text-[11px] font-bold text-white tabular-nums">
                  {totalUnreadNotifications > 99
                    ? "99+"
                    : totalUnreadNotifications}
                </span>
              ) : dashboardNotifications.length > 0 ? (
                <span className="inline-flex shrink-0 items-center justify-center rounded-full border border-white/45 bg-white/16 px-2 py-0.5 text-[10px] md:text-[11px] font-semibold text-white tabular-nums">
                  {dashboardNotifications.length}
                </span>
              ) : null}
            </div>
            <Link
              href="/dashboard/notifications"
              className="shrink-0 inline-flex items-center gap-1 rounded-full border border-white/50 bg-white/16 px-2.5 py-0.5 md:px-3 md:py-1 text-[11px] md:text-xs font-semibold text-white hover:bg-white/28 transition-colors"
            >
              <span>Tutte</span>
              <ArrowRight className="h-3 w-3 md:h-3.5 md:w-3.5" />
            </Link>
          </div>

          <DashboardHorizontalRail
            panelKey="notifications"
            ariaLabel="Anteprima notifiche"
          >
            {!notificationsLoaded && !messagingLoaded ? (
              <>
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="snap-start shrink-0 w-[210px] sm:w-[235px] h-full min-h-0 flex flex-col justify-between rounded-xl md:rounded-2xl border border-white/25 bg-white/16 p-2 md:p-3 animate-pulse"
                  >
                    <div className="h-3.5 w-20 rounded bg-white/20" />
                    <div className="space-y-1">
                      <div className="h-2.5 w-36 rounded bg-white/20" />
                      <div className="h-2.5 w-28 rounded bg-white/15" />
                    </div>
                  </div>
                ))}
              </>
            ) : dashboardNotifications.length === 0 ? (
              <div className="flex h-full min-h-0 w-full items-center justify-between gap-2.5 rounded-xl md:rounded-2xl border border-white/35 bg-white/16 px-3 py-2">
                <p className="truncate text-[11px] md:text-xs text-white/90">
                  Nessuna notifica al momento. Tutto aggiornato.
                </p>
                <Link href="/dashboard/notifications" className="shrink-0">
                  <GlassButton
                    variant="secondary"
                    size="sm"
                    className="py-1 text-[11px] md:text-xs"
                  >
                    Apri
                  </GlassButton>
                </Link>
              </div>
            ) : (
              <>
                {dashboardNotifications.map((notif) => (
                  <Link
                    key={notif.id}
                    href={notif.href}
                    className={`group snap-start shrink-0 w-[215px] sm:w-[235px] md:w-[245px] h-full min-h-0 flex flex-col justify-between gap-1 md:gap-1.5 rounded-xl md:rounded-2xl border p-2 md:p-3 overflow-hidden transition-all ${
                      notif.unread
                        ? "border-white/65 bg-white/16 hover:bg-white/26"
                        : "border-white/38 bg-white/16 hover:bg-white/26"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 min-w-0">
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-px text-[9px] md:text-[10px] font-semibold leading-none ${notif.badgeClass}`}
                      >
                        {notif.statusTone === "approved" ? (
                          <CheckCircle2 className="h-2.5 w-2.5 md:h-3 md:w-3 shrink-0" />
                        ) : notif.statusTone === "rejected" ? (
                          <XCircle className="h-2.5 w-2.5 md:h-3 md:w-3 shrink-0" />
                        ) : notif.statusTone === "changes" ? (
                          <MessageSquareWarning className="h-2.5 w-2.5 md:h-3 md:w-3 shrink-0" />
                        ) : notif.statusTone === "security" ? (
                          <ShieldAlert className="h-2.5 w-2.5 md:h-3 md:w-3 shrink-0" />
                        ) : (
                          <MessageCircle className="h-2.5 w-2.5 md:h-3 md:w-3 shrink-0" />
                        )}
                        <span>{notif.badgeLabel}</span>
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {notif.unread && (
                          <span className="rounded-full bg-rose-500 px-1.5 py-px text-[9px] font-bold text-white">
                            Nuova
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <p className="truncate text-xs md:text-sm font-semibold text-white">
                        {notif.title}
                      </p>
                      <p className="line-clamp-1 md:line-clamp-2 text-[11px] md:text-xs text-white/90 leading-snug">
                        {notif.body}
                      </p>
                    </div>

                    <div className="hidden md:flex items-center justify-between gap-2 border-t border-white/20 pt-1.5 text-[11px] font-medium text-white/85 min-w-0">
                      <span className="truncate tabular-nums">
                        {notif.timeLabel}
                        {notif.subtitle ? ` · ${notif.subtitle}` : ""}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-white/75 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </Link>
                ))}
              </>
            )}
          </DashboardHorizontalRail>
        </GlassCard>

        {/* PANEL 5 (Row 3 Full Width): Calendario ad alta leggibilità con giorni reali + eventi/post */}
        <GlassCard
          intensity="medium"
          data-dashboard-panel="calendar"
          className="min-h-0 min-w-0 overflow-hidden rounded-2xl md:rounded-3xl p-2 md:p-3.5 flex flex-col md:col-span-12"
        >
          <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/25 pb-1.5 mb-1.5 md:pb-2 md:mb-2">
            <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
              <span className="flex h-6 w-6 md:h-7 md:w-7 shrink-0 items-center justify-center rounded-lg md:rounded-xl border border-white/50 bg-white/18 text-white">
                <CalendarDays className="h-3.5 w-3.5 md:h-4 md:w-4" />
              </span>
              <h2 className="truncate text-xs md:text-sm font-bold text-white">
                Calendario
              </h2>
              {monthYearLabel && (
                <span className="hidden sm:inline-flex shrink-0 items-center rounded-full border border-white/50 bg-white/16 px-2.5 py-0.5 text-[11px] font-bold capitalize text-white">
                  {monthYearLabel}
                </span>
              )}
              <span className="inline-flex shrink-0 items-center rounded-full border border-white/50 bg-white/16 px-2 py-0.5 text-[10px] md:text-xs font-bold text-white tabular-nums">
                {upcomingAgenda.length}{" "}
                {upcomingAgenda.length === 1 ? "impegno" : "impegni"}
              </span>
              {selectedCalendarDate && (
                <button
                  type="button"
                  onClick={() => setSelectedCalendarDate(null)}
                  className="inline-flex shrink-0 items-center rounded-full border border-sky-200 bg-sky-500 px-2 py-0.5 text-[10px] md:text-[11px] font-bold text-white hover:bg-sky-400 transition-colors cursor-pointer"
                >
                  Tutti
                </button>
              )}
            </div>
            <Link
              href="/dashboard/calendar"
              className="shrink-0 inline-flex items-center gap-1 rounded-full border border-white/50 bg-white/16 px-2.5 py-0.5 md:px-3 md:py-1 text-[11px] md:text-xs font-semibold text-white hover:bg-white/28 transition-colors"
            >
              <span className="sm:hidden">Apri</span>
              <span className="hidden sm:inline">Apri calendario</span>
              <ArrowRight className="h-3 w-3 md:h-3.5 md:w-3.5" />
            </Link>
          </div>

          {/* 7-day real calendar strip with light liquid-glass cells, white bold text, sky today */}
          {weekDays.length > 0 && (
            <div
              data-calendar-week-strip="true"
              className="shrink-0 mb-1.5 md:mb-2.5 grid grid-cols-7 gap-1 sm:gap-1.5 md:gap-2"
            >
              {weekDays.map((day) => {
                const isSelected = selectedCalendarDate === day.dateKey;
                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() =>
                      setSelectedCalendarDate((prev) =>
                        prev === day.dateKey ? null : day.dateKey
                      )
                    }
                    aria-pressed={isSelected}
                    aria-label={`${day.weekdayShort} ${day.dayNum} ${day.monthShort}, ${day.count} impegni`}
                    className={`flex flex-col items-center justify-between gap-0.5 md:gap-1 rounded-lg md:rounded-xl border px-1 py-1 md:px-2 md:py-1.5 text-center text-white transition-all cursor-pointer ${
                      day.isToday
                        ? isSelected
                          ? "border-white bg-sky-500 ring-2 ring-white shadow-[0_6px_18px_-4px_rgba(14,165,233,0.75)]"
                          : "border-sky-200 bg-sky-500 hover:bg-sky-400 shadow-[0_6px_18px_-4px_rgba(14,165,233,0.65)]"
                        : isSelected
                          ? "border-white bg-sky-300/45 ring-2 ring-white/90"
                          : day.count > 0
                            ? "border-white/55 bg-white/16 hover:bg-white/26"
                            : "border-white/35 bg-white/16 hover:bg-white/26"
                    }`}
                  >
                    <span className="text-[9px] sm:text-[10px] md:text-[11px] font-bold uppercase tracking-wide text-white leading-none">
                      {day.weekdayShort}
                    </span>
                    <div className="flex items-baseline justify-center gap-1">
                      <span className="text-xs sm:text-sm md:text-base font-extrabold text-white tabular-nums leading-none">
                        {day.dayNum}
                      </span>
                      <span className="hidden md:inline text-[10px] font-bold text-white/90 leading-none">
                        {day.monthShort}
                      </span>
                    </div>
                    <div className="flex min-h-[10px] md:min-h-[14px] items-center justify-center gap-1">
                      {day.count > 0 ? (
                        <>
                          <span className="flex items-center gap-0.5">
                            {day.dotColors.map((dotClass, idx) => (
                              <span
                                key={`${day.dateKey}-dot-${idx}`}
                                className={`h-1.5 w-1.5 rounded-full ${dotClass}`}
                              />
                            ))}
                          </span>
                          <span className="hidden sm:inline text-[10px] font-bold text-white tabular-nums leading-none">
                            {day.count}
                          </span>
                        </>
                      ) : day.isToday ? (
                        <span className="rounded-full bg-white/25 px-1.5 py-px text-[8px] md:text-[9px] font-extrabold text-white leading-none">
                          Oggi
                        </span>
                      ) : (
                        <span className="h-1 w-2.5 rounded-full bg-white/30" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <DashboardHorizontalRail
            panelKey="calendar"
            ariaLabel="Eventi e post in calendario"
          >
            {displayedAgenda.length === 0 ? (
              <div className="flex h-full min-h-0 w-full items-center justify-between gap-2.5 rounded-xl md:rounded-2xl border border-white/45 bg-white/16 px-3 py-2">
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate text-xs md:text-sm font-bold text-white">
                    {selectedCalendarDate
                      ? `Nessun impegno per ${formatShortDateIt(selectedCalendarDate)}.`
                      : "Nessun impegno o post programmato nei prossimi giorni."}
                  </p>
                  <p className="hidden md:block truncate text-xs text-white/85">
                    Pianifica call, scadenze o post programmati dal calendario
                    completo.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedCalendarDate && upcomingAgenda.length > 0 && (
                    <GlassButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setSelectedCalendarDate(null)}
                      className="py-1 text-[11px] md:text-xs"
                    >
                      Vedi tutti ({upcomingAgenda.length})
                    </GlassButton>
                  )}
                  <Link href="/dashboard/calendar" className="shrink-0">
                    <GlassButton
                      variant="primary"
                      size="sm"
                      className="py-1 text-[11px] md:text-xs"
                    >
                      Pianifica
                    </GlassButton>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {displayedAgenda.slice(0, 12).map((item) => {
                  const isToday = item.dateKey === todayKey;
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="group snap-start shrink-0 w-[230px] sm:w-[255px] md:w-[275px] h-full min-h-0 flex flex-col justify-between gap-1 md:gap-2 rounded-xl md:rounded-2xl border border-white/50 bg-white/16 hover:bg-white/26 hover:border-white/75 transition-all p-2 md:p-3 overflow-hidden"
                    >
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <span
                          className={`inline-flex shrink-0 items-center rounded-md md:rounded-lg border px-1.5 md:px-2 py-0.5 text-[10px] md:text-[11px] font-bold leading-tight whitespace-nowrap ${
                            isToday
                              ? "border-sky-200 bg-sky-500 text-white"
                              : "border-white/45 bg-white/16 text-white"
                          }`}
                        >
                          {isToday
                            ? `Oggi · ${formatShortDateIt(item.dateKey).replace(/^\S+\s+/, "")}`
                            : formatShortDateIt(item.dateKey)}
                        </span>
                        <span
                          className={`shrink-0 rounded-full border px-1.5 py-px text-[9px] md:text-[10px] font-bold leading-tight ${item.badgeClass}`}
                        >
                          {item.badgeLabel}
                        </span>
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <p className="line-clamp-1 md:line-clamp-2 break-words text-xs md:text-sm font-bold text-white leading-snug">
                          {item.title}
                        </p>
                        {item.notes && (
                          <p className="hidden md:block truncate text-xs text-white/85">
                            {item.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-white/25 pt-1 md:pt-1.5 text-[10px] md:text-xs text-white min-w-0">
                        <div className="flex items-center gap-1 min-w-0">
                          <Clock className="h-3 w-3 md:h-3.5 md:w-3.5 shrink-0 text-white" />
                          <span className="shrink-0 font-bold tabular-nums">
                            {item.timeLabel}
                          </span>
                          {item.subtitle && (
                            <span className="truncate font-medium text-white/90">
                              · {item.subtitle}
                            </span>
                          )}
                        </div>
                        <ArrowRight className="h-3 w-3 md:h-3.5 md:w-3.5 shrink-0 text-white/85 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                      </div>
                    </Link>
                  );
                })}
              </>
            )}
          </DashboardHorizontalRail>
        </GlassCard>
      </div>
    </div>
  );
}
