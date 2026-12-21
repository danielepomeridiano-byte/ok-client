"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  MessageCircle,
  Search,
  Send,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { GlassModal } from "@/components/ui/GlassModal";
import { GlassButton } from "@/components/ui/GlassButton";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import { PostPreviewCard } from "@/components/posts/PostPreviewCard";
import {
  formatPostShareTextClient,
  toPostPreviewClient,
  type SocialPost,
} from "@/lib/postTypes";

interface ShareClientOption {
  phone: string;
  name: string;
  avatarUrl?: string;
  subtitle?: string;
}

interface SharePostModalProps {
  open: boolean;
  post: SocialPost | null;
  onClose: () => void;
  onShared?: (updatedPost: SocialPost, recipients: ShareClientOption[]) => void;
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

export function SharePostModal({
  open,
  post,
  onClose,
  onShared,
}: SharePostModalProps) {
  const router = useRouter();
  const [manager, setManager] = useState<{ name: string; phone: string } | null>(
    null
  );
  const [clients, setClients] = useState<ShareClientOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedPhones, setSelectedPhones] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<ShareClientOption[] | null>(null);

  useEffect(() => {
    if (!open) return;
    setSearch("");
    setSelectedPhones([]);
    setNote("");
    setError(null);
    setSentTo(null);
    setLoading(true);

    let active = true;
    const supabase = createClient();

    (async () => {
      try {
        const { data: userData } = await supabase.auth.getUser();
        const meta = userData.user?.user_metadata as
          | { full_name?: string; phone?: string }
          | undefined;
        const email = userData.user?.email ?? "";
        const managerName =
          meta?.full_name?.trim() || (email ? email.split("@")[0] : "Manager");
        const managerPhone = meta?.phone?.trim() ?? "";
        if (active) setManager({ name: managerName, phone: managerPhone });

        const collected: ShareClientOption[] = [];
        const addOption = (opt: ShareClientOption) => {
          const cleanPhone = opt.phone.trim();
          if (!cleanPhone) return;
          if (managerPhone && phonesMatch(cleanPhone, managerPhone)) return;
          if (collected.some((c) => phonesMatch(c.phone, cleanPhone))) return;
          collected.push({ ...opt, phone: cleanPhone });
        };

        // 1) Accounts & aliases from shared messaging DB
        if (managerPhone) {
          const res = await fetch(
            `/api/messaging/messages?userPhone=${encodeURIComponent(managerPhone)}`
          );
          if (res.ok) {
            const data = (await res.json()) as {
              accounts?: Array<{
                role?: string;
                name?: string;
                phone?: string;
                avatarUrl?: string;
              }>;
              aliases?: Array<{ contactPhone: string; customName: string }>;
            };
            const aliases = Array.isArray(data.aliases) ? data.aliases : [];
            for (const acc of data.accounts ?? []) {
              if (!acc.phone || acc.role === "manager") continue;
              const alias = aliases.find((a) =>
                phonesMatch(a.contactPhone, acc.phone!)
              );
              addOption({
                phone: acc.phone,
                name: alias?.customName || acc.name || acc.phone,
                avatarUrl: acc.avatarUrl,
                subtitle: "Collegato in chat",
              });
            }
          }
        }

        // 2) Supabase clients
        const { data: dbClients } = await supabase
          .from("clients")
          .select("id, name, contact_email, phone")
          .order("created_at", { ascending: false });
        if (Array.isArray(dbClients)) {
          for (const c of dbClients) {
            if (!c.phone) continue;
            addOption({
              phone: String(c.phone),
              name: String(c.name ?? c.phone),
              subtitle: c.contact_email ? String(c.contact_email) : "Cliente",
            });
          }
        }

        // 3) Local mock clients
        try {
          const raw = localStorage.getItem("okclient_mock_db_clients");
          if (raw) {
            const parsed = JSON.parse(raw) as Array<{
              name?: string;
              contact_email?: string;
              phone?: string;
            }>;
            if (Array.isArray(parsed)) {
              for (const c of parsed) {
                if (!c.phone) continue;
                addOption({
                  phone: c.phone,
                  name: c.name || c.phone,
                  subtitle: c.contact_email || "Cliente",
                });
              }
            }
          }
        } catch {
          // ignore
        }

        if (active) setClients(collected);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [open]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.subtitle ?? "").toLowerCase().includes(q)
    );
  }, [clients, search]);

  function togglePhone(phone: string) {
    setSelectedPhones((prev) =>
      prev.includes(phone) ? prev.filter((p) => p !== phone) : [...prev, phone]
    );
  }

  async function handleSend() {
    if (!post || selectedPhones.length === 0) return;
    if (!manager?.phone) {
      setError(
        "Configura prima il tuo numero di telefono nel profilo per inviare messaggi in chat."
      );
      return;
    }

    setSending(true);
    setError(null);
    const chosen = clients.filter((c) => selectedPhones.includes(c.phone));
    const shareText = formatPostShareTextClient(post, note);
    const attachments = post.imageUrl
      ? [
          {
            id: post.imageId,
            name: post.imageName || `${post.title || "post"}.png`,
            mimeType: post.imageMimeType || "image/png",
            size: post.imageSize || 0,
            url: post.imageUrl,
          },
        ]
      : [];

    try {
      let latestPost = post;
      for (const recipient of chosen) {
        const msgRes = await fetch("/api/messaging/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fromPhone: manager.phone,
            toPhone: recipient.phone,
            senderRole: "manager",
            senderName: manager.name,
            text: shareText,
            attachments,
            postPreview: toPostPreviewClient(post),
          }),
        });
        if (!msgRes.ok) {
          throw new Error(`Errore durante l'invio a ${recipient.name}.`);
        }

        const patchRes = await fetch(`/api/posts/${encodeURIComponent(post.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "inviato",
            addShare: {
              clientName: recipient.name,
              clientPhone: recipient.phone,
              sharedAt: new Date().toISOString(),
            },
          }),
        });
        if (patchRes.ok) {
          const data = (await patchRes.json()) as { post?: SocialPost };
          if (data.post) latestPost = data.post;
        }
      }

      setSentTo(chosen);
      onShared?.(latestPost, chosen);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Impossibile inviare il post."
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <GlassModal
      open={open && Boolean(post)}
      onClose={onClose}
      title="Condividi post in chat"
      subtitle="Scegli uno o più clienti a cui inviare il post completo di anteprima."
      maxWidthClass="max-w-3xl"
    >
      {post &&
        (sentTo ? (
          <div className="space-y-4 py-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-200/60 bg-emerald-400/22 text-emerald-50">
              <Check className="h-7 w-7" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">
                Post inviato in chat!
              </h3>
              <p className="mt-1 text-sm text-white/80">
                Condiviso con{" "}
                {sentTo.map((c) => c.name).join(", ")}.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {sentTo.length === 1 && (
                <GlassButton
                  onClick={() => {
                    onClose();
                    router.push(
                      `/dashboard/chat?phone=${encodeURIComponent(
                        sentTo[0].phone
                      )}`
                    );
                  }}
                >
                  <MessageCircle className="h-4 w-4" />
                  Apri chat con {sentTo[0].name}
                </GlassButton>
              )}
              <GlassButton variant="secondary" onClick={onClose}>
                Chiudi
              </GlassButton>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-[1.15fr_0.95fr]">
            {/* Left: Client selector */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/65" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cerca cliente per nome o telefono..."
                  className="w-full rounded-2xl border border-white/50 bg-white/12 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
                />
              </div>

              <div className="liquid-glass-scroll max-h-60 space-y-1.5 overflow-y-auto pr-1">
                {loading ? (
                  <p className="py-6 text-center text-xs text-white/75">
                    Caricamento clienti...
                  </p>
                ) : filteredClients.length === 0 ? (
                  <div className="rounded-2xl border border-white/25 bg-white/8 px-4 py-6 text-center text-xs text-white/75">
                    <Users className="mx-auto mb-2 h-5 w-5 opacity-70" />
                    Nessun cliente trovato con un numero di telefono.
                  </div>
                ) : (
                  filteredClients.map((client) => {
                    const selected = selectedPhones.includes(client.phone);
                    return (
                      <button
                        key={client.phone}
                        type="button"
                        onClick={() => togglePhone(client.phone)}
                        className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                          selected
                            ? "border-sky-200/75 bg-sky-300/22 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65)]"
                            : "border-white/25 bg-white/8 hover:bg-white/16"
                        }`}
                      >
                        <ProfileAvatar
                          name={client.name}
                          avatarUrl={client.avatarUrl}
                          size="md"
                          fallback="C"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white">
                            {client.name}
                          </p>
                          <p className="truncate text-[11px] text-white/75">
                            {client.phone}
                            {client.subtitle ? ` • ${client.subtitle}` : ""}
                          </p>
                        </div>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            selected
                              ? "border-white bg-white text-slate-900"
                              : "border-white/50 bg-transparent"
                          }`}
                        >
                          {selected && <Check className="h-3.5 w-3.5" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/85">
                  Messaggio aggiuntivo (opzionale)
                </label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Es. Ciao! Ecco la bozza del post per domani, fammi sapere se approvi."
                  className="w-full rounded-2xl border border-white/45 bg-white/12 px-3 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/60 resize-none"
                />
              </div>

              {error && (
                <p className="rounded-xl border border-rose-200/50 bg-rose-400/20 px-3 py-2 text-xs text-rose-50">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <GlassButton variant="secondary" size="sm" onClick={onClose}>
                  Annulla
                </GlassButton>
                <GlassButton
                  size="sm"
                  disabled={sending || selectedPhones.length === 0}
                  onClick={() => void handleSend()}
                >
                  <Send className="h-3.5 w-3.5" />
                  {sending
                    ? "Invio..."
                    : selectedPhones.length > 0
                      ? `Invia (${selectedPhones.length})`
                      : "Invia in chat"}
                </GlassButton>
              </div>
            </div>

            {/* Right: Preview */}
            <div className="flex flex-col items-center justify-start gap-2 rounded-2xl border border-white/25 bg-white/6 p-3">
              <p className="w-full text-[11px] font-semibold uppercase tracking-wider text-white/70">
                Anteprima in chat
              </p>
              <PostPreviewCard
                post={toPostPreviewClient(post)}
                authorName={manager?.name || "OkClient"}
                compact
              />
            </div>
          </div>
        ))}
    </GlassModal>
  );
}
