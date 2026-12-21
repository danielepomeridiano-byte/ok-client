"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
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
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import { AvatarCropModal } from "@/components/chat/AvatarCropModal";

export interface ClientAccount {
  id: string;
  role: "manager" | "client";
  name: string;
  phone: string;
  avatarUrl?: string;
  lastSeenAt?: string;
}

interface IncomingToast {
  id: string;
  fromPhone: string;
  senderName: string;
  avatarUrl?: string;
  text: string;
  timeLabel: string;
}

interface ClientShellProps {
  children: ReactNode;
  account: ClientAccount | null;
  onAccountUpdate?: (acc: ClientAccount | null) => void;
  activeChatPhone?: string;
  mobileShowChat?: boolean;
  onSelectChatFromToast?: (phone: string) => void;
}

export const CLIENT_ACCOUNT_STORAGE_KEY = "okclient_client_app_account_v1";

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
  const [incomingToast, setIncomingToast] = useState<IncomingToast | null>(null);
  const [liveUnreadCount, setLiveUnreadCount] = useState(0);

  const seenMsgIdsRef = useRef<Set<string> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setProfileNameInput(account?.name ?? "");
  }, [account?.name]);

  // Global Online presence heartbeat when logged into Ok Client Chat
  useEffect(() => {
    if (!account?.phone) return;
    const sendHeartbeat = (offline = false) => {
      fetch("/api/messaging/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: account.phone,
          role: "client",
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
  }, [account?.phone]);

  useEffect(() => {
    installChatAudioUnlock();
    seenMsgIdsRef.current = null;
  }, [account?.phone]);

  // Global incoming message slide-in toast when not actively viewing that chat
  useEffect(() => {
    if (!account?.phone) return;
    let cancelled = false;

    const pollIncoming = async () => {
      try {
        const res = await fetch(
          `/api/messaging/messages?userPhone=${encodeURIComponent(account.phone)}`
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
              (a) => phonesMatchShell(a.phone, account.phone) && a.role === "client"
            ) ?? data.accounts.find((a) => phonesMatchShell(a.phone, account.phone));
          if (selfAcc && selfAcc.avatarUrl !== account.avatarUrl) {
            const synced: ClientAccount = {
              ...account,
              avatarUrl: selfAcc.avatarUrl,
            };
            localStorage.setItem(
              CLIENT_ACCOUNT_STORAGE_KEY,
              JSON.stringify(synced)
            );
            onAccountUpdate?.(synced);
          }
        }

        let unreadTotal = 0;
        for (const m of msgs) {
          if (phonesMatchShell(m.fromPhone, account.phone)) continue;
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
            !phonesMatchShell(m.fromPhone, account.phone)
        );

        for (const m of msgs) {
          seenMsgIdsRef.current.add(m.id);
        }

        if (unseenIncoming.length > 0) {
          void playMessageReceivedSound();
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
            fetch("/api/messaging/read", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ownerPhone: account.phone,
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
  }, [account?.phone, pathname, activeChatPhone, mobileShowChat]);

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
      localStorage.setItem(
        CLIENT_ACCOUNT_STORAGE_KEY,
        JSON.stringify(data.account)
      );
      onAccountUpdate?.(data.account);
      setAccountOpen(false);
    }
  }

  async function handleAvatarUpload(file: File | undefined) {
    if (!file || !account) return;
    setUploadingAvatar(true);
    try {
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
        localStorage.setItem(
          CLIENT_ACCOUNT_STORAGE_KEY,
          JSON.stringify(data.account)
        );
        onAccountUpdate?.(data.account);
        setPendingAvatarFile(null);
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
        localStorage.setItem(
          CLIENT_ACCOUNT_STORAGE_KEY,
          JSON.stringify(data.account)
        );
        onAccountUpdate?.(data.account);
        setPendingAvatarFile(null);
      }
    } finally {
      setUploadingAvatar(false);
    }
  }

  function handleSignOut() {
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
    localStorage.removeItem(CLIENT_ACCOUNT_STORAGE_KEY);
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

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden">
      {/* Main Full-Screen Content */}
      <main className="w-full min-h-screen px-4 py-5 pr-20 sm:px-8 sm:py-6 sm:pr-24 lg:px-12 lg:py-8 lg:pr-24 pb-28">
        {children}
      </main>

      {/* Backdrop when floating menu or account popover is open */}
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
              if (account?.phone) {
                fetch("/api/messaging/read", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ownerPhone: account.phone,
                    peerPhone: target,
                  }),
                }).catch(() => {});
              }
              if (pathname === "/" && onSelectChatFromToast) {
                onSelectChatFromToast(target);
              } else {
                router.push(`/?phone=${encodeURIComponent(target)}`);
              }
            }}
            className="flex items-start gap-3 rounded-2xl border border-white/60 bg-white/16 p-3.5 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_18px_42px_-12px_rgba(15,23,42,0.28),inset_0_1px_1px_rgba(255,255,255,0.8)] cursor-pointer hover:bg-white/24 transition-colors"
          >
            <ProfileAvatar
              name={incomingToast.senderName}
              avatarUrl={incomingToast.avatarUrl}
              size="md"
              fallback="O"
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
      {account && (
        <div className="pointer-events-none fixed top-5 right-6 z-50 flex flex-col items-end gap-2.5">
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
            {account.avatarUrl || accountInitials ? (
              <ProfileAvatar
                name={account.name}
                avatarUrl={account.avatarUrl}
                size="lg"
                fallback="C"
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
              className="pointer-events-auto w-72 rounded-2xl border border-white/60 bg-white/16 p-4 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_18px_42px_-12px_rgba(15,23,42,0.28),inset_0_1px_1px_rgba(255,255,255,0.8)] space-y-3"
            >
              <div className="flex items-center justify-between border-b border-white/25 pb-2.5 gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {account.avatarUrl ? (
                    <ProfileAvatar
                      name={account.name}
                      avatarUrl={account.avatarUrl}
                      size="md"
                      fallback="C"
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
                        avatarUrl={account.avatarUrl}
                        size="md"
                        fallback="C"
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
                    <span className="text-[11px] text-white/75 truncate block">
                      {account.phone}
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
      <div className="pointer-events-none fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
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
                  transitionDelay: menuOpen
                    ? `${(NAV_ITEMS.length - idx) * 25}ms`
                    : "0ms",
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
                  {item.href === "/notifications" && liveUnreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-sm">
                      {liveUnreadCount}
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
          className="pointer-events-auto relative flex h-15 w-15 items-center justify-center rounded-full border border-white/60 bg-white/16 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_10px_28px_-8px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-300 hover:scale-105 hover:bg-white/28 active:scale-95 cursor-pointer"
        >
          {menuOpen ? (
            <X className="h-6 w-6 transition-transform duration-200" />
          ) : (
            <Home className="h-6 w-6 transition-transform duration-200" />
          )}
          {!menuOpen && liveUnreadCount > 0 && (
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
