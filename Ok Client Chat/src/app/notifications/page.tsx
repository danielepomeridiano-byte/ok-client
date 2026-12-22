"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, ChevronDown, ChevronUp, MessageCircle } from "lucide-react";
import {
  CLIENT_ACCOUNT_STORAGE_KEY,
  ClientShell,
  type ClientAccount,
} from "@/components/ClientShell";
import {
  getInitialClientAccount,
  saveClientAccountCache,
} from "@/lib/avatarCache";
import {
  publicUserToClientAccount,
  type AuthPublicUserPayload,
} from "@/lib/authFormat";
import {
  markConversationReadSmart,
  useMessagingSync,
  type MessagingMessage,
} from "@/lib/messagingStore";
import { resolveChatContactIdentity } from "@/lib/chatContactDisplay";

type NotificationMessage = MessagingMessage;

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

export default function ClientNotificationsPage() {
  const router = useRouter();
  const [account, setAccount] = useState<ClientAccount | null>(() =>
    getInitialClientAccount()
  );
  const [ready, setReady] = useState(() => Boolean(getInitialClientAccount()));
  const messaging = useMessagingSync(account?.phone);
  const messages = messaging.messages;
  const aliases = messaging.aliases;
  const accounts = messaging.accounts;
  const readCursors = messaging.readCursors;
  const [expandedPhones, setExpandedPhones] = useState<Record<string, boolean>>(
    {}
  );

  useEffect(() => {
    let localAcc: ClientAccount | null = null;
    try {
      const saved = localStorage.getItem(CLIENT_ACCOUNT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ClientAccount;
        if (parsed?.phone) {
          localAcc = parsed;
          setAccount(parsed);
        }
      }
    } catch {
      // ignore
    }
    setReady(true);

    let cancelled = false;
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { user?: AuthPublicUserPayload | null } | null) => {
        if (cancelled || !data?.user) return;
        const synced = publicUserToClientAccount(data.user, localAcc ?? undefined);
        if (synced.phone) {
          const savedAcc = saveClientAccountCache(synced, { avatarResolved: true });
          setAccount(savedAcc);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const groups = useMemo<NotificationGroup[]>(() => {
    if (!account?.phone) return [];
    const byPeer = new Map<string, NotificationMessage[]>();

    for (const m of messages) {
      if (phonesMatch(m.fromPhone, account.phone)) continue;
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

    const result: NotificationGroup[] = [];
    for (const [peerPhone, msgs] of byPeer.entries()) {
      msgs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const latest = msgs[0];
      const alias = aliases.find((a) => phonesMatch(a.contactPhone, peerPhone));
      const acc = accounts.find((a) => phonesMatch(a.phone, peerPhone));
      const identity = resolveChatContactIdentity({
        phone: peerPhone,
        aliasName: alias?.customName,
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
  }, [account?.phone, messages, readCursors, aliases, accounts]);

  function handleOpenGroup(peerPhone: string) {
    if (account?.phone) {
      markConversationReadSmart(account.phone, peerPhone, { force: true });
    }
    router.push(`/?phone=${encodeURIComponent(peerPhone)}`);
  }

  function toggleExpand(peerPhone: string) {
    setExpandedPhones((prev) => ({
      ...prev,
      [peerPhone]: !prev[peerPhone],
    }));
  }

  if (!ready) return null;

  return (
    <ClientShell account={account} onAccountUpdate={setAccount}>
      <div className="mx-auto w-full max-w-[1100px] space-y-6">
        {!account ? (
          <div className="rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-6 md:p-10 text-center text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] space-y-4">
            <p className="text-sm text-white/85">
              Accedi nella sezione Chat per visualizzare le notifiche.
            </p>
            <Link
              href="/"
              className="inline-block rounded-2xl border border-white/60 bg-white/22 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/32"
            >
              Vai alla Chat
            </Link>
          </div>
        ) : (
          <div className="rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_12px_32px_-10px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] divide-y divide-white/25 overflow-hidden">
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
                Nessuna notifica al momento.
              </div>
            )}
          </div>
        )}
      </div>
    </ClientShell>
  );
}
