"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Check,
  Copy,
  MessageCircle,
  Phone,
  Plus,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassModal } from "@/components/ui/GlassModal";
import { normalizeItalianPhone } from "@/lib/whatsappPhone";
import { setCachedClients } from "@/lib/sectionCache";

interface SharedAccountMatch {
  id: string;
  role: "manager" | "client";
  name: string;
  phone: string;
}

function phonesMatchClient(a: string, b: string): boolean {
  const na = a.replace(/\D/g, "");
  const nb = b.replace(/\D/g, "");
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 9 && nb.length >= 9) {
    return na.endsWith(nb) || nb.endsWith(na);
  }
  return false;
}

function buildWhatsAppInviteUrl(rawPhone: string, clientName: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  const chatUrl =
    typeof window !== "undefined"
      ? `${window.location.protocol}//${window.location.hostname}:3001/?phone=${encodeURIComponent(
          rawPhone
        )}`
      : `http://localhost:3001/?phone=${encodeURIComponent(rawPhone)}`;
  const text = `Ciao ${clientName}! Ti invito a collegarti su OkClient Chat per messaggiare direttamente con noi: ${chatUrl}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export interface ClientWithCounts {
  id: string;
  name: string;
  contact_email: string;
  phone?: string;
  language_code: string;
  public_token: string;
  reminder_days: number;
  counts: {
    pending: number;
    approved: number;
    rejected?: number;
    changes_requested: number;
  };
}

interface DashboardClientProps {
  initialClients: ClientWithCounts[];
  userId: string;
  trialBanner?: "expiring" | "expired" | null;
}

export function DashboardClient({
  initialClients,
  userId,
  trialBanner = null,
}: DashboardClientProps) {
  const t = useTranslations("dashboard");
  const tLang = useTranslations("languages");
  const tBilling = useTranslations("billing");

  const [clients, setClients] = useState<ClientWithCounts[]>(initialClients);
  const [accounts, setAccounts] = useState<SharedAccountMatch[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneCheck, setPhoneCheck] = useState<{
    checking: boolean;
    account: SharedAccountMatch | null;
  }>({ checking: false, account: null });
  const [languageCode, setLanguageCode] = useState<"it" | "en">("it");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function refreshAccounts() {
    try {
      const res = await fetch("/api/messaging/accounts");
      if (!res.ok) return;
      const data = (await res.json()) as { accounts?: SharedAccountMatch[] };
      if (Array.isArray(data.accounts)) {
        setAccounts(data.accounts);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    refreshAccounts();
  }, []);

  useEffect(() => {
    const trimmed = phone.trim();
    if (trimmed.replace(/\D/g, "").length < 6) {
      setPhoneCheck({ checking: false, account: null });
      return;
    }
    let cancelled = false;
    setPhoneCheck((prev) => ({ ...prev, checking: true }));
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/messaging/accounts?phone=${encodeURIComponent(trimmed)}`
        );
        const data = (await res.json()) as {
          exists?: boolean;
          account?: SharedAccountMatch | null;
        };
        if (!cancelled) {
          setPhoneCheck({
            checking: false,
            account: data.exists ? data.account ?? null : null,
          });
        }
      } catch {
        if (!cancelled) {
          setPhoneCheck({ checking: false, account: null });
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [phone]);

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }

  async function handleCopyLink(
    e: React.MouseEvent,
    publicToken: string
  ) {
    e.stopPropagation();
    const url = `${window.location.origin}/review/${publicToken}`;
    await navigator.clipboard.writeText(url);
    showToast(t("linkCopied"));
  }

  async function handleDeleteClient(clientId: string) {
    const supabase = createClient();
    const { error } = await supabase.from("clients").delete().eq("id", clientId);
    if (error) {
      showToast(error.message);
      return;
    }
    setClients((prev) => {
      const next = prev.filter((c) => c.id !== clientId);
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
    showToast("Cliente eliminato");
  }

  async function handleCreateClient(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!name.trim() || !contactEmail.trim() || !phone.trim()) {
      setFormError("Inserisci nome, email e numero di telefono.");
      return;
    }

    setSubmitting(true);
    const supabase = createClient();

    const normalizedPhone = normalizeItalianPhone(phone.trim());
    const { data, error } = await supabase
      .from("clients")
      .insert({
        user_id: userId,
        name: name.trim(),
        contact_email: contactEmail.trim(),
        phone: normalizedPhone || phone.trim(),
        language_code: languageCode,
        reminder_days: 3,
      })
      .select("id, name, contact_email, phone, language_code, public_token, reminder_days")
      .single();

    setSubmitting(false);

    if (error || !data) {
      setFormError(error?.message ?? t("modal.errorRequired"));
      return;
    }

    const created: ClientWithCounts = {
      id: data.id,
      name: data.name,
      contact_email: data.contact_email ?? "",
      phone: data.phone ?? "",
      language_code: data.language_code ?? "it",
      public_token: data.public_token,
      reminder_days: data.reminder_days ?? 3,
      counts: { pending: 0, approved: 0, changes_requested: 0 },
    };

    setClients((prev) => [created, ...prev]);
    refreshAccounts();
    setName("");
    setContactEmail("");
    setPhone("");
    setPhoneCheck({ checking: false, account: null });
    setLanguageCode("it");
    setModalOpen(false);
    showToast(t("modal.success"));
  }

  return (
    <div className="flex flex-col w-full">
      <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 md:space-y-8">
        {trialBanner ? (
          <GlassCard
            intensity="soft"
            className="px-5 py-3.5 border-amber-300/50 bg-amber-400/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <p className="text-xs sm:text-sm font-medium text-amber-100">
              {trialBanner === "expired"
                ? tBilling("dashboardBannerExpired")
                : tBilling("dashboardBannerExpiring")}
            </p>
            <Link href="/settings" className="shrink-0">
              <GlassButton variant="primary" size="sm">
                {tBilling("dashboardBannerCta")}
              </GlassButton>
            </Link>
          </GlassCard>
        ) : null}

        <div className="flex justify-start mt-0 md:-mt-3 lg:-mt-4">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            aria-label={t("addClientButton")}
            title={t("addClientButton")}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-white/16 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_10px_28px_-8px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-200 hover:scale-105 hover:bg-white/28 active:scale-95 cursor-pointer"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        {clients.length === 0 ? (
          <GlassCard intensity="medium" className="p-6 md:p-10 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/18 border border-white/45 text-white shadow-sm">
              <Users className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-white">
                {t("emptyTitle")}
              </h2>
            </div>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
            {clients.map((client: any) => {
              const matchedAccount = client.phone
                ? accounts.find((acc) =>
                    phonesMatchClient(acc.phone, client.phone ?? "")
                  ) ?? null
                : null;

              return (
                <GlassCard
                  key={client.id}
                  intensity="medium"
                  className="p-4 md:p-5 flex flex-col justify-between gap-4 md:gap-5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-lg font-semibold text-white truncate">
                        {client.name}
                      </h2>
                      {client.phone ? (
                        matchedAccount ? (
                          <span
                            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              matchedAccount.role === "manager"
                                ? "border-sky-200/55 bg-sky-400/20 text-sky-100"
                                : "border-emerald-200/55 bg-emerald-400/20 text-emerald-100"
                            }`}
                          >
                            {matchedAccount.role === "manager" ? "Manager" : "Cliente"}
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full border border-amber-200/55 bg-amber-400/22 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                            Non registrato
                          </span>
                        )
                      ) : null}
                    </div>
                    <p className="text-xs text-white/75 truncate">
                      {client.contact_email}
                    </p>
                    {client.phone ? (
                      <p className="flex items-center gap-1.5 text-xs text-white/80 truncate">
                        <Phone className="h-3 w-3 shrink-0" />
                        <span>{client.phone}</span>
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/50 bg-amber-400/20 px-2.5 py-1 text-xs font-semibold text-white">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                      {client.counts.pending} {t("counts.pending")}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/50 bg-emerald-400/20 px-2.5 py-1 text-xs font-semibold text-white">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                      {client.counts.approved} {t("counts.approved")}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200/50 bg-rose-400/20 px-2.5 py-1 text-xs font-semibold text-white">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                      {client.counts.changes_requested}{" "}
                      {t("counts.changes_requested")}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-white/60 flex flex-wrap items-center justify-between gap-2">
                    <GlassButton
                      variant="secondary"
                      size="sm"
                      onClick={(e) => handleCopyLink(e, client.public_token)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{t("copyLink")}</span>
                    </GlassButton>

                    <div className="flex items-center gap-2">
                      {client.phone ? (
                        matchedAccount ? (
                          <Link
                            href={`/dashboard/chat?phone=${encodeURIComponent(
                              client.phone
                            )}`}
                          >
                            <GlassButton variant="primary" size="sm">
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>Chat</span>
                            </GlassButton>
                          </Link>
                        ) : (
                          <a
                            href={buildWhatsAppInviteUrl(client.phone, client.name)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <GlassButton variant="success" size="sm">
                              <Send className="h-3.5 w-3.5" />
                              <span>Invita</span>
                            </GlassButton>
                          </a>
                        )
                      ) : null}

                      <GlassButton
                        variant="danger"
                        size="sm"
                        onClick={() => handleDeleteClient(client.id)}
                        aria-label={`Elimina ${client.name}`}
                        title="Elimina cliente"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </GlassButton>
                    </div>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )}
      </div>

      <GlassModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t("modal.title")}
        subtitle={t("modal.subtitle")}
      >
        <form onSubmit={handleCreateClient} className="space-y-4">
          <GlassInput
            name="name"
            required
            label={t("modal.nameLabel")}
            placeholder={t("modal.namePlaceholder")}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <GlassInput
            name="contactEmail"
            type="email"
            required
            label={t("modal.emailLabel")}
            placeholder={t("modal.emailPlaceholder")}
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
          />

          <div className="space-y-2">
            <GlassInput
              name="phone"
              type="tel"
              required
              label="Numero di telefono"
              placeholder="+39 333 123 4567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            {phone.trim().replace(/\D/g, "").length >= 6 && (
              <div className="px-1">
                {phoneCheck.checking ? (
                  <p className="text-xs text-white/75">
                    Verifica account OkClient in corso...
                  </p>
                ) : phoneCheck.account ? (
                  <p
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                      phoneCheck.account.role === "manager"
                        ? "border-sky-200/55 bg-sky-400/20 text-sky-100"
                        : "border-emerald-200/55 bg-emerald-400/20 text-emerald-100"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {phoneCheck.account.role === "manager" ? "Manager" : "Cliente"}: {phoneCheck.account.name}
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/50 bg-amber-400/18 px-3 py-2 text-xs text-white">
                    <span>Nessun account OkClient collegato a questo numero.</span>
                    <a
                      href={buildWhatsAppInviteUrl(phone, name.trim() || "Cliente")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-white/60 bg-white/20 px-2.5 py-1 font-semibold text-white hover:bg-white/32"
                    >
                      <Send className="h-3 w-3" />
                      Invita su WhatsApp
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="languageCode"
              className="text-sm font-medium text-white/95"
            >
              {t("modal.languageLabel")}
            </label>
            <select
              id="languageCode"
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value as "it" | "en")}
              className="w-full rounded-2xl border border-white/45 bg-white/14 px-4 py-2.5 text-sm text-white backdrop-blur-lg focus:outline-none focus:ring-2 focus:ring-white/55"
            >
              <option value="it" className="text-slate-900">{tLang("it")}</option>
              <option value="en" className="text-slate-900">{tLang("en")}</option>
            </select>
          </div>

          {formError ? (
            <div className="rounded-2xl border border-rose-200/50 bg-rose-400/20 px-4 py-2.5 text-xs font-medium text-rose-100">
              {formError}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-3 pt-2">
            <GlassButton
              variant="secondary"
              size="md"
              onClick={() => setModalOpen(false)}
            >
              {t("modal.cancel")}
            </GlassButton>
            <GlassButton
              type="submit"
              variant="primary"
              size="md"
              disabled={submitting}
            >
              {submitting ? t("modal.creating") : t("modal.submit")}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {toast ? (
        <div className="fixed top-3 md:top-5 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-1.5rem)] md:max-w-none flex items-center gap-2 rounded-2xl border border-white/55 bg-white/24 px-4 py-2.5 text-sm font-medium text-white shadow-xl backdrop-blur-xl">
          <Check className="h-4 w-4 text-emerald-300" />
          <span>{toast}</span>
        </div>
      ) : null}
    </div>
  );
}
