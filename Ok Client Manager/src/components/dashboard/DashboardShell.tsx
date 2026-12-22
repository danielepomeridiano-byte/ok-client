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
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  LayoutDashboard,
  Users,
  MessageCircle,
  ImagePlus,
  Bell,
  CalendarDays,
  Settings,
  LogOut,
  User,
  Camera,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  persistManagerProfile,
  uploadProfileAvatarFile,
  type ManagerProfileSnapshot,
} from "@/lib/managerProfile";
import {
  cacheAvatarFile,
  clearManagerAvatarCache,
  getInitialManagerProfile,
  hydrateManagerProfileFromStorage,
  isRecentLocalAvatarMutation,
  markClientHydrated,
  markLocalAvatarMutation,
  saveManagerProfileCache,
  setManagerAvatarResolved,
} from "@/lib/avatarCache";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import {
  IncomingMessageToast,
  type IncomingToastData,
} from "@/components/chat/IncomingMessageToast";
import {
  installChatAudioUnlock,
  playMessageReceivedSound,
} from "@/lib/chatSounds";
import {
  isPeerNotificationMuted,
  mutePeerNotifications,
} from "@/lib/notificationMute";
import { markManagerOnboardingSeen } from "@/lib/onboardingState";
import {
  clearMessagingStore,
  getSeenMessageIdsForPhone,
  markConversationReadSmart,
  setSeenMessageIdsForPhone,
  useMessagingSync,
  usePresenceHeartbeat,
} from "@/lib/messagingStore";
import {
  clearAllSectionCaches,
  fetchAuthUserCached,
  fetchSecurityNotificationsCached,
  getCachedClients,
  getCachedSecurityState,
} from "@/lib/sectionCache";
import { resolveChatContactIdentity } from "@/lib/chatContactDisplay";

const AvatarCropModal = dynamic(
  () =>
    import("@/components/chat/AvatarCropModal").then((m) => m.AvatarCropModal),
  { ssr: false }
);

let hasPrefetchedManagerRoutes = false;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface DashboardShellProps {
  children: ReactNode;
  unreadNotifications?: number;
  activeChatPhone?: string;
  mobileShowChat?: boolean;
  viewportFit?: boolean;
  onSelectChatFromToast?: (phone: string) => void;
}

function phonesMatchShell(a: string, b: string): boolean {
  const na = a.replace(/\D/g, "");
  const nb = b.replace(/\D/g, "");
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 9 && nb.length >= 9) {
    return na.endsWith(nb) || nb.endsWith(na);
  }
  return false;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/chat", label: "Chat", icon: MessageCircle, exact: false },
  { href: "/dashboard/posts", label: "Post", icon: ImagePlus, exact: false },
  { href: "/dashboard/clients", label: "I tuoi clienti", icon: Users, exact: false },
  { href: "/dashboard/notifications", label: "Notifiche", icon: Bell, exact: false },
  { href: "/dashboard/calendar", label: "Calendario", icon: CalendarDays, exact: false },
  { href: "/settings", label: "Impostazioni", icon: Settings, exact: false },
];

export function DashboardShell({
  children,
  unreadNotifications = 0,
  activeChatPhone = "",
  mobileShowChat = false,
  viewportFit = false,
  onSelectChatFromToast,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountInfo, setAccountInfo] = useState<{
    id: string;
    name: string;
    username?: string;
    email: string;
    phone: string;
    phoneVerified?: boolean;
    role?: "manager" | "client";
    avatarUrl?: string;
  } | null>(() => {
    const cached = getInitialManagerProfile();
    if (!cached) return null;
    return {
      id: cached.id,
      name: cached.name,
      username: cached.username,
      email: cached.email,
      phone: cached.phone,
      phoneVerified: cached.phoneVerified,
      avatarUrl: cached.avatarUrl,
    };
  });
  const [avatarResolved, setAvatarResolved] = useState<boolean>(() =>
    Boolean(getInitialManagerProfile()?.avatarResolved)
  );
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState(
    () => getInitialManagerProfile()?.name ?? ""
  );
  const [editPhone, setEditPhone] = useState(
    () => getInitialManagerProfile()?.phone ?? ""
  );
  const [editError, setEditError] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [incomingToast, setIncomingToast] = useState<IncomingToastData | null>(
    null
  );
  const [securityUnreadCount, setSecurityUnreadCount] = useState(
    () => getCachedSecurityState().unreadCount
  );
  const toastBusyRef = useRef(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const messaging = useMessagingSync(accountInfo?.phone, {
    avatarCacheScope: accountInfo?.id,
  });

  usePresenceHeartbeat(accountInfo?.phone, "manager");

  // Idle prefetch of main Manager sections once per session for near-instant navigation
  useEffect(() => {
    if (hasPrefetchedManagerRoutes) return;
    hasPrefetchedManagerRoutes = true;
    const run = () => {
      for (const item of NAV_ITEMS) {
        if (item.href !== pathname) {
          router.prefetch(item.href);
        }
      }
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(run, { timeout: 1500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = setTimeout(run, 450);
    return () => clearTimeout(timer);
  }, [pathname, router]);

  // Synchronously restore cached account + avatar before first browser paint on hard reload
  useIsomorphicLayoutEffect(() => {
    const cached = hydrateManagerProfileFromStorage();
    if (!cached) return;
    setAccountInfo((prev) =>
      prev &&
      prev.id === cached.id &&
      prev.name === cached.name &&
      prev.username === cached.username &&
      prev.email === cached.email &&
      prev.phone === cached.phone &&
      prev.phoneVerified === cached.phoneVerified &&
      prev.avatarUrl === cached.avatarUrl
        ? prev
        : {
            id: cached.id,
            name: cached.name,
            username: cached.username,
            email: cached.email,
            phone: cached.phone,
            phoneVerified: cached.phoneVerified,
            avatarUrl: cached.avatarUrl,
          }
    );
    setEditName((prev) => prev || cached.name);
    setEditPhone((prev) => prev || cached.phone);
    if (cached.avatarResolved) {
      setAvatarResolved(true);
    }
  }, []);

  useEffect(() => {
    markClientHydrated();
    markManagerOnboardingSeen();
    installChatAudioUnlock();
    let active = true;
    void fetchAuthUserCached().then((user) => {
      if (!active) return;
      if (!user) {
        clearManagerAvatarCache();
        setAccountInfo(null);
        setAvatarResolved(true);
        return;
      }
      markManagerOnboardingSeen(user.id);
      const meta = user.user_metadata;
      const email = user.email ?? "";
      const username =
        user.username?.trim() || meta?.username?.trim() || undefined;
      const role =
        user.role === "client" || meta?.role === "client"
          ? "client"
          : "manager";
      const name =
        meta?.full_name?.trim() ||
        username ||
        (email ? email.split("@")[0] : "Account");
      const phone = user.phone?.trim() || meta?.phone?.trim() || "";
      const phoneVerified = Boolean(
        user.phoneVerified ?? meta?.phone_verified ?? false
      );
      const metaAvatarUrl = meta?.avatar_url?.trim() || undefined;

      // Privacy: hydrateManagerProfileFromStorage(user.id) purges cache if user changed
      const sameUserCached = hydrateManagerProfileFromStorage(user.id);
      const preservedAvatarUrl =
        metaAvatarUrl ?? sameUserCached?.avatarUrl ?? undefined;
      const alreadyResolved = Boolean(
        metaAvatarUrl || sameUserCached?.avatarResolved || !phone
      );

      const saved = saveManagerProfileCache({
        id: user.id,
        email,
        username,
        name,
        phone,
        phoneVerified,
        avatarUrl: preservedAvatarUrl,
        avatarResolved: alreadyResolved,
      });

      setAccountInfo((prev) =>
        prev &&
        prev.id === saved.id &&
        prev.name === saved.name &&
        prev.username === saved.username &&
        prev.email === saved.email &&
        prev.phone === saved.phone &&
        prev.phoneVerified === saved.phoneVerified &&
        prev.role === role &&
        prev.avatarUrl === saved.avatarUrl
          ? prev
          : {
              id: saved.id,
              name: saved.name,
              username: saved.username,
              email: saved.email,
              phone: saved.phone,
              phoneVerified: saved.phoneVerified,
              role,
              avatarUrl: saved.avatarUrl,
            }
      );
      setEditName((prev) => prev || saved.name);
      setEditPhone((prev) => prev || saved.phone);
      if (saved.avatarResolved) {
        setAvatarResolved(true);
      }

      if (phone && !alreadyResolved) {
        fetch(`/api/messaging/accounts?phone=${encodeURIComponent(phone)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then(
            (accData: {
              accounts?: Array<{ role?: string; avatarUrl?: string }>;
            } | null) => {
              if (!active || isRecentLocalAvatarMutation()) return;
              if (!accData?.accounts) {
                setAvatarResolved(true);
                return;
              }
              const match =
                accData.accounts.find((a) => a.role === "manager") ??
                accData.accounts[0];
              const resolvedUrl =
                match?.avatarUrl?.trim() ||
                (match ? undefined : metaAvatarUrl ?? preservedAvatarUrl);

              setManagerAvatarResolved(user.id, resolvedUrl);
              setAccountInfo((prev) =>
                prev && prev.id === user.id
                  ? { ...prev, avatarUrl: resolvedUrl }
                  : prev
              );
              setAvatarResolved(true);
            }
          )
          .catch(() => {
            if (active) setAvatarResolved(true);
          });
      }
    });

    const onAccountUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<ManagerProfileSnapshot | undefined>)
        .detail;
      if (!detail) return;
      setAccountInfo((prev) =>
        prev
          ? {
              ...prev,
              name: detail.name,
              username: detail.username ?? prev.username,
              email: detail.email ?? prev.email,
              phone: detail.phone,
              phoneVerified:
                detail.phoneVerified !== undefined
                  ? detail.phoneVerified
                  : prev.phoneVerified,
              avatarUrl: detail.avatarUrl,
            }
          : {
              id: detail.id,
              email: detail.email,
              username: detail.username,
              name: detail.name,
              phone: detail.phone,
              phoneVerified: detail.phoneVerified,
              avatarUrl: detail.avatarUrl,
            }
      );
      setAvatarResolved(true);
      setEditName(detail.name);
      setEditPhone(detail.phone);
    };
    window.addEventListener("okclient-account-updated", onAccountUpdated);

    return () => {
      active = false;
      window.removeEventListener("okclient-account-updated", onAccountUpdated);
    };
  }, []);

  // Derive live unread count directly from shared messaging store (zero extra polling!)
  const liveUnreadCount = useMemo(() => {
    if (!accountInfo?.phone) return 0;
    let unreadTotal = 0;
    for (const m of messaging.messages) {
      if (phonesMatchShell(m.fromPhone, accountInfo.phone)) continue;
      const cursor = messaging.readCursors.find((c) =>
        phonesMatchShell(c.peerPhone, m.fromPhone)
      );
      if (!cursor || m.createdAt > cursor.lastReadAt) {
        unreadTotal += 1;
      }
    }
    return unreadTotal;
  }, [accountInfo?.phone, messaging.messages, messaging.readCursors]);

  // Sync own avatar from shared messaging store without extra fetches
  useEffect(() => {
    if (!accountInfo?.phone || !accountInfo.id || isRecentLocalAvatarMutation()) {
      return;
    }
    if (messaging.accounts.length === 0) return;
    const selfAcc =
      messaging.accounts.find(
        (a) =>
          phonesMatchShell(a.phone, accountInfo.phone) && a.role === "manager"
      ) ??
      messaging.accounts.find((a) =>
        phonesMatchShell(a.phone, accountInfo.phone)
      );
    if (selfAcc) {
      const nextAvatar = selfAcc.avatarUrl?.trim() || undefined;
      const currentCachedAvatar =
        getInitialManagerProfile(accountInfo.id)?.avatarUrl;
      if (nextAvatar !== currentCachedAvatar) {
        setManagerAvatarResolved(accountInfo.id, nextAvatar);
      }
      setAccountInfo((prev) =>
        prev && prev.id === accountInfo.id && prev.avatarUrl !== nextAvatar
          ? { ...prev, avatarUrl: nextAvatar }
          : prev
      );
      setAvatarResolved(true);
    }
  }, [accountInfo?.id, accountInfo?.phone, messaging.accounts]);

  // Global incoming message notifications driven by shared messaging store
  useEffect(() => {
    if (!accountInfo?.phone || !messaging.loaded) return;
    const msgs = messaging.messages;
    const seen = getSeenMessageIdsForPhone(accountInfo.phone);

    if (seen === null) {
      setSeenMessageIdsForPhone(
        accountInfo.phone,
        new Set(msgs.map((m) => m.id))
      );
      return;
    }

    const unseenIncoming = msgs.filter(
      (m) => !seen.has(m.id) && !phonesMatchShell(m.fromPhone, accountInfo.phone)
    );

    for (const m of msgs) {
      seen.add(m.id);
    }

    if (unseenIncoming.length === 0) return;

    const onChatRoute = pathname.startsWith("/dashboard/chat");
    const isViewingPeer = (peerPhone: string) =>
      Boolean(
        onChatRoute &&
          activeChatPhone &&
          phonesMatchShell(peerPhone, activeChatPhone) &&
          (typeof window === "undefined" ||
            window.innerWidth >= 768 ||
            mobileShowChat) &&
          document.visibilityState === "visible"
      );

    const viewedSenders = Array.from(
      new Set(
        unseenIncoming
          .filter((m) => isViewingPeer(m.fromPhone))
          .map((m) => m.fromPhone)
      )
    );
    for (const sender of viewedSenders) {
      markConversationReadSmart(accountInfo.phone, sender, { force: true });
    }

    const notViewedIncoming = unseenIncoming.filter(
      (m) => !isViewingPeer(m.fromPhone)
    );

    const toastableIncoming = notViewedIncoming.filter((m) => {
      const cursor = messaging.readCursors.find((c) =>
        phonesMatchShell(c.peerPhone, m.fromPhone)
      );
      const isUnread = !cursor || m.createdAt > cursor.lastReadAt;
      if (!isUnread) return false;
      return !isPeerNotificationMuted(accountInfo.phone, m.fromPhone);
    });

    if (viewedSenders.length > 0 || toastableIncoming.length > 0) {
      void playMessageReceivedSound();
    }

    if (toastableIncoming.length > 0) {
      const latest = toastableIncoming[toastableIncoming.length - 1];
      const alias = messaging.aliases.find((a) =>
        phonesMatchShell(a.contactPhone, latest.fromPhone)
      );
      const savedClient = (getCachedClients() ?? []).find(
        (c) => c.phone && phonesMatchShell(c.phone, latest.fromPhone)
      );
      const acc = messaging.accounts.find((a) =>
        phonesMatchShell(a.phone, latest.fromPhone)
      );
      const identity = resolveChatContactIdentity({
        phone: latest.fromPhone,
        aliasName: alias?.customName,
        savedClientName: savedClient?.name,
        account: acc,
        fallbackRole: latest.senderRole,
      });
      const firstAttName =
        latest.attachments?.[0]?.name || latest.attachment?.name;
      const preview =
        latest.text ||
        (firstAttName ? `📎 ${firstAttName}` : "Nuovo messaggio");

      const nextToast: IncomingToastData = {
        id: latest.id,
        fromPhone: latest.fromPhone,
        senderName: identity.displayName,
        senderSubtitle: !identity.isSavedContact
          ? identity.usernameLabel ?? "Username non disponibile"
          : undefined,
        roleLabel: identity.roleLabel,
        role: identity.role,
        avatarSeed: identity.avatarSeed,
        avatarFallback: identity.avatarFallback,
        avatarUrl: acc?.avatarUrl,
        text: preview,
        timeLabel: latest.timeLabel,
      };

      setIncomingToast((prev) => {
        if (
          prev &&
          toastBusyRef.current &&
          !phonesMatchShell(prev.fromPhone, latest.fromPhone)
        ) {
          return prev;
        }
        return nextToast;
      });
    }
  }, [
    accountInfo?.phone,
    messaging.loaded,
    messaging.messages,
    messaging.aliases,
    messaging.accounts,
    messaging.readCursors,
    pathname,
    activeChatPhone,
    mobileShowChat,
  ]);

  const handleDismissToast = useCallback(() => {
    setIncomingToast(null);
  }, []);

  const handleToastBusyChange = useCallback((busy: boolean) => {
    toastBusyRef.current = busy;
  }, []);

  const handleOpenChatFromToast = useCallback(
    (target: string) => {
      setIncomingToast(null);
      if (accountInfo?.phone) {
        markConversationReadSmart(accountInfo.phone, target, {
          force: true,
        });
      }
      if (pathname.startsWith("/dashboard/chat") && onSelectChatFromToast) {
        onSelectChatFromToast(target);
      } else {
        router.push(`/dashboard/chat?phone=${encodeURIComponent(target)}`);
      }
    },
    [accountInfo?.phone, pathname, onSelectChatFromToast, router]
  );

  const handleMarkReadFromToast = useCallback(
    (target: string) => {
      if (accountInfo?.phone) {
        markConversationReadSmart(accountInfo.phone, target, {
          force: true,
        });
      }
      setIncomingToast(null);
    },
    [accountInfo?.phone]
  );

  const handleMutePeerFromToast = useCallback(
    (target: string) => {
      if (accountInfo?.phone) {
        mutePeerNotifications(accountInfo.phone, target);
      }
      setIncomingToast(null);
    },
    [accountInfo?.phone]
  );

  // Poll Manager security notifications unread count (shared cache + visibility-aware)
  useEffect(() => {
    if (!accountInfo?.id || accountInfo.role === "client") return;
    let cancelled = false;

    const loadSecurityUnread = async (force = false) => {
      const data = await fetchSecurityNotificationsCached(force, 15_000);
      if (!cancelled && data && typeof data.unreadCount === "number") {
        setSecurityUnreadCount(data.unreadCount);
      }
    };

    void loadSecurityUnread(false);
    const timer = setInterval(() => {
      if (document.visibilityState !== "hidden") {
        void loadSecurityUnread(false);
      }
    }, 15_000);
    const onSecUpdated = () => {
      void loadSecurityUnread(true);
    };
    window.addEventListener("okclient-security-notifications-updated", onSecUpdated);

    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener(
        "okclient-security-notifications-updated",
        onSecUpdated
      );
    };
  }, [accountInfo?.id, accountInfo?.role]);

  async function handleSaveAccountProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!accountInfo || !editName.trim()) return;
    setEditError(null);
    const nextName = editName.trim();
    const nextPhone = editPhone.trim();

    try {
      const payload: Record<string, unknown> = { fullName: nextName };
      if (nextPhone) payload.phone = nextPhone;

      const res = await fetch("/api/auth/credentials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        user?: {
          email?: string;
          username?: string;
          phone?: string;
          phoneVerified?: boolean;
          user_metadata?: { full_name?: string; avatar_url?: string };
        };
        error?: string;
      };
      if (!res.ok || !json.user) {
        setEditError(json.error || "Impossibile aggiornare il profilo.");
        return;
      }

      const resolvedPhone = json.user.phone || nextPhone;
      const resolvedName = json.user.user_metadata?.full_name || nextName;
      const resolvedVerified = Boolean(json.user.phoneVerified);

      await persistManagerProfile(
        {
          id: accountInfo.id,
          email: json.user.email || accountInfo.email,
          username: json.user.username || accountInfo.username,
          name: resolvedName,
          phone: resolvedPhone,
          phoneVerified: resolvedVerified,
          avatarUrl: accountInfo.avatarUrl,
        },
        { skipMessagingSync: true }
      );

      setAccountInfo({
        ...accountInfo,
        name: resolvedName,
        phone: resolvedPhone,
        phoneVerified: resolvedVerified,
      });
      setEditingProfile(false);
    } catch {
      setEditError("Errore di connessione.");
    }
  }

  async function handleAvatarUpload(file: File | undefined) {
    if (!file || !accountInfo) return;
    setUploadingAvatar(true);
    try {
      markLocalAvatarMutation();
      const avatarUrl = await uploadProfileAvatarFile(file);
      if (!avatarUrl) return;

      await cacheAvatarFile(accountInfo.id, avatarUrl, file);
      setAccountInfo((prev) => (prev ? { ...prev, avatarUrl } : prev));
      setAvatarResolved(true);
      setPendingAvatarFile(null);

      await persistManagerProfile(
        {
          id: accountInfo.id,
          email: accountInfo.email,
          name: accountInfo.name,
          phone: accountInfo.phone,
          avatarUrl,
        },
        { avatarFile: file }
      );
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  async function handleRemoveAvatar() {
    if (!accountInfo) return;
    setUploadingAvatar(true);
    try {
      markLocalAvatarMutation();
      setManagerAvatarResolved(accountInfo.id, undefined);
      setAccountInfo((prev) => (prev ? { ...prev, avatarUrl: undefined } : prev));
      setAvatarResolved(true);
      await persistManagerProfile({
        id: accountInfo.id,
        email: accountInfo.email,
        name: accountInfo.name,
        phone: accountInfo.phone,
        avatarUrl: undefined,
      });
    } finally {
      setUploadingAvatar(false);
    }
  }

  const initials = accountInfo?.name
    ? accountInfo.name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("")
    : "";

  async function handleSignOut() {
    setMenuOpen(false);
    setAccountOpen(false);
    const currentId = accountInfo?.id;
    if (accountInfo?.phone) {
      fetch("/api/messaging/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: accountInfo.phone,
          role: "manager",
          offline: true,
        }),
        keepalive: true,
      }).catch(() => {});
    }
    clearManagerAvatarCache(currentId);
    clearMessagingStore();
    clearAllSectionCaches();
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  }

  const totalNotifBadgeCount =
    liveUnreadCount + securityUnreadCount + unreadNotifications;
  const formattedNotifBadge =
    totalNotifBadgeCount > 99 ? "99+" : String(totalNotifBadgeCount);

  return (
    <div
      className={`relative w-full max-w-full overflow-x-clip ${
        mobileShowChat
          ? "max-md:min-h-0 max-md:h-full md:min-h-screen"
          : viewportFit
            ? "h-dvh overflow-hidden"
            : "min-h-screen"
      }`}
    >
      {/* Full-Screen Content */}
      <main
        className={`w-full ${
          mobileShowChat
            ? "max-md:min-h-0 max-md:p-0 md:min-h-screen md:px-8 md:py-8 md:pr-24 md:pb-28 lg:px-12 lg:py-10 lg:pr-24"
            : viewportFit
              ? "h-full min-h-0 overflow-hidden flex flex-col px-2.5 py-2 md:px-5 md:py-3 md:pr-24 lg:px-7 lg:py-3.5 lg:pr-24"
              : "min-h-dvh md:min-h-screen px-3 pt-16 pb-24 md:px-8 md:py-8 md:pr-24 md:pb-28 lg:px-12 lg:py-10 lg:pr-24"
        }`}
      >
        {children}
      </main>

      {/* Subtle background blur ONLY when the bottom-right floating menu is open */}
      {menuOpen && (
        <div
          data-menu-blur-backdrop="true"
          style={{
            backdropFilter: "blur(1.8px)",
            WebkitBackdropFilter: "blur(1.8px)",
          }}
          className="fixed inset-0 z-40 bg-slate-950/[0.04] transition-opacity duration-200"
          onClick={() => {
            setMenuOpen(false);
            setAccountOpen(false);
          }}
          aria-hidden="true"
        />
      )}

      {/* Transparent click-away backdrop when only the account popover is open */}
      {!menuOpen && accountOpen && (
        <div
          className="fixed inset-0 z-40 bg-transparent transition-opacity"
          onClick={() => {
            setAccountOpen(false);
          }}
          aria-hidden="true"
        />
      )}

      {/* Interactive Liquid Glass Message Notification with Backdrop Blur */}
      <IncomingMessageToast
        toast={incomingToast}
        ownPhone={accountInfo?.phone ?? ""}
        ownName={accountInfo?.name ?? ""}
        ownRole={accountInfo?.role === "client" ? "client" : "manager"}
        avatarCacheScope={accountInfo?.id}
        onOpenChat={handleOpenChatFromToast}
        onDismiss={handleDismissToast}
        onMarkRead={handleMarkReadFromToast}
        onMutePeer={handleMutePeerFromToast}
        onBusyChange={handleToastBusyChange}
      />

      {/* Top-Right Liquid Glass Account Circle */}
      <div
        className={`pointer-events-none fixed top-3 right-3 md:top-5 md:right-6 ${
          menuOpen ? "z-30" : "z-50"
        } flex flex-col items-end gap-2.5 ${
          mobileShowChat ? "hidden md:flex" : ""
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setAccountOpen((prev) => !prev);
            setMenuOpen(false);
          }}
          aria-expanded={accountOpen}
          aria-label="Account"
          title={accountInfo ? `${accountInfo.name} (${accountInfo.email})` : "Account"}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
        >
          {!accountInfo ? (
            <ProfileAvatar
              name="Account"
              size="lg"
              fallback="A"
              loading
            />
          ) : accountInfo.avatarUrl || !avatarResolved || initials ? (
            <ProfileAvatar
              name={accountInfo.name || "Account"}
              avatarUrl={accountInfo.avatarUrl}
              size="lg"
              fallback="A"
              cacheScope={accountInfo.id}
              loading={!avatarResolved && !accountInfo.avatarUrl}
            />
          ) : (
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-white/16 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_10px_28px_-8px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)]">
              <User className="h-5 w-5" />
            </span>
          )}
        </button>

        {accountOpen && (
          <div className="pointer-events-auto w-[min(18rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-5rem)] overflow-y-auto md:w-72 md:max-h-none md:overflow-visible rounded-2xl border border-white/60 bg-white/16 p-3.5 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_18px_42px_-12px_rgba(15,23,42,0.28),inset_0_1px_1px_rgba(255,255,255,0.8)] space-y-2.5">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setPendingAvatarFile(file);
                e.currentTarget.value = "";
              }}
            />
            {editingProfile ? (
              <form onSubmit={handleSaveAccountProfile} className="space-y-2.5">
                <div className="flex items-center gap-3 pb-1">
                  {accountInfo?.avatarUrl ? (
                    <ProfileAvatar
                      name={accountInfo?.name ?? "Account"}
                      avatarUrl={accountInfo?.avatarUrl}
                      size="lg"
                      fallback="A"
                      cacheScope={accountInfo?.id}
                      previewable
                    />
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      title="Carica foto profilo personale"
                      className="relative group cursor-pointer"
                    >
                      <ProfileAvatar
                        name={accountInfo?.name ?? "Account"}
                        avatarUrl={accountInfo?.avatarUrl}
                        size="lg"
                        fallback="A"
                        cacheScope={accountInfo?.id}
                        loading={!avatarResolved}
                      />
                    </button>
                  )}
                  <div className="flex flex-1 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/55 bg-white/16 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/28 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>
                        {uploadingAvatar
                          ? "Caricamento..."
                          : accountInfo?.avatarUrl
                          ? "Cambia foto"
                          : "Carica foto"}
                      </span>
                    </button>
                    {accountInfo?.avatarUrl && (
                      <button
                        type="button"
                        disabled={uploadingAvatar}
                        onClick={() => void handleRemoveAvatar()}
                        title="Rimuovi foto"
                        aria-label="Rimuovi foto"
                        className="rounded-xl border border-rose-200/45 bg-rose-400/20 p-1.5 text-white hover:bg-rose-400/32 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Il tuo nome"
                  className="w-full rounded-xl border border-white/55 bg-white/16 px-3 py-1.5 text-xs text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
                />
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="Numero di telefono"
                  className="w-full rounded-xl border border-white/55 bg-white/16 px-3 py-1.5 text-xs text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
                />
                {editError ? (
                  <p className="rounded-xl border border-rose-300/60 bg-rose-500/20 px-2.5 py-1.5 text-[11px] text-rose-100">
                    {editError}
                  </p>
                ) : null}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-xl border border-white/60 bg-white/24 py-1.5 text-xs font-semibold text-white hover:bg-white/35 cursor-pointer"
                  >
                    Salva
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditError(null);
                      setEditingProfile(false);
                    }}
                    className="rounded-xl border border-white/40 bg-white/10 px-3 py-1.5 text-xs text-white/85 hover:bg-white/20 cursor-pointer"
                  >
                    Annulla
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="border-b border-white/25 px-1.5 pb-2.5 space-y-2.5">
                  <div className="flex items-center gap-3">
                    {accountInfo?.avatarUrl ? (
                      <ProfileAvatar
                        name={accountInfo?.name ?? "Account"}
                        avatarUrl={accountInfo?.avatarUrl}
                        size="lg"
                        fallback="A"
                        cacheScope={accountInfo?.id}
                        previewable
                      />
                    ) : (
                      <button
                        type="button"
                        disabled={uploadingAvatar}
                        onClick={() => avatarInputRef.current?.click()}
                        title="Carica foto profilo"
                        className="cursor-pointer transition-transform hover:scale-105"
                      >
                        <ProfileAvatar
                          name={accountInfo?.name ?? "Account"}
                          avatarUrl={accountInfo?.avatarUrl}
                          size="lg"
                          fallback="A"
                          cacheScope={accountInfo?.id}
                          loading={!avatarResolved}
                        />
                      </button>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-white">
                          {accountInfo?.name ?? "Account"}
                        </p>
                        <span className="shrink-0 rounded-full border border-sky-200/55 bg-sky-400/20 px-2 py-0.5 text-[10px] font-semibold text-sky-100">
                          Manager
                        </span>
                      </div>
                      {accountInfo?.username && (
                        <p className="truncate text-[11px] font-medium text-white/85">
                          @{accountInfo.username}
                        </p>
                      )}
                      {accountInfo?.email && (
                        <p className="truncate text-xs text-white/75">
                          {accountInfo.email}
                        </p>
                      )}
                      {accountInfo?.phone && (
                        <p className="truncate text-xs text-white/80 mt-0.5">
                          {accountInfo.phone}{" "}
                          <span className="text-[10px] text-white/70">
                            ({accountInfo.phoneVerified ? "verificato" : "non verificato"})
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/55 bg-white/16 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/28 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>
                        {uploadingAvatar
                          ? "Caricamento..."
                          : accountInfo?.avatarUrl
                          ? "Cambia foto"
                          : "Aggiungi foto profilo"}
                      </span>
                    </button>
                    {accountInfo?.avatarUrl && (
                      <button
                        type="button"
                        disabled={uploadingAvatar}
                        onClick={() => void handleRemoveAvatar()}
                        title="Rimuovi foto profilo"
                        aria-label="Rimuovi foto profilo"
                        className="rounded-xl border border-rose-200/45 bg-rose-400/20 p-1.5 text-white hover:bg-rose-400/32 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setEditingProfile(true)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-white/95 hover:bg-white/20 transition-colors cursor-pointer"
                  >
                    <User className="h-4 w-4" />
                    Modifica profilo
                  </button>
                  <Link
                    href="/settings"
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-white/95 hover:bg-white/20 transition-colors"
                  >
                    <Settings className="h-4 w-4" />
                    Impostazioni
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-white/95 hover:bg-rose-400/25 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    Esci
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom-Right Liquid Glass Floating Home Menu */}
      <div
        className={`pointer-events-none fixed bottom-4 right-4 md:bottom-6 md:right-6 z-50 flex max-w-[calc(100vw-1rem)] flex-col items-end gap-2.5 md:gap-3 ${
          mobileShowChat ? "hidden md:flex" : ""
        }`}
      >
        {/* Expanding smaller Liquid Glass circles */}
        <nav
          aria-label="Menu rapido"
          className={`flex max-w-[calc(100vw-1rem)] flex-col items-end gap-2 md:gap-2.5 overflow-x-hidden pt-2 pb-1 pl-2 pr-1.5 -mr-1.5 max-md:max-h-[calc(100dvh-6.5rem)] max-md:overflow-y-auto max-md:overscroll-y-contain transition-all duration-300 origin-bottom-right ${
            menuOpen
              ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
              : "opacity-0 translate-y-4 scale-90 pointer-events-none"
          }`}
        >
          {NAV_ITEMS.map((item, idx) => {
            const active = isActive(item.href, item.exact);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                style={{
                  transitionDelay: menuOpen ? `${(NAV_ITEMS.length - idx) * 25}ms` : "0ms",
                }}
                className="group flex items-center gap-3 transition-all duration-200"
              >
                <span
                  className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] transition-all shadow-[0_8px_22px_-6px_rgba(15,23,42,0.18),inset_0_1px_1px_rgba(255,255,255,0.8)] ${
                    active
                      ? "bg-white/28 border-white/80 text-white"
                      : "bg-white/16 border-white/60 text-white/95 group-hover:bg-white/26"
                  }`}
                >
                  {item.label}
                </span>

                <span
                  className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] transition-all shadow-[0_10px_28px_-8px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] group-hover:scale-105 ${
                    active
                      ? "bg-white/30 border-white/85 text-white"
                      : "bg-white/16 border-white/60 text-white group-hover:bg-white/28"
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  {item.href === "/dashboard/notifications" &&
                    totalNotifBadgeCount > 0 && (
                      <span
                        data-menu-notif-badge="true"
                        className="pointer-events-none absolute -top-1 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center whitespace-nowrap rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white shadow-sm"
                      >
                        {formattedNotifBadge}
                      </span>
                    )}
                </span>
              </Link>
            );
          })}

          {/* Sign out circle */}
          <button
            type="button"
            onClick={handleSignOut}
            className="group flex items-center gap-3 transition-all duration-200 cursor-pointer"
          >
            <span className="whitespace-nowrap rounded-full border border-white/60 bg-white/16 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] transition-all shadow-[0_8px_22px_-6px_rgba(15,23,42,0.18),inset_0_1px_1px_rgba(255,255,255,0.8)] group-hover:bg-rose-400/28">
              Esci
            </span>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/60 bg-white/16 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] transition-all shadow-[0_10px_28px_-8px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] group-hover:scale-105 group-hover:bg-rose-400/32">
              <LogOut className="h-4.5 w-4.5" />
            </span>
          </button>
        </nav>

        {/* Main Liquid Glass Home Circle Button */}
        <button
          type="button"
          onClick={() => {
            setMenuOpen((prev) => !prev);
            setAccountOpen(false);
          }}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Chiudi menu" : "Apri menu"}
          className="pointer-events-auto relative flex h-13 w-13 md:h-15 md:w-15 items-center justify-center rounded-full border border-white/60 bg-white/16 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_10px_28px_-8px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-300 hover:scale-105 hover:bg-white/28 active:scale-95 cursor-pointer"
        >
          {menuOpen ? (
            <X className="h-6 w-6 transition-transform duration-200" />
          ) : (
            <Home className="h-6 w-6 transition-transform duration-200" />
          )}
          {!menuOpen && totalNotifBadgeCount > 0 && (
            <span className="pointer-events-none absolute top-0.5 right-0.5 h-3 w-3 rounded-full bg-rose-500 ring-2 ring-white/80" />
          )}
        </button>
      </div>
      {pendingAvatarFile && (
        <AvatarCropModal
          file={pendingAvatarFile}
          saving={uploadingAvatar}
          onCancel={() => setPendingAvatarFile(null)}
          onConfirm={handleAvatarUpload}
        />
      )}
    </div>
  );
}
