"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Camera,
  Home,
  LogOut,
  MessageCircle,
  Settings,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  installChatAudioUnlock,
  playMessageReceivedSound,
} from "@/lib/chatSounds";
import {
  CLIENT_ACCOUNT_STORAGE_KEY,
  CLIENT_ACCOUNT_UPDATED_EVENT,
  cacheAvatarFile,
  clearClientAvatarCache,
  getCachedSelfAvatarUrl,
  getClientAccountScope,
  getInitialClientAccount,
  isClientHydrated,
  isRecentLocalAvatarMutation,
  markClientHydrated,
  markLocalAvatarMutation,
  saveClientAccountCache,
  syncClientAccountScope,
} from "@/lib/avatarCache";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import {
  IncomingMessageToast,
  type IncomingToastData,
} from "@/components/chat/IncomingMessageToast";
import {
  isPeerNotificationMuted,
  mutePeerNotifications,
} from "@/lib/notificationMute";
import {
  clearMessagingStore,
  getSeenMessageIdsForPhone,
  markConversationReadSmart,
  setSeenMessageIdsForPhone,
  useMessagingSync,
  usePresenceHeartbeat,
} from "@/lib/messagingStore";
import { resolveChatContactIdentity } from "@/lib/chatContactDisplay";

const AvatarCropModal = dynamic(
  () =>
    import("@/components/chat/AvatarCropModal").then((m) => m.AvatarCropModal),
  { ssr: false }
);

let hasPrefetchedChatRoutes = false;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export { CLIENT_ACCOUNT_STORAGE_KEY };

export interface ClientAccount {
  id: string;
  role: "manager" | "client";
  name: string;
  username?: string;
  email?: string;
  phone: string;
  phoneVerified?: boolean;
  hasPassword?: boolean;
  avatarUrl?: string;
  lastSeenAt?: string;
}

interface ClientShellProps {
  children: ReactNode;
  account: ClientAccount | null;
  onAccountUpdate?: (acc: ClientAccount | null) => void;
  activeChatPhone?: string;
  mobileShowChat?: boolean;
  onSelectChatFromToast?: (phone: string) => void;
}

const NAV_ITEMS = [
  { href: "/", label: "Chat", icon: MessageCircle, exact: true },
  { href: "/notifications", label: "Notifiche", icon: Bell, exact: false },
  { href: "/settings", label: "Impostazioni", icon: Settings, exact: false },
];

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

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function ClientShell({
  children,
  account,
  onAccountUpdate,
  activeChatPhone = "",
  mobileShowChat = false,
  onSelectChatFromToast,
}: ClientShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [profileNameInput, setProfileNameInput] = useState(account?.name ?? "");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [incomingToast, setIncomingToast] = useState<IncomingToastData | null>(
    null
  );

  const toastBusyRef = useRef(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const accountScope = getClientAccountScope(account);

  const messaging = useMessagingSync(account?.phone, {
    avatarCacheScope: accountScope,
  });

  usePresenceHeartbeat(account?.phone, "client");

  useEffect(() => {
    if (hasPrefetchedChatRoutes) return;
    hasPrefetchedChatRoutes = true;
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

  useIsomorphicLayoutEffect(() => {
    if (account) {
      syncClientAccountScope(account);
    }
  }, [account]);

  useEffect(() => {
    markClientHydrated();
    const onAccountUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<ClientAccount | undefined>).detail;
      if (!detail) return;
      onAccountUpdate?.(detail);
    };
    window.addEventListener(CLIENT_ACCOUNT_UPDATED_EVENT, onAccountUpdated);
    return () => {
      window.removeEventListener(CLIENT_ACCOUNT_UPDATED_EVENT, onAccountUpdated);
    };
  }, [onAccountUpdate]);

  useEffect(() => {
    setProfileNameInput(account?.name ?? "");
  }, [account?.name]);

  useEffect(() => {
    installChatAudioUnlock();
  }, [account?.phone]);

  // Live unread count computed from shared messaging store
  const liveUnreadCount = useMemo(() => {
    if (!account?.phone) return 0;
    let unreadTotal = 0;
    for (const m of messaging.messages) {
      if (phonesMatchShell(m.fromPhone, account.phone)) continue;
      const cursor = messaging.readCursors.find((c) =>
        phonesMatchShell(c.peerPhone, m.fromPhone)
      );
      if (!cursor || m.createdAt > cursor.lastReadAt) {
        unreadTotal += 1;
      }
    }
    return unreadTotal;
  }, [account?.phone, messaging.messages, messaging.readCursors]);

  // Sync own avatar from shared messaging store
  useEffect(() => {
    if (!account?.phone || isRecentLocalAvatarMutation()) return;
    if (messaging.accounts.length === 0) return;
    const selfAcc =
      messaging.accounts.find(
        (a) => phonesMatchShell(a.phone, account.phone) && a.role === "client"
      ) ??
      messaging.accounts.find((a) => phonesMatchShell(a.phone, account.phone));
    if (selfAcc) {
      const nextAvatar = selfAcc.avatarUrl?.trim() || undefined;
      const latestAccount = getInitialClientAccount() ?? account;
      if (nextAvatar !== latestAccount.avatarUrl) {
        const synced: ClientAccount = {
          ...latestAccount,
          avatarUrl: nextAvatar,
        };
        const saved = saveClientAccountCache(synced, {
          avatarResolved: true,
        });
        onAccountUpdate?.(saved);
      }
    }
  }, [account, messaging.accounts, onAccountUpdate]);

  // Global incoming message slide-in toast when not actively viewing that chat
  useEffect(() => {
    if (!account?.phone || !messaging.loaded) return;
    const msgs = messaging.messages;
    const seen = getSeenMessageIdsForPhone(account.phone);

    if (seen === null) {
      setSeenMessageIdsForPhone(
        account.phone,
        new Set(msgs.map((m) => m.id))
      );
      return;
    }

    const unseenIncoming = msgs.filter(
      (m) => !seen.has(m.id) && !phonesMatchShell(m.fromPhone, account.phone)
    );

    for (const m of msgs) {
      seen.add(m.id);
    }

    if (unseenIncoming.length === 0) return;

    const onChatRoute = pathname === "/";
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
      markConversationReadSmart(account.phone, sender, { force: true });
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
      return !isPeerNotificationMuted(account.phone, m.fromPhone);
    });

    if (viewedSenders.length > 0 || toastableIncoming.length > 0) {
      void playMessageReceivedSound();
    }

    if (toastableIncoming.length > 0) {
      const latest = toastableIncoming[toastableIncoming.length - 1];
      const alias = messaging.aliases.find((a) =>
        phonesMatchShell(a.contactPhone, latest.fromPhone)
      );
      const acc = messaging.accounts.find((a) =>
        phonesMatchShell(a.phone, latest.fromPhone)
      );
      const identity = resolveChatContactIdentity({
        phone: latest.fromPhone,
        aliasName: alias?.customName,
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
    account?.phone,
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
      if (account?.phone) {
        markConversationReadSmart(account.phone, target, {
          force: true,
        });
      }
      if (pathname === "/" && onSelectChatFromToast) {
        onSelectChatFromToast(target);
      } else {
        router.push(`/?phone=${encodeURIComponent(target)}`);
      }
    },
    [account?.phone, pathname, onSelectChatFromToast, router]
  );

  const handleMarkReadFromToast = useCallback(
    (target: string) => {
      if (account?.phone) {
        markConversationReadSmart(account.phone, target, {
          force: true,
        });
      }
      setIncomingToast(null);
    },
    [account?.phone]
  );

  const handleMutePeerFromToast = useCallback(
    (target: string) => {
      if (account?.phone) {
        mutePeerNotifications(account.phone, target);
      }
      setIncomingToast(null);
    },
    [account?.phone]
  );

  async function handleUpdateOwnProfile(e: FormEvent) {
    e.preventDefault();
    if (!account || !profileNameInput.trim()) return;
    const res = await fetch("/api/messaging/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: account.id,
        role: "client",
        name: profileNameInput.trim(),
        phone: account.phone,
      }),
    });
    const data = (await res.json()) as { account?: ClientAccount };
    if (res.ok && data.account) {
      const merged: ClientAccount = {
        ...account,
        ...data.account,
        username: data.account.username ?? account.username,
        email: data.account.email ?? account.email,
        phoneVerified: data.account.phoneVerified ?? account.phoneVerified,
        hasPassword: account.hasPassword,
      };
      const saved = saveClientAccountCache(merged, {
        avatarResolved: true,
      });
      onAccountUpdate?.(saved);
      setAccountOpen(false);
    }
  }

  async function handleAvatarUpload(file: File | undefined) {
    if (!file || !account) return;
    setUploadingAvatar(true);
    try {
      markLocalAvatarMutation();
      const formData = new FormData();
      formData.append("files", file);
      const uploadRes = await fetch("/api/messaging/upload", {
        method: "POST",
        body: formData,
      });
      if (!uploadRes.ok) return;
      const uploadData = (await uploadRes.json()) as {
        attachments?: Array<{ url?: string }>;
      };
      const avatarUrl = uploadData.attachments?.[0]?.url;
      if (!avatarUrl) return;

      await cacheAvatarFile(getClientAccountScope(account), avatarUrl, file);

      const optimistic: ClientAccount = {
        ...account,
        avatarUrl,
      };
      saveClientAccountCache(optimistic, { avatarResolved: true });
      onAccountUpdate?.(optimistic);
      setPendingAvatarFile(null);

      const res = await fetch("/api/messaging/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: account.id,
          role: "client",
          name: account.name,
          phone: account.phone,
          avatarUrl,
        }),
      });
      const data = (await res.json()) as { account?: ClientAccount };
      if (res.ok && data.account) {
        const saved = saveClientAccountCache(data.account, {
          avatarResolved: true,
        });
        onAccountUpdate?.(saved);
      }
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  async function handleRemoveAvatar() {
    if (!account) return;
    setUploadingAvatar(true);
    try {
      markLocalAvatarMutation();
      const optimistic: ClientAccount = {
        ...account,
        avatarUrl: undefined,
      };
      saveClientAccountCache(optimistic, { avatarResolved: true });
      onAccountUpdate?.(optimistic);
      setPendingAvatarFile(null);

      const res = await fetch("/api/messaging/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: account.id,
          role: "client",
          name: account.name,
          phone: account.phone,
          removeAvatar: true,
        }),
      });
      const data = (await res.json()) as { account?: ClientAccount };
      if (res.ok && data.account) {
        const saved = saveClientAccountCache(data.account, {
          avatarResolved: true,
        });
        onAccountUpdate?.(saved);
      }
    } finally {
      setUploadingAvatar(false);
    }
  }

  function handleSignOut() {
    const scope = getClientAccountScope(account);
    fetch("/api/auth/logout", { method: "POST", keepalive: true }).catch(() => {});
    if (account?.phone) {
      fetch("/api/messaging/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: account.phone,
          role: "client",
          offline: true,
        }),
        keepalive: true,
      }).catch(() => {});
    }
    clearClientAvatarCache(scope || undefined);
    clearMessagingStore();
    onAccountUpdate?.(null);
    setAccountOpen(false);
    setMenuOpen(false);
    router.push("/");
  }

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  }

  const accountInitials = account?.name ? getInitials(account.name) : "";
  const effectiveAvatarUrl =
    account?.avatarUrl ||
    (isClientHydrated() && accountScope
      ? getCachedSelfAvatarUrl(accountScope)
      : undefined);

  const formattedNotifBadge =
    liveUnreadCount > 99 ? "99+" : String(liveUnreadCount);

  return (
    <div
      className={`relative w-full max-w-full overflow-x-clip ${
        mobileShowChat
          ? "max-md:min-h-0 max-md:h-full md:min-h-screen"
          : "min-h-screen"
      }`}
    >
      {/* Main Full-Screen Content */}
      <main
        className={`w-full ${
          mobileShowChat
            ? "max-md:min-h-0 max-md:p-0 md:min-h-screen"
            : account
            ? "min-h-dvh md:min-h-screen px-3 pt-16 pb-24"
            : "min-h-dvh md:min-h-screen px-3 py-4 pb-24"
        } md:px-8 md:py-6 md:pr-24 md:pb-28 lg:px-12 lg:py-8 lg:pr-24`}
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
        ownPhone={account?.phone ?? ""}
        ownName={account?.name ?? ""}
        ownRole={account?.role === "manager" ? "manager" : "client"}
        avatarCacheScope={accountScope}
        onOpenChat={handleOpenChatFromToast}
        onDismiss={handleDismissToast}
        onMarkRead={handleMarkReadFromToast}
        onMutePeer={handleMutePeerFromToast}
        onBusyChange={handleToastBusyChange}
      />

      {/* Top-Right Liquid Glass Account Circle */}
      {account && (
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
            aria-label="Profilo cliente"
            className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
          >
            {effectiveAvatarUrl || accountInitials ? (
              <ProfileAvatar
                name={account.name}
                avatarUrl={effectiveAvatarUrl}
                size="lg"
                fallback="C"
                cacheScope={accountScope}
              />
            ) : (
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-white/16 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_10px_28px_-8px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)]">
                <User className="h-5 w-5" />
              </span>
            )}
          </button>

          {accountOpen && (
            <form
              onSubmit={handleUpdateOwnProfile}
              className="pointer-events-auto w-[min(18rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-5rem)] overflow-y-auto md:w-72 md:max-h-none md:overflow-visible rounded-2xl border border-white/60 bg-white/16 p-4 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_18px_42px_-12px_rgba(15,23,42,0.28),inset_0_1px_1px_rgba(255,255,255,0.8)] space-y-3"
            >
              <div className="flex items-center justify-between border-b border-white/25 pb-2.5 gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {effectiveAvatarUrl ? (
                    <ProfileAvatar
                      name={account.name}
                      avatarUrl={effectiveAvatarUrl}
                      size="md"
                      fallback="C"
                      cacheScope={accountScope}
                      previewable
                    />
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      title="Carica foto profilo personale"
                      className="cursor-pointer transition-transform hover:scale-105"
                    >
                      <ProfileAvatar
                        name={account.name}
                        avatarUrl={effectiveAvatarUrl}
                        size="md"
                        fallback="C"
                        cacheScope={accountScope}
                      />
                    </button>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-white">
                        {account.name}
                      </span>
                      <span className="shrink-0 rounded-full border border-emerald-200/55 bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100">
                        Cliente
                      </span>
                    </div>
                    {account.username && (
                      <span className="text-[11px] font-medium text-white/85 truncate block">
                        @{account.username}
                      </span>
                    )}
                    {account.email && (
                      <span className="text-[10px] text-white/75 truncate block">
                        {account.email}
                      </span>
                    )}
                    <span className="text-[11px] text-white/80 truncate block">
                      {account.phone}{" "}
                      <span className="text-[10px] text-white/70">
                        ({account.phoneVerified ? "verificato" : "non verificato"})
                      </span>
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAccountOpen(false)}
                  className="text-white/75 hover:text-white cursor-pointer"
                  aria-label="Chiudi"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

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
                      : account.avatarUrl
                      ? "Cambia foto"
                      : "Aggiungi foto profilo"}
                  </span>
                </button>
                {account.avatarUrl && (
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
              <input
                type="text"
                required
                value={profileNameInput}
                onChange={(e) => setProfileNameInput(e.target.value)}
                placeholder="Modifica il tuo nome"
                className="w-full rounded-xl border border-white/55 bg-white/16 px-3 py-2 text-xs text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
              />
              <Link
                href="/settings"
                onClick={() => setAccountOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/45 bg-white/12 py-1.5 text-[11px] font-medium text-white/95 hover:bg-white/24 transition-colors"
              >
                <Settings className="h-3.5 w-3.5" />
                Credenziali, password e verifica telefono
              </Link>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-xl border border-white/60 bg-white/22 py-2 text-xs font-semibold text-white hover:bg-white/32 transition-colors cursor-pointer"
                >
                  Salva nome
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200/45 bg-rose-400/20 px-3 py-2 text-xs font-medium text-white hover:bg-rose-400/32 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Esci
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Bottom-Right Liquid Glass Floating Home Menu (ONLY Chat, Notifiche, Impostazioni) */}
      <div
        className={`pointer-events-none fixed bottom-4 right-4 md:bottom-6 md:right-6 z-50 flex max-w-[calc(100vw-1rem)] flex-col items-end gap-2.5 md:gap-3 ${
          mobileShowChat ? "hidden md:flex" : ""
        }`}
      >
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
                  transitionDelay: menuOpen
                    ? `${(NAV_ITEMS.length - idx) * 25}ms`
                    : "0ms",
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
                  {item.href === "/notifications" && liveUnreadCount > 0 && (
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
        </nav>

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
          {!menuOpen && liveUnreadCount > 0 && (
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
