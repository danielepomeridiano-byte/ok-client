"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, ChevronDown, ChevronUp, MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { GlassCard } from "@/components/ui/GlassCard";

interface SharedMessage {
  id: string;
  fromPhone: string;
  toPhone: string;
  senderName: string;
  text: string;
  attachment?: { name: string };
  attachments?: Array<{ name: string }>;
  createdAt: string;
  timeLabel: string;
}

interface NotificationGroup {
  peerPhone: string;
  displayName: string;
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

export default function NotificationsPage() {
  const router = useRouter();
  const [myPhone, setMyPhone] = useState("");
  const [messages, setMessages] = useState<SharedMessage[]>([]);
  const [aliases, setAliases] = useState<
    Array<{ contactPhone: string; customName: string }>
  >([]);
  const [accounts, setAccounts] = useState<
    Array<{ phone: string; name: string }>
  >([]);
  const [readCursors, setReadCursors] = useState<
    Array<{ peerPhone: string; lastReadAt: string }>
  >([]);
  const [expandedPhones, setExpandedPhones] = useState<Record<string, boolean>>(
    {}
  );

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      const meta = data.user.user_metadata as { phone?: string } | undefined;
      if (meta?.phone) setMyPhone(meta.phone.trim());
    });
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!myPhone) return;
    try {
      const res = await fetch(
        `/api/messaging/messages?userPhone=${encodeURIComponent(myPhone)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        messages?: SharedMessage[];
        aliases?: Array<{ contactPhone: string; customName: string }>;
        accounts?: Array<{ phone: string; name: string }>;
        readCursors?: Array<{ peerPhone: string; lastReadAt: string }>;
      };
      if (Array.isArray(data.messages)) setMessages(data.messages);
      if (Array.isArray(data.aliases)) setAliases(data.aliases);
      if (Array.isArray(data.accounts)) setAccounts(data.accounts);
      if (Array.isArray(data.readCursors)) setReadCursors(data.readCursors);
    } catch {
      // ignore
    }
  }, [myPhone]);

  useEffect(() => {
    if (!myPhone) return;
    loadNotifications();
    const timer = setInterval(loadNotifications, 2000);
    return () => clearInterval(timer);
  }, [myPhone, loadNotifications]);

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

    const result: NotificationGroup[] = [];
    for (const [peerPhone, msgs] of byPeer.entries()) {
      msgs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const latest = msgs[0];
      const alias = aliases.find((a) => phonesMatch(a.contactPhone, peerPhone));
      const acc = accounts.find((a) => phonesMatch(a.phone, peerPhone));
      const displayName =
        alias?.customName || acc?.name || latest.senderName || peerPhone;

      result.push({
        peerPhone,
        displayName,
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

  async function handleOpenGroup(peerPhone: string) {
    if (myPhone) {
      await fetch("/api/messaging/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerPhone: myPhone, peerPhone }),
      }).catch(() => {});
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
        <GlassCard intensity="strong" className="divide-y divide-white/25 overflow-hidden">
          {groups.map((group) => {
            const isExpanded = Boolean(expandedPhones[group.peerPhone]);
            const latestPreview = group.messages[0]?.preview ?? "";

            return (
              <div
                key={group.peerPhone}
                onClick={() => handleOpenGroup(group.peerPhone)}
                className="p-4 sm:p-5 bg-white/10 hover:bg-white/20 cursor-pointer transition-colors space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/60 bg-white/18 text-xs font-bold text-white">
                      {getInitials(group.displayName) || (
                        <MessageCircle className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-white truncate">
                          {group.displayName}
                        </p>
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white">
                          {group.count}
                        </span>
                      </div>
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
                    className="ml-13 space-y-1.5 rounded-2xl border border-white/35 bg-white/10 p-3"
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
            <div className="p-12 text-center text-sm text-white/75 flex flex-col items-center gap-2">
              <Bell className="h-6 w-6 text-white/60" />
              Nessuna notifica al momento.
            </div>
          )}
        </GlassCard>
      </div>
    </DashboardShell>
  );
}
