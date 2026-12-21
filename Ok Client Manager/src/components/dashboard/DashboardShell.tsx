"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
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
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import { AvatarCropModal } from "@/components/chat/AvatarCropModal";
import {
  installChatAudioUnlock,
  playMessageReceivedSound,
} from "@/lib/chatSounds";

interface DashboardShellProps {
  children: ReactNode;
  unreadNotifications?: number;
  activeChatPhone?: string;
  mobileShowChat?: boolean;
  onSelectChatFromToast?: (phone: string) => void;
}

interface IncomingToast {
  id: string;
  fromPhone: string;
  senderName: string;
  avatarUrl?: string;
  text: string;
  timeLabel: string;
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
  onSelectChatFromToast,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountInfo, setAccountInfo] = useState<{
    id: string;
    name: string;
    email: string;
    phone: string;
    avatarUrl?: string;
  } | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [incomingToast, setIncomingToast] = useState<IncomingToast | null>(null);
  const [liveUnreadCount, setLiveUnreadCount] = useState(0);
  const seenMsgIdsRef = useRef<Set<string> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!active || !data.user) return;
      const meta = data.user.user_metadata as
        | { full_name?: string; phone?: string; avatar_url?: string }
        | undefined;
      const email = data.user.email ?? "";
      const name =
        meta?.full_name?.trim() || (email ? email.split("@")[0] : "Account");
      const phone = meta?.phone?.trim() ?? "";
      const metaAvatarUrl = meta?.avatar_url?.trim() || undefined;
      setAccountInfo({
        id: data.user.id,
        name,
        email,
        phone,
        avatarUrl: metaAvatarUrl,
      });
      setEditName(name);
      setEditPhone(phone);
      if (phone) {
        fetch(`/api/messaging/accounts?phone=${encodeURIComponent(phone)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then(
            (accData: {
              accounts?: Array<{ role?: string; avatarUrl?: string }>;
            } | null) => {
              if (!active || !accData?.accounts) return;
              const match =
                accData.accounts.find((a) => a.role === "manager") ??
                accData.accounts[0];
              if (match?.avatarUrl) {
                setAccountInfo((prev) =>
                  prev ? { ...prev, avatarUrl: match.avatarUrl } : prev
                );
              }
            }
          )
          .catch(() => {});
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
              phone: detail.phone,
              avatarUrl: detail.avatarUrl,
            }
          : prev
      );
      setEditName(detail.name);
      setEditPhone(detail.phone);
    };
    window.addEventListener("okclient-account-updated", onAccountUpdated);

    return () => {
      active = false;
      window.removeEventListener("okclient-account-updated", onAccountUpdated);
    };
  }, []);

  // Global Online presence heartbeat for Manager whenever inside the app
  useEffect(() => {
    if (!accountInfo?.phone) return;
    const sendHeartbeat = (offline = false) => {
      fetch("/api/messaging/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: accountInfo.phone,
          role: "manager",
          offline,
        }),
        keepalive: offline,
      }).catch(() => {});
    };

    sendHeartbeat(false);
    const timer = setInterval(() => sendHeartbeat(false), 10_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") sendHeartbeat(false);
    };
    const onUnload = () => sendHeartbeat(true);

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", onUnload);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [accountInfo?.phone]);

  // Reset seen-message baseline when the signed-in phone changes and unlock audio
  useEffect(() => {
    installChatAudioUnlock();
    seenMsgIdsRef.current = null;
  }, [accountInfo?.phone]);

  // Global incoming message notifications (suppressed ONLY when inside that exact person's chat)
  useEffect(() => {
    if (!accountInfo?.phone) return;
    let cancelled = false;

    const pollIncoming = async () => {
      try {
        const res = await fetch(
          `/api/messaging/messages?userPhone=${encodeURIComponent(
            accountInfo.phone
          )}`
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          messages?: Array<{
            id: string;
            fromPhone: string;
            senderName: string;
            text: string;
            attachment?: { name: string };
            attachments?: Array<{ name: string }>;
            createdAt: string;
            timeLabel: string;
          }>;
          aliases?: Array<{ contactPhone: string; customName: string }>;
          accounts?: Array<{ phone: string; role?: string; name: string; avatarUrl?: string }>;
          readCursors?: Array<{ peerPhone: string; lastReadAt: string }>;
        };
        const msgs = Array.isArray(data.messages) ? data.messages : [];
        const cursors = Array.isArray(data.readCursors) ? data.readCursors : [];

        if (Array.isArray(data.accounts)) {
          const selfAcc =
            data.accounts.find(
              (a) => phonesMatchShell(a.phone, accountInfo.phone) && a.role === "manager"
            ) ?? data.accounts.find((a) => phonesMatchShell(a.phone, accountInfo.phone));
          if (selfAcc) {
            setAccountInfo((prev) =>
              prev && prev.avatarUrl !== selfAcc.avatarUrl
                ? { ...prev, avatarUrl: selfAcc.avatarUrl }
                : prev
            );
          }
        }

        // Compute total unread messages across contacts
        let unreadTotal = 0;
        for (const m of msgs) {
          if (phonesMatchShell(m.fromPhone, accountInfo.phone)) continue;
          const cursor = cursors.find((c) =>
            phonesMatchShell(c.peerPhone, m.fromPhone)
          );
          if (!cursor || m.createdAt > cursor.lastReadAt) {
            unreadTotal += 1;
          }
        }
        setLiveUnreadCount(unreadTotal);

        if (seenMsgIdsRef.current === null) {
          seenMsgIdsRef.current = new Set(msgs.map((m) => m.id));
          return;
        }

        const unseenIncoming = msgs.filter(
          (m) =>
            !seenMsgIdsRef.current!.has(m.id) &&
            !phonesMatchShell(m.fromPhone, accountInfo.phone)
        );

        for (const m of msgs) {
          seenMsgIdsRef.current.add(m.id);
        }

        if (unseenIncoming.length > 0) {
          void playMessageReceivedSound();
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

          // Auto-mark as read for messages arriving in the currently open chat
          const viewedSenders = Array.from(
            new Set(
              unseenIncoming
                .filter((m) => isViewingPeer(m.fromPhone))
                .map((m) => m.fromPhone)
            )
          );
          for (const sender of viewedSenders) {
            fetch("/api/messaging/read", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ownerPhone: accountInfo.phone,
                peerPhone: sender,
              }),
            }).catch(() => {});
          }

          const notViewedIncoming = unseenIncoming.filter(
            (m) => !isViewingPeer(m.fromPhone)
          );

          if (notViewedIncoming.length > 0) {
            const latest = notViewedIncoming[notViewedIncoming.length - 1];
            const alias = data.aliases?.find((a) =>
              phonesMatchShell(a.contactPhone, latest.fromPhone)
            );
            const acc = data.accounts?.find((a) =>
              phonesMatchShell(a.phone, latest.fromPhone)
            );
            const displayName =
              alias?.customName ||
              acc?.name ||
              latest.senderName ||
              latest.fromPhone;
            const firstAttName =
              latest.attachments?.[0]?.name || latest.attachment?.name;
            const preview =
              latest.text ||
              (firstAttName ? `📎 ${firstAttName}` : "Nuovo messaggio");

            setIncomingToast({
              id: latest.id,
              fromPhone: latest.fromPhone,
              senderName: displayName,
              avatarUrl: acc?.avatarUrl,
              text: preview,
              timeLabel: latest.timeLabel,
            });

            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
            toastTimerRef.current = setTimeout(() => {
              setIncomingToast(null);
            }, 6000);
          }
        }
      } catch {
        // ignore
      }
    };

    pollIncoming();
    const interval = setInterval(pollIncoming, 2000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [accountInfo?.phone, pathname, activeChatPhone, mobileShowChat]);

  async function handleSaveAccountProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!accountInfo || !editName.trim()) return;
    const nextName = editName.trim();
    const nextPhone = editPhone.trim();

    await persistManagerProfile({
      id: accountInfo.id,
      email: accountInfo.email,
      name: nextName,
      phone: nextPhone,
      avatarUrl: accountInfo.avatarUrl,
    });

    setAccountInfo({ ...accountInfo, name: nextName, phone: nextPhone });
    setEditingProfile(false);
  }

  async function handleAvatarUpload(file: File | undefined) {
    if (!file || !accountInfo) return;
    setUploadingAvatar(true);
    try {
      const avatarUrl = await uploadProfileAvatarFile(file);
      if (!avatarUrl) return;

      await persistManagerProfile({
        id: accountInfo.id,
        email: accountInfo.email,
        name: accountInfo.name,
        phone: accountInfo.phone,
        avatarUrl,
      });
      setAccountInfo((prev) => (prev ? { ...prev, avatarUrl } : prev));
      setPendingAvatarFile(null);
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  async function handleRemoveAvatar() {
    if (!accountInfo) return;
    setUploadingAvatar(true);
    try {
      await persistManagerProfile({
        id: accountInfo.id,
        email: accountInfo.email,
        name: accountInfo.name,
        phone: accountInfo.phone,
        avatarUrl: undefined,
      });
      setAccountInfo((prev) => (prev ? { ...prev, avatarUrl: undefined } : prev));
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
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden">
      {/* Full-Screen Content */}
      <main className="w-full min-h-screen px-4 py-6 pr-20 sm:px-8 sm:py-8 sm:pr-24 lg:px-12 lg:py-10 lg:pr-24 pb-28">
        {children}
      </main>

      {/* Backdrop when floating menu or account menu is open */}
      {(menuOpen || accountOpen) && (
        <div
          className="fixed inset-0 z-40 bg-transparent transition-opacity"
          onClick={() => {
            setMenuOpen(false);
            setAccountOpen(false);
          }}
          aria-hidden="true"
        />
      )}

      {/* Top-Right Slide-In Liquid Glass Message Notification */}
      {incomingToast && (
        <div className="fixed top-20 right-6 z-[70] w-80 max-w-[calc(100vw-3rem)] animate-slide-in-right">
          <div
            onClick={() => {
              const target = incomingToast.fromPhone;
              setIncomingToast(null);
              if (accountInfo?.phone) {
                fetch("/api/messaging/read", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ownerPhone: accountInfo.phone,
                    peerPhone: target,
                  }),
                }).catch(() => {});
              }
              if (pathname.startsWith("/dashboard/chat") && onSelectChatFromToast) {
                onSelectChatFromToast(target);
              } else {
                router.push(`/dashboard/chat?phone=${encodeURIComponent(target)}`);
              }
            }}
            className="flex items-start gap-3 rounded-2xl border border-white/60 bg-white/16 p-3.5 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_18px_42px_-12px_rgba(15,23,42,0.28),inset_0_1px_1px_rgba(255,255,255,0.8)] cursor-pointer hover:bg-white/24 transition-colors"
          >
            <ProfileAvatar
              name={incomingToast.senderName}
              avatarUrl={incomingToast.avatarUrl}
              size="md"
              fallback="C"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-white">
                  {incomingToast.senderName}
                </p>
                <span className="shrink-0 text-[10px] text-white/75">
                  {incomingToast.timeLabel}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-white/85">
                {incomingToast.text}
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIncomingToast(null);
              }}
              className="text-white/70 hover:text-white cursor-pointer"
              aria-label="Chiudi notifica"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Top-Right Liquid Glass Account Circle */}
      <div className="pointer-events-none fixed top-5 right-6 z-50 flex flex-col items-end gap-2.5">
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
          {accountInfo?.avatarUrl || initials ? (
            <ProfileAvatar
              name={accountInfo?.name || "Account"}
              avatarUrl={accountInfo?.avatarUrl}
              size="lg"
              fallback="A"
            />
          ) : (
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-white/16 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_10px_28px_-8px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)]">
              <User className="h-5 w-5" />
            </span>
          )}
        </button>

        {accountOpen && (
          <div className="pointer-events-auto w-72 rounded-2xl border border-white/60 bg-white/16 p-3.5 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_18px_42px_-12px_rgba(15,23,42,0.28),inset_0_1px_1px_rgba(255,255,255,0.8)] space-y-2.5">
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
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-xl border border-white/60 bg-white/24 py-1.5 text-xs font-semibold text-white hover:bg-white/35 cursor-pointer"
                  >
                    Salva
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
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
                      {accountInfo?.email && (
                        <p className="truncate text-xs text-white/75">
                          {accountInfo.email}
                        </p>
                      )}
                      {accountInfo?.phone && (
                        <p className="truncate text-xs text-white/80 mt-0.5">
                          {accountInfo.phone}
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
      <div className="pointer-events-none fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
        {/* Expanding smaller Liquid Glass circles */}
        <nav
          aria-label="Menu rapido"
          className={`flex flex-col items-end gap-2.5 transition-all duration-300 origin-bottom-right ${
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
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] transition-all shadow-[0_8px_22px_-6px_rgba(15,23,42,0.18),inset_0_1px_1px_rgba(255,255,255,0.8)] ${
                    active
                      ? "bg-white/28 border-white/80 text-white"
                      : "bg-white/16 border-white/60 text-white/95 group-hover:bg-white/26"
                  }`}
                >
                  {item.label}
                </span>

                <span
                  className={`relative flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] transition-all shadow-[0_10px_28px_-8px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] group-hover:scale-105 ${
                    active
                      ? "bg-white/30 border-white/85 text-white"
                      : "bg-white/16 border-white/60 text-white group-hover:bg-white/28"
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  {item.href === "/dashboard/notifications" &&
                    liveUnreadCount + unreadNotifications > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-sm">
                        {liveUnreadCount + unreadNotifications}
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
            <span className="rounded-full border border-white/60 bg-white/16 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] transition-all shadow-[0_8px_22px_-6px_rgba(15,23,42,0.18),inset_0_1px_1px_rgba(255,255,255,0.8)] group-hover:bg-rose-400/28">
              Esci
            </span>
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-white/16 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] transition-all shadow-[0_10px_28px_-8px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] group-hover:scale-105 group-hover:bg-rose-400/32">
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
          className="pointer-events-auto relative flex h-15 w-15 items-center justify-center rounded-full border border-white/60 bg-white/16 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_10px_28px_-8px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-300 hover:scale-105 hover:bg-white/28 active:scale-95 cursor-pointer"
        >
          {menuOpen ? (
            <X className="h-6 w-6 transition-transform duration-200" />
          ) : (
            <Home className="h-6 w-6 transition-transform duration-200" />
          )}
          {!menuOpen && liveUnreadCount + unreadNotifications > 0 && (
            <span className="absolute top-0.5 right-0.5 h-3 w-3 rounded-full bg-rose-500 ring-2 ring-white/80" />
          )}
        </button>
      </div>
      <AvatarCropModal
        file={pendingAvatarFile}
        saving={uploadingAvatar}
        onCancel={() => setPendingAvatarFile(null)}
        onConfirm={handleAvatarUpload}
      />
    </div>
  );
}
