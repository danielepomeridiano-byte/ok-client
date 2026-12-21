"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Camera, Check, CreditCard, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  persistManagerProfile,
  uploadProfileAvatarFile,
  type ManagerProfileSnapshot,
} from "@/lib/managerProfile";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import { AvatarCropModal } from "@/components/chat/AvatarCropModal";

interface SettingsClientProps {
  userId: string;
  email: string;
  initialFullName: string;
  initialLanguage: "it" | "en";
  subscriptionStatus: string;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  hasStripeCustomer: boolean;
}

export function SettingsClient({
  userId,
  email,
  initialFullName,
  initialLanguage,
  subscriptionStatus,
  trialEndsAt,
  currentPeriodEnd,
  hasStripeCustomer,
}: SettingsClientProps) {
  const t = useTranslations("settings");
  const tLang = useTranslations("languages");
  const tBilling = useTranslations("billing");

  const [fullName, setFullName] = useState(initialFullName);
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [preferredLanguage, setPreferredLanguage] = useState<"it" | "en">(
    initialLanguage
  );
  const [saving, setSaving] = useState(false);
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingMessage, setBillingMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!active || !data.user) return;
      const meta = data.user.user_metadata as
        | { full_name?: string; phone?: string; avatar_url?: string }
        | undefined;
      const nextPhone = meta?.phone?.trim() ?? "";
      const nextAvatar = meta?.avatar_url?.trim() || undefined;
      if (nextPhone) setPhone(nextPhone);
      if (nextAvatar) setAvatarUrl(nextAvatar);

      if (nextPhone) {
        fetch(`/api/messaging/accounts?phone=${encodeURIComponent(nextPhone)}`)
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
                setAvatarUrl(match.avatarUrl);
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
      setFullName(detail.name);
      setPhone(detail.phone);
      setAvatarUrl(detail.avatarUrl);
    };
    window.addEventListener("okclient-account-updated", onAccountUpdated);

    return () => {
      active = false;
      window.removeEventListener("okclient-account-updated", onAccountUpdated);
    };
  }, []);

  const isTrialExpired =
    subscriptionStatus === "trialing" &&
    trialEndsAt !== null &&
    new Date(trialEndsAt).getTime() < Date.now();
  const isActive = subscriptionStatus === "active";

  const formattedDate = (iso: string | null) => {
    if (!iso) return "";
    return new Intl.DateTimeFormat("it-IT", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  };

  async function handleBillingAction() {
    setBillingMessage(null);
    setBillingLoading(true);
    const endpoint =
      isActive && hasStripeCustomer
        ? "/api/stripe/portal"
        : "/api/stripe/checkout";

    try {
      const res = await fetch(endpoint, { method: "POST" });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok) {
        setBillingMessage(
          data.error === "STRIPE_NOT_CONFIGURED"
            ? tBilling("stripeNotConfigured")
            : data.error || tBilling("stripeNotConfigured")
        );
        setBillingLoading(false);
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setBillingMessage(tBilling("stripeNotConfigured"));
      setBillingLoading(false);
    }
  }

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }

  async function handleAvatarUpload(file: File | undefined) {
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const nextUrl = await uploadProfileAvatarFile(file);
      if (!nextUrl) {
        setError("Impossibile caricare la foto profilo.");
        return;
      }
      setAvatarUrl(nextUrl);
      await persistManagerProfile({
        id: userId,
        email,
        name: fullName.trim() || email.split("@")[0] || "Account",
        phone: phone.trim(),
        language: preferredLanguage,
        avatarUrl: nextUrl,
      });
      showToast("Foto profilo aggiornata");
      setPendingAvatarFile(null);
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  async function handleRemoveAvatar() {
    setUploadingAvatar(true);
    try {
      setAvatarUrl(undefined);
      await persistManagerProfile({
        id: userId,
        email,
        name: fullName.trim() || email.split("@")[0] || "Account",
        phone: phone.trim(),
        language: preferredLanguage,
        avatarUrl: undefined,
      });
      showToast("Foto profilo rimossa");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        preferred_language: preferredLanguage,
      })
      .eq("id", userId);

    await persistManagerProfile({
      id: userId,
      email,
      name: fullName.trim() || email.split("@")[0] || "Account",
      phone: phone.trim(),
      language: preferredLanguage,
      avatarUrl,
    });

    setSaving(false);

    if (updateError) {
      setError(t("saveError"));
      return;
    }

    showToast(t("savedSuccess"));
  }

  return (
    <DashboardShell>
      <div className="mx-auto w-full max-w-3xl flex-1 space-y-6">

        <GlassCard intensity="strong" className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center gap-4 border-b border-white/25 pb-5">
            {avatarUrl ? (
              <ProfileAvatar
                name={fullName || email || "Account"}
                avatarUrl={avatarUrl}
                size="xl"
                fallback="A"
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
                  name={fullName || email || "Account"}
                  avatarUrl={avatarUrl}
                  size="xl"
                  fallback="A"
                />
              </button>
            )}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-semibold text-white">
                  {fullName || email}
                </p>
                <span className="shrink-0 rounded-full border border-sky-200/55 bg-sky-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-sky-100">
                  Account Manager
                </span>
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
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/55 bg-white/18 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/30 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>
                    {uploadingAvatar
                      ? "Caricamento..."
                      : avatarUrl
                      ? "Cambia foto profilo"
                      : "Carica foto personale"}
                  </span>
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => void handleRemoveAvatar()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200/45 bg-rose-400/20 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-400/32 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Rimuovi</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <GlassInput
              name="accountType"
              type="text"
              label="Tipo account"
              value="Manager"
              disabled
              className="opacity-85 cursor-not-allowed"
            />

            <GlassInput
              name="email"
              type="email"
              label={t("emailLabel")}
              value={email}
              disabled
              className="opacity-75 cursor-not-allowed"
            />

            <GlassInput
              name="fullName"
              type="text"
              label={t("fullNameLabel")}
              placeholder={t("fullNamePlaceholder")}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />

            <GlassInput
              name="phone"
              type="tel"
              label="Numero di telefono (Chat)"
              placeholder="+39 333 123 4567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="preferredLanguage"
                className="text-sm font-medium text-white/95"
              >
                {t("languageLabel")}
              </label>
              <select
                id="preferredLanguage"
                value={preferredLanguage}
                onChange={(e) =>
                  setPreferredLanguage(e.target.value as "it" | "en")
                }
                className="w-full rounded-2xl border border-white/45 bg-white/14 px-4 py-2.5 text-sm text-white backdrop-blur-lg focus:outline-none focus:ring-2 focus:ring-white/55"
              >
                <option value="it" className="text-slate-900">{tLang("it")}</option>
                <option value="en" className="text-slate-900">{tLang("en")}</option>
              </select>
            </div>

            {error ? (
              <div className="rounded-2xl border border-rose-300/70 bg-rose-400/15 px-4 py-2.5 text-xs font-medium text-rose-900">
                {error}
              </div>
            ) : null}

            <div className="flex justify-end pt-2">
              <GlassButton
                type="submit"
                variant="primary"
                size="md"
                disabled={saving}
              >
                {saving ? t("saving") : t("saveButton")}
              </GlassButton>
            </div>
          </form>
        </GlassCard>

        {/* Sezione Abbonamento e Fatturazione */}
        <GlassCard intensity="strong" className="p-6 sm:p-8 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-white/85" />
                <span>{tBilling("sectionTitle")}</span>
              </h2>
              <p className="text-sm text-white/80">
                {tBilling("sectionSubtitle")}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/40 bg-white/12 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">
                {isActive
                  ? tBilling("status.active")
                  : isTrialExpired
                    ? tBilling("status.expired")
                    : subscriptionStatus === "canceled"
                      ? tBilling("status.canceled")
                      : tBilling("status.trialing")}
              </p>
              {isActive && currentPeriodEnd ? (
                <p className="text-xs text-white/75">
                  {tBilling("renewsOn", {
                    date: formattedDate(currentPeriodEnd),
                  })}
                </p>
              ) : trialEndsAt ? (
                <p className="text-xs text-white/75">
                  {tBilling("trialEndsOn", {
                    date: formattedDate(trialEndsAt),
                  })}
                </p>
              ) : null}
            </div>

            <GlassButton
              variant={isActive ? "secondary" : "primary"}
              size="md"
              onClick={handleBillingAction}
              disabled={billingLoading}
            >
              {billingLoading
                ? tBilling("loading")
                : isActive
                  ? tBilling("manageButton")
                  : tBilling("activateButton")}
            </GlassButton>
          </div>

          {billingMessage ? (
            <div className="rounded-2xl border border-amber-300/70 bg-amber-400/15 px-4 py-2.5 text-xs font-medium text-amber-950">
              {billingMessage}
            </div>
          ) : null}
        </GlassCard>
      </div>

      {toast ? (
        <div className="fixed bottom-5 right-24 z-50 flex items-center gap-2 rounded-2xl border border-white/55 bg-white/24 px-4 py-2.5 text-sm font-medium text-white shadow-xl backdrop-blur-xl">
          <Check className="h-4 w-4 text-emerald-300" />
          <span>{toast}</span>
        </div>
      ) : null}
      <AvatarCropModal
        file={pendingAvatarFile}
        saving={uploadingAvatar}
        onCancel={() => setPendingAvatarFile(null)}
        onConfirm={handleAvatarUpload}
      />
    </DashboardShell>
  );
}
