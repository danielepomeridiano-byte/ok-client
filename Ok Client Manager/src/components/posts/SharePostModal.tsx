"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Send,
  UserPlus,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { GlassModal } from "@/components/ui/GlassModal";
import { GlassButton } from "@/components/ui/GlassButton";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import { PostPreviewCard } from "@/components/posts/PostPreviewCard";
import { ShareApprovalToggle } from "@/components/posts/ShareApprovalToggle";
import {
  formatPostShareTextClient,
  toPostPreviewClient,
  type SharedPostPreview,
  type SocialPost,
} from "@/lib/postTypes";
import { normalizeItalianPhone, toWhatsAppDigits } from "@/lib/whatsappPhone";
import { resolveChatContactIdentity } from "@/lib/chatContactDisplay";
import { setCachedClients } from "@/lib/sectionCache";

interface ShareClientOption {
  phone: string;
  name: string;
  avatarUrl?: string;
  avatarSeed?: string;
  subtitle?: string;
  roleLabel?: string;
}

interface ManagedClientRecord {
  id: string;
  name: string;
  contact_email: string;
  phone: string;
  public_token: string;
}

interface WhatsAppShareResult {
  clientName: string;
  normalizedPhone: string;
  reviewUrl: string;
  whatsappUrl: string;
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

function isDeletedOrArchivedRecord(record: unknown): boolean {
  if (!record || typeof record !== "object") return false;
  const r = record as Record<string, unknown>;
  if (
    r.deleted === true ||
    r.archived === true ||
    r.isDeleted === true ||
    r.is_deleted === true ||
    r.isArchived === true ||
    r.is_archived === true
  ) {
    return true;
  }
  if (
    Boolean(r.deletedAt) ||
    Boolean(r.deleted_at) ||
    Boolean(r.archivedAt) ||
    Boolean(r.archived_at)
  ) {
    return true;
  }
  const status =
    typeof r.status === "string" ? r.status.trim().toLowerCase() : "";
  return status === "deleted" || status === "archived";
}

function hasValidContactPhone(raw?: string | null): boolean {
  if (typeof raw !== "string") return false;
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 6 && digits.length <= 15;
}

export function SharePostModal({
  open,
  post,
  onClose,
  onShared,
}: SharePostModalProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"chat" | "whatsapp">("chat");
  const [manager, setManager] = useState<{ name: string; phone: string } | null>(
    null
  );
  const [clients, setClients] = useState<ShareClientOption[]>([]);
  const [managedClients, setManagedClients] = useState<ManagedClientRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedPhones, setSelectedPhones] = useState<string[]>([]);
  const [includeApprovalButtons, setIncludeApprovalButtons] = useState(true);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<ShareClientOption[] | null>(null);

  // WhatsApp associate/create client state
  const [waSearch, setWaSearch] = useState("");
  const [showCreateClient, setShowCreateClient] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [newClientPhone, setNewClientPhone] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  const [waSubmittingId, setWaSubmittingId] = useState<string | null>(null);
  const [waError, setWaError] = useState<string | null>(null);
  const [waResult, setWaResult] = useState<WhatsAppShareResult | null>(null);
  const [missingPhoneClientId, setMissingPhoneClientId] = useState<string | null>(
    null
  );
  const [missingPhoneDraft, setMissingPhoneDraft] = useState("");
  const [copiedReviewLink, setCopiedReviewLink] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode("chat");
    setSearch("");
    setSelectedPhones([]);
    setIncludeApprovalButtons(true);
    setNote("");
    setError(null);
    setSentTo(null);
    setWaSearch("");
    setShowCreateClient(false);
    setNewClientName("");
    setNewClientPhone("");
    setNewClientEmail("");
    setWaSubmittingId(null);
    setWaError(null);
    setWaResult(null);
    setMissingPhoneClientId(null);
    setMissingPhoneDraft("");
    setCopiedReviewLink(false);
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
        const managerPhone =
          (userData.user as { phone?: string } | null)?.phone?.trim() ||
          meta?.phone?.trim() ||
          "";
        if (active) setManager({ name: managerName, phone: managerPhone });

        // 1) Manager's real clients from D1 (app_clients), filtering out deleted/archived
        const { data: dbClients } = await supabase
          .from("clients")
          .select("id, name, contact_email, phone, public_token")
          .order("created_at", { ascending: false });
        const dbList: ManagedClientRecord[] = [];
        const excludedPhones: string[] = [];
        if (Array.isArray(dbClients)) {
          for (const c of dbClients) {
            if (isDeletedOrArchivedRecord(c)) {
              const p = String(c.phone ?? "").trim();
              if (p) excludedPhones.push(p);
              continue;
            }
            dbList.push({
              id: String(c.id),
              name: String(c.name ?? "Cliente"),
              contact_email: String(c.contact_email ?? ""),
              phone: String(c.phone ?? ""),
              public_token: String(c.public_token ?? ""),
            });
          }
        }

        // 2) Accounts & aliases from shared messaging DB
        type RawAccount = {
          role?: "manager" | "client";
          name?: string;
          username?: string;
          phone?: string;
          avatarUrl?: string;
          deleted?: boolean;
          archived?: boolean;
          isDeleted?: boolean;
        };
        type RawAlias = {
          contactPhone?: string;
          customName?: string;
          deleted?: boolean;
          archived?: boolean;
          isDeleted?: boolean;
        };

        const [messagesRes, accountsRes] = await Promise.all([
          managerPhone
            ? fetch(
                `/api/messaging/messages?userPhone=${encodeURIComponent(managerPhone)}`
              ).catch(() => null)
            : Promise.resolve(null),
          fetch("/api/messaging/accounts").catch(() => null),
        ]);

        let msgAccounts: RawAccount[] = [];
        let rawAliases: RawAlias[] = [];
        if (messagesRes?.ok) {
          const data = (await messagesRes.json().catch(() => ({}))) as {
            accounts?: RawAccount[];
            aliases?: RawAlias[];
          };
          msgAccounts = Array.isArray(data.accounts) ? data.accounts : [];
          rawAliases = Array.isArray(data.aliases) ? data.aliases : [];
        }

        let directAccounts: RawAccount[] = [];
        if (accountsRes?.ok) {
          const data = (await accountsRes.json().catch(() => ({}))) as {
            accounts?: RawAccount[];
          };
          directAccounts = Array.isArray(data.accounts) ? data.accounts : [];
        }

        const rawAccounts: RawAccount[] = [...msgAccounts];
        for (const acc of directAccounts) {
          if (!acc) continue;
          const existingIdx = acc.phone
            ? rawAccounts.findIndex(
                (existing) =>
                  existing.phone && phonesMatch(existing.phone, acc.phone!)
              )
            : -1;
          if (existingIdx === -1) {
            rawAccounts.push(acc);
          } else {
            const existing = rawAccounts[existingIdx];
            const isExcluded =
              isDeletedOrArchivedRecord(existing) ||
              isDeletedOrArchivedRecord(acc);
            rawAccounts[existingIdx] = {
              ...existing,
              ...acc,
              name: acc.name || existing.name,
              username: acc.username || existing.username,
              avatarUrl: acc.avatarUrl || existing.avatarUrl,
              deleted: isExcluded || undefined,
            };
          }
        }

        const activeAccounts: RawAccount[] = [];
        for (const acc of rawAccounts) {
          if (isDeletedOrArchivedRecord(acc)) {
            if (acc.phone) excludedPhones.push(acc.phone);
            continue;
          }
          activeAccounts.push(acc);
        }

        const activeAliases: Array<{ contactPhone: string; customName: string }> =
          [];
        for (const al of rawAliases) {
          if (isDeletedOrArchivedRecord(al)) {
            if (al.contactPhone) excludedPhones.push(al.contactPhone);
            continue;
          }
          if (al.contactPhone && hasValidContactPhone(al.contactPhone)) {
            activeAliases.push({
              contactPhone: al.contactPhone.trim(),
              customName: String(al.customName ?? "").trim(),
            });
          }
        }

        const collected: ShareClientOption[] = [];
        const addOption = (opt: ShareClientOption) => {
          const cleanPhone = opt.phone.trim();
          if (!hasValidContactPhone(cleanPhone)) return;
          if (managerPhone && phonesMatch(cleanPhone, managerPhone)) return;
          if (excludedPhones.some((p) => phonesMatch(p, cleanPhone))) return;
          if (collected.some((c) => phonesMatch(c.phone, cleanPhone))) return;
          collected.push({ ...opt, phone: cleanPhone });
        };

        // Always include Manager's available saved clients with a valid phone first
        for (const rec of dbList) {
          if (!hasValidContactPhone(rec.phone)) continue;
          const matchedAcc = activeAccounts.find(
            (acc) =>
              acc.phone &&
              acc.role !== "manager" &&
              phonesMatch(acc.phone, rec.phone)
          );
          const alias = activeAliases.find((a) =>
            phonesMatch(a.contactPhone, rec.phone)
          );
          const identity = resolveChatContactIdentity({
            phone: rec.phone,
            aliasName: alias?.customName,
            savedClientName: rec.name,
            account: matchedAcc,
          });
          addOption({
            phone: matchedAcc?.phone || rec.phone,
            name: identity.displayName || rec.name,
            avatarUrl: matchedAcc?.avatarUrl,
            avatarSeed: identity.avatarSeed || rec.name,
            subtitle: matchedAcc
              ? "Collegato in chat"
              : rec.contact_email || "Cliente",
            roleLabel: "Cliente",
          });
        }

        // Clienti attuali soltanto: managed clients del manager + contatti salvati (alias).
        // Gli account registrati non associati (test/altri) NON vengono aggiunti.

        // Remaining active non-manager aliases with valid phone
        for (const alias of activeAliases) {
          const isManagerAlias = activeAccounts.some(
            (acc) =>
              acc.phone &&
              acc.role === "manager" &&
              phonesMatch(acc.phone, alias.contactPhone)
          );
          if (isManagerAlias) continue;
          const matchedAcc = activeAccounts.find(
            (acc) =>
              acc.phone &&
              acc.role !== "manager" &&
              phonesMatch(acc.phone, alias.contactPhone)
          );
          addOption({
            phone: alias.contactPhone,
            name: alias.customName || matchedAcc?.name || alias.contactPhone,
            avatarUrl: matchedAcc?.avatarUrl,
            avatarSeed: alias.customName || matchedAcc?.name || alias.contactPhone,
            subtitle: "Contatto salvato",
            roleLabel: "Cliente",
          });
        }

        if (active) {
          setClients(collected);
          setManagedClients(dbList);
        }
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

  const filteredManagedClients = useMemo(() => {
    const q = waSearch.trim().toLowerCase();
    if (!q) return managedClients;
    return managedClients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.contact_email.toLowerCase().includes(q)
    );
  }, [managedClients, waSearch]);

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
      const basePreview = toPostPreviewClient(post);
      for (const recipient of chosen) {
        const postPreview: SharedPostPreview = {
          ...basePreview,
          approval: {
            enabled: includeApprovalButtons,
            managerPhone: manager.phone,
            clientPhone: recipient.phone,
            status: "pending",
            comments: [],
          },
        };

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
            postPreview,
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
            approvalEnabled: includeApprovalButtons,
            reviewStatus: includeApprovalButtons ? "pending" : null,
            addShare: {
              clientName: recipient.name,
              clientPhone: recipient.phone,
              sharedAt: new Date().toISOString(),
              channel: "chat",
              approvalEnabled: includeApprovalButtons,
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

  async function executeWhatsAppShare(
    payload:
      | { clientId: string; phoneOverride?: string }
      | { newClient: { name: string; phone: string; email?: string } },
    busyKey: string
  ) {
    if (!post) return;
    setWaSubmittingId(busyKey);
    setWaError(null);

    try {
      const res = await fetch(
        `/api/posts/${encodeURIComponent(post.id)}/whatsapp-share`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...payload,
            approvalEnabled: includeApprovalButtons,
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        post?: SocialPost;
        client?: ManagedClientRecord;
        reviewUrl?: string;
        whatsappUrl?: string;
        normalizedPhone?: string;
      };

      if (!res.ok || !data.ok || !data.whatsappUrl || !data.reviewUrl) {
        throw new Error(
          data.error || "Impossibile associare il cliente e generare il link."
        );
      }

      if (data.client) {
        const createdOrUpdated = data.client;
        setManagedClients((prev) => {
          const exists = prev.some((c) => c.id === createdOrUpdated.id);
          const next = exists
            ? prev.map((c) => (c.id === createdOrUpdated.id ? createdOrUpdated : c))
            : [createdOrUpdated, ...prev];
          setCachedClients(
            next.map((c) => ({
              id: c.id,
              name: c.name,
              contact_email: c.contact_email || undefined,
              phone: c.phone || undefined,
            }))
          );
          return next;
        });
        if (createdOrUpdated.phone) {
          setClients((prev) => {
            if (prev.some((c) => phonesMatch(c.phone, createdOrUpdated.phone))) {
              return prev;
            }
            return [
              {
                phone: createdOrUpdated.phone,
                name: createdOrUpdated.name,
                avatarSeed: createdOrUpdated.name,
                subtitle: createdOrUpdated.contact_email || "Cliente",
                roleLabel: "Cliente",
              },
              ...prev,
            ];
          });
        }
      }

      const result: WhatsAppShareResult = {
        clientName: data.client?.name || "Cliente",
        normalizedPhone: data.normalizedPhone || data.client?.phone || "",
        reviewUrl: data.reviewUrl,
        whatsappUrl: data.whatsappUrl,
      };
      setWaResult(result);
      setShowCreateClient(false);
      setNewClientName("");
      setNewClientPhone("");
      setNewClientEmail("");
      setMissingPhoneClientId(null);
      setMissingPhoneDraft("");

      if (data.post) {
        onShared?.(data.post, [
          {
            name: result.clientName,
            phone: result.normalizedPhone,
          },
        ]);
      }

      // Open WhatsApp with prefilled message & secure review link
      if (typeof window !== "undefined") {
        window.open(result.whatsappUrl, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setWaError(
        err instanceof Error
          ? err.message
          : "Errore durante l'associazione del cliente."
      );
    } finally {
      setWaSubmittingId(null);
    }
  }

  function handleSelectManagedClient(client: ManagedClientRecord) {
    setWaError(null);
    const digits = toWhatsAppDigits(client.phone);
    if (!digits) {
      setMissingPhoneClientId(client.id);
      setMissingPhoneDraft(client.phone || "");
      return;
    }
    void executeWhatsAppShare({ clientId: client.id }, client.id);
  }

  function handleSubmitMissingPhone(e: FormEvent, clientId: string) {
    e.preventDefault();
    const normalized = normalizeItalianPhone(missingPhoneDraft);
    if (!toWhatsAppDigits(normalized)) {
      setWaError("Inserisci un numero di telefono valido (es. 347 123 4567).");
      return;
    }
    void executeWhatsAppShare(
      { clientId, phoneOverride: normalized },
      clientId
    );
  }

  function handleCreateAndSendWhatsApp(e: FormEvent) {
    e.preventDefault();
    const cleanName = newClientName.trim();
    const cleanPhone = newClientPhone.trim();
    const cleanEmail = newClientEmail.trim();
    if (!cleanName) {
      setWaError("Inserisci il nome del cliente.");
      return;
    }
    if (!toWhatsAppDigits(cleanPhone)) {
      setWaError(
        "Inserisci un numero di telefono valido (es. 347 123 4567 oppure +39 347 123 4567)."
      );
      return;
    }
    void executeWhatsAppShare(
      {
        newClient: {
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail || undefined,
        },
      },
      "__create__"
    );
  }

  async function handleCopyReviewUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedReviewLink(true);
      setTimeout(() => setCopiedReviewLink(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  }

  const modalTitle =
    mode === "whatsapp" ? "Associa al cliente" : "Condividi post";
  const modalSubtitle =
    mode === "whatsapp"
      ? "Seleziona o crea un cliente per inviare il link di revisione su WhatsApp."
      : "Invia in chat interna oppure condividi su WhatsApp con link di revisione.";

  return (
    <GlassModal
      open={open && Boolean(post)}
      onClose={onClose}
      title={modalTitle}
      subtitle={modalSubtitle}
      maxWidthClass="max-w-3xl"
      panelClassName="h-[min(680px,calc(100dvh-1.5rem))] md:h-[min(660px,calc(100vh-2rem))] flex flex-col overflow-hidden"
      bodyClassName="pt-4 md:pt-5 flex-1 min-h-0 flex flex-col overflow-hidden"
      subtitleClassName="truncate"
    >
      {post && (
        <div className="grid flex-1 min-h-0 grid-cols-1 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.95fr)] gap-4 md:gap-5 overflow-hidden">
          {/* LEFT COLUMN: Approval toggle at TOP + Chat / WhatsApp / Result — locked inside stable frame */}
          <div className="min-w-0 min-h-0 flex flex-col gap-3 overflow-hidden">
            {!waResult && !sentTo && (
              <ShareApprovalToggle
                enabled={includeApprovalButtons}
                onChange={setIncludeApprovalButtons}
                mode={mode}
              />
            )}
            {mode === "whatsapp" ? (
              waResult ? (
                <div className="liquid-glass-scroll flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center gap-4 py-2 text-center pr-1">
                  <div className="mx-auto flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-emerald-200/65 bg-emerald-400/24 text-emerald-50">
                    <Check className="h-7 w-7" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base md:text-lg font-semibold text-white">
                      Associato a {waResult.clientName}
                    </h3>
                    <p className="text-xs md:text-sm text-white/80">
                      Numero normalizzato:{" "}
                      <span className="font-semibold text-white">
                        {waResult.normalizedPhone}
                      </span>
                    </p>
                  </div>

                  <div className="w-full rounded-2xl border border-white/40 bg-white/10 p-3 text-left space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
                      Link pubblico di revisione
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="min-w-0 flex-1 truncate rounded-xl border border-white/25 bg-slate-950/25 px-2.5 py-1.5 text-[11px] text-white/95">
                        {waResult.reviewUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyReviewUrl(waResult.reviewUrl)
                        }
                        className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-white/50 bg-white/16 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/28 cursor-pointer"
                      >
                        {copiedReviewLink ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-200" />
                            Copiato
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copia
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <a
                      href={waResult.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-whatsapp-launch-link="true"
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-200/70 bg-emerald-500/32 px-4 py-2.5 text-xs md:text-sm font-semibold text-white hover:bg-emerald-500/44 backdrop-blur-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.65)] transition-colors"
                    >
                      <Phone className="h-4 w-4" />
                      Apri WhatsApp
                      <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                    </a>
                    <a
                      href={waResult.reviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/55 bg-white/16 px-3.5 py-2.5 text-xs md:text-sm font-semibold text-white hover:bg-white/28 backdrop-blur-xl transition-colors"
                    >
                      Anteprima review
                      <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                    </a>
                    <GlassButton
                      variant="secondary"
                      size="sm"
                      onClick={onClose}
                    >
                      Chiudi
                    </GlassButton>
                  </div>
                </div>
              ) : (
                <div
                  className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden"
                  data-whatsapp-associate-panel="true"
                >
                  {/* Top navigation strip */}
                  <div className="shrink-0 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("chat");
                        setShowCreateClient(false);
                        setWaError(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/12 px-3 py-1.5 text-xs font-medium text-white/90 hover:bg-white/24 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Torna a chat
                    </button>

                    {showCreateClient ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreateClient(false);
                          setWaError(null);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/55 bg-white/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/30 transition-colors cursor-pointer"
                      >
                        Torna alla lista
                      </button>
                    ) : (
                      <span className="text-[11px] font-medium text-white/75">
                        {loading
                          ? "Caricamento..."
                          : `${managedClients.length} ${
                              managedClients.length === 1
                                ? "cliente"
                                : "clienti"
                            }`}
                      </span>
                    )}
                  </div>

                  {showCreateClient ? (
                    <form
                      onSubmit={handleCreateAndSendWhatsApp}
                      data-testid="wa-create-client-form"
                      className="liquid-glass-scroll flex-1 min-h-0 overflow-y-auto rounded-2xl border border-white/45 bg-white/12 p-3.5 md:p-4 space-y-3 backdrop-blur-xl"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wider text-white/85">
                        Nuovo cliente
                      </p>

                      <div className="space-y-1">
                        <label
                          htmlFor="wa-new-client-name"
                          className="text-xs font-medium text-white/90"
                        >
                          Nome cliente *
                        </label>
                        <input
                          id="wa-new-client-name"
                          data-testid="wa-new-client-name"
                          type="text"
                          required
                          autoFocus
                          value={newClientName}
                          onChange={(e) => setNewClientName(e.target.value)}
                          placeholder="Es. Pizzeria Da Marco"
                          className="w-full rounded-2xl border border-white/50 bg-white/14 px-3.5 py-2 text-sm text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/60"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="wa-new-client-phone"
                          className="text-xs font-medium text-white/90"
                        >
                          Telefono WhatsApp *
                        </label>
                        <input
                          id="wa-new-client-phone"
                          data-testid="wa-new-client-phone"
                          type="tel"
                          required
                          value={newClientPhone}
                          onChange={(e) => setNewClientPhone(e.target.value)}
                          placeholder="Es. 347 123 4567 (prefisso +39 automatico)"
                          className="w-full rounded-2xl border border-white/50 bg-white/14 px-3.5 py-2 text-sm text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/60"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="wa-new-client-email"
                          className="text-xs font-medium text-white/90"
                        >
                          Email (opzionale)
                        </label>
                        <input
                          id="wa-new-client-email"
                          data-testid="wa-new-client-email"
                          type="email"
                          value={newClientEmail}
                          onChange={(e) => setNewClientEmail(e.target.value)}
                          placeholder="cliente@azienda.it"
                          className="w-full rounded-2xl border border-white/50 bg-white/14 px-3.5 py-2 text-sm text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/60"
                        />
                      </div>

                      {waError && (
                        <p className="rounded-xl border border-rose-200/55 bg-rose-500/22 px-3 py-2 text-xs text-rose-50">
                          {waError}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <GlassButton
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setShowCreateClient(false);
                            setWaError(null);
                          }}
                        >
                          Annulla
                        </GlassButton>
                        <GlassButton
                          type="submit"
                          variant="success"
                          size="sm"
                          data-testid="wa-new-client-submit"
                          disabled={waSubmittingId === "__create__"}
                        >
                          {waSubmittingId === "__create__" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Plus className="h-3.5 w-3.5" />
                          )}
                          {waSubmittingId === "__create__"
                            ? "Creazione..."
                            : "Crea e invia su WhatsApp"}
                        </GlassButton>
                      </div>
                    </form>
                  ) : (
                    <>
                      {/* Always-visible, unmistakable Create New Client CTA */}
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreateClient(true);
                          setWaError(null);
                        }}
                        data-create-client-toggle="true"
                        data-testid="whatsapp-create-client-btn"
                        className="shrink-0 w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-200/75 bg-emerald-500/28 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500/40 backdrop-blur-xl shadow-[0_8px_24px_-8px_rgba(16,185,129,0.45),inset_0_1px_1px_rgba(255,255,255,0.68)] transition-colors cursor-pointer"
                      >
                        <UserPlus className="h-4 w-4 shrink-0" />
                        <span>Crea nuovo cliente</span>
                      </button>

                      <div className="shrink-0 relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/65" />
                        <input
                          type="text"
                          value={waSearch}
                          onChange={(e) => setWaSearch(e.target.value)}
                          placeholder="Cerca tra i tuoi clienti..."
                          className="w-full rounded-2xl border border-white/50 bg-white/12 py-1.5 pl-9 pr-3 text-xs text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
                        />
                      </div>

                      {waError && (
                        <p className="shrink-0 rounded-xl border border-rose-200/55 bg-rose-500/22 px-3 py-2 text-xs text-rose-50">
                          {waError}
                        </p>
                      )}

                      <div className="liquid-glass-scroll flex-1 min-h-0 space-y-2 overflow-y-auto pr-1 [scrollbar-gutter:stable]">
                        {loading ? (
                          <div className="flex h-full min-h-[120px] items-center justify-center text-xs text-white/75">
                            Caricamento clienti...
                          </div>
                        ) : filteredManagedClients.length === 0 ? (
                          <div className="flex h-full min-h-[140px] flex-col items-center justify-center rounded-2xl border border-white/30 bg-white/10 px-4 py-6 text-center gap-2">
                            <Users className="h-6 w-6 text-white/75" />
                            <p className="text-xs text-white/85">
                              {managedClients.length === 0
                                ? "Non hai ancora nessun cliente salvato. Premi «Crea nuovo cliente» qui sopra per aggiungerlo."
                                : "Nessun cliente corrisponde alla ricerca."}
                            </p>
                          </div>
                        ) : (
                          filteredManagedClients.map((client) => {
                            const isBusy = waSubmittingId === client.id;
                            const isAssociated = post.clientId === client.id;
                            const needsPhoneInput =
                              missingPhoneClientId === client.id;

                            return (
                              <div
                                key={client.id}
                                className={`rounded-2xl border transition-colors ${
                                  isAssociated
                                    ? "border-emerald-200/70 bg-emerald-400/16"
                                    : "border-white/35 bg-white/10 hover:bg-white/18 hover:border-white/55"
                                }`}
                              >
                                <button
                                  type="button"
                                  disabled={Boolean(waSubmittingId)}
                                  onClick={() =>
                                    handleSelectManagedClient(client)
                                  }
                                  className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left cursor-pointer disabled:opacity-60"
                                >
                                  <ProfileAvatar
                                    name={client.name}
                                    size="md"
                                    fallback="C"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <p className="truncate text-sm font-semibold text-white">
                                        {client.name}
                                      </p>
                                      {isAssociated && (
                                        <span className="shrink-0 rounded-full border border-emerald-200/60 bg-emerald-400/24 px-2 py-0.5 text-[10px] font-semibold text-emerald-50">
                                          Associato
                                        </span>
                                      )}
                                    </div>
                                    <p className="truncate text-[11px] text-white/80">
                                      {client.phone
                                        ? normalizeItalianPhone(client.phone)
                                        : "Telefono mancante — clicca per aggiungere"}
                                      {client.contact_email
                                        ? ` • ${client.contact_email}`
                                        : ""}
                                    </p>
                                  </div>
                                  <span className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-emerald-200/60 bg-emerald-400/22 px-2.5 py-1.5 text-[11px] font-semibold text-white">
                                    {isBusy ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <>
                                        <Phone className="h-3 w-3" />
                                        WhatsApp
                                      </>
                                    )}
                                  </span>
                                </button>

                                {needsPhoneInput && (
                                  <form
                                    onSubmit={(e) =>
                                      handleSubmitMissingPhone(e, client.id)
                                    }
                                    className="flex items-center gap-2 border-t border-white/25 px-3.5 py-2.5"
                                  >
                                    <input
                                      type="tel"
                                      required
                                      value={missingPhoneDraft}
                                      onChange={(e) =>
                                        setMissingPhoneDraft(e.target.value)
                                      }
                                      placeholder="Numero cliente (es. 347 123 4567)"
                                      className="flex-1 min-w-0 rounded-xl border border-white/50 bg-white/14 px-3 py-1.5 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/60"
                                    />
                                    <GlassButton
                                      type="submit"
                                      variant="success"
                                      size="sm"
                                      disabled={isBusy}
                                    >
                                      Salva e invia
                                    </GlassButton>
                                  </form>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </>
                  )}
                </div>
              )
            ) : sentTo ? (
              <div className="flex flex-1 min-h-0 flex-col items-center justify-center gap-4 py-4 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-200/60 bg-emerald-400/22 text-emerald-50">
                  <Check className="h-7 w-7" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">
                    Post inviato in chat!
                  </h3>
                  <p className="mt-1 text-sm text-white/80">
                    Condiviso con {sentTo.map((c) => c.name).join(", ")}.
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
              <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
                {/* WhatsApp Share Action Strip — cleanly fits inside stable column */}
                <div className="shrink-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-xl border border-emerald-200/55 bg-emerald-400/16 px-2.5 py-1.5 backdrop-blur-xl">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">
                      Revisione esterna via WhatsApp
                    </p>
                    <p className="truncate text-[11px] text-white/80">
                      Associa un cliente e invia il link pubblico.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-share-whatsapp-btn="true"
                    onClick={() => {
                      setMode("whatsapp");
                      setShowCreateClient(false);
                      setWaError(null);
                    }}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/75 bg-emerald-500/32 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500/45 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65)] transition-colors cursor-pointer"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Invia su WhatsApp
                  </button>
                </div>

                <div className="shrink-0 relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/65" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cerca cliente per chat interna..."
                    className="w-full rounded-2xl border border-white/50 bg-white/12 py-1.5 pl-9 pr-3 text-xs text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
                  />
                </div>

                <div className="liquid-glass-scroll flex-1 min-h-0 space-y-1.5 overflow-y-auto pr-1 [scrollbar-gutter:stable]">
                  {loading ? (
                    <div className="flex h-full min-h-[100px] items-center justify-center text-xs text-white/75">
                      Caricamento clienti...
                    </div>
                  ) : filteredClients.length === 0 ? (
                    <div className="flex h-full min-h-[100px] flex-col items-center justify-center rounded-2xl border border-white/25 bg-white/8 px-4 py-6 text-center text-xs text-white/75">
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
                          className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                            selected
                              ? "border-sky-200/75 bg-sky-300/22 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65)]"
                              : "border-white/25 bg-white/8 hover:bg-white/16"
                          }`}
                        >
                          <ProfileAvatar
                            name={client.avatarSeed ?? client.name}
                            avatarUrl={client.avatarUrl}
                            size="md"
                            fallback="C"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-white">
                              {client.name}
                            </p>
                            <p className="truncate text-[11px] text-white/75">
                              {client.name !== client.phone
                                ? `${client.phone}${
                                    client.subtitle
                                      ? ` • ${client.subtitle}`
                                      : ""
                                  }`
                                : client.subtitle || client.phone}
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

                <div className="shrink-0 space-y-1.5">
                  <label className="text-xs font-medium text-white/85">
                    Messaggio aggiuntivo (opzionale)
                  </label>
                  <textarea
                    rows={1}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Es. Ciao! Ecco la bozza del post per domani, fammi sapere se approvi."
                    className="w-full rounded-2xl border border-white/45 bg-white/12 px-3 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/60 resize-none"
                  />
                </div>

                {error && (
                  <p className="shrink-0 rounded-xl border border-rose-200/50 bg-rose-400/20 px-3 py-2 text-xs text-rose-50">
                    {error}
                  </p>
                )}

                <div className="shrink-0 flex flex-wrap items-center justify-end gap-2 pt-0.5">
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
            )}
          </div>

          {/* RIGHT COLUMN: Fixed Preview Panel on Desktop (never moves between steps) */}
          <div className="hidden md:flex min-w-0 min-h-0 flex-col gap-2 overflow-hidden rounded-2xl border border-white/25 bg-white/6 p-3">
            <p className="shrink-0 w-full text-[11px] font-semibold uppercase tracking-wider text-white/70">
              Anteprima post
            </p>
            <div className="liquid-glass-scroll flex-1 min-h-0 w-full overflow-y-auto flex items-start justify-center pr-0.5">
              <PostPreviewCard
                post={toPostPreviewClient(post)}
                authorName={manager?.name || "OkClient"}
                compact
              />
            </div>
          </div>
        </div>
      )}
    </GlassModal>
  );
}
