"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  persistManagerProfile,
  uploadProfileAvatarFile,
  type ManagerProfileSnapshot,
} from "@/lib/managerProfile";
import {
  cacheAvatarFile,
  getInitialManagerProfile,
  hydrateManagerProfileFromStorage,
  isRecentLocalAvatarMutation,
  markClientHydrated,
  markLocalAvatarMutation,
  saveManagerProfileCache,
  setManagerAvatarResolved,
} from "@/lib/avatarCache";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import { PhoneVerificationBox } from "@/components/auth/PhoneVerificationBox";

const AvatarCropModal = dynamic(
  () =>
    import("@/components/chat/AvatarCropModal").then((m) => m.AvatarCropModal),
  { ssr: false }
);

const ManagerOnboardingClient = dynamic(
  () =>
    import("@/components/onboarding/ManagerOnboardingClient").then(
      (m) => m.ManagerOnboardingClient
    ),
  { ssr: false }
);
import { detectCredentialErrorField } from "@/lib/authFormat";
import {
  disableAndroidBiometricSession,
  enrollAndroidBiometricSession,
  getAndroidBiometricStatus,
  type BiometricStatus,
} from "@/lib/biometricBridge";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface SettingsClientProps {
  userId: string;
  email: string;
  initialUsername: string;
  initialFullName: string;
  initialPhone: string;
  initialPhoneVerified: boolean;
  initialHasPassword: boolean;
  initialLanguage: "it" | "en";
  subscriptionStatus: string;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  hasStripeCustomer: boolean;
}

export function SettingsClient({
  userId,
  email: initialEmail,
  initialUsername,
  initialFullName,
  initialPhone,
  initialPhoneVerified,
  initialHasPassword,
  initialLanguage,
  subscriptionStatus,
  trialEndsAt,
  currentPeriodEnd,
  hasStripeCustomer,
}: SettingsClientProps) {
  const t = useTranslations("settings");
  const tLang = useTranslations("languages");
  const tBilling = useTranslations("billing");

  const [email, setEmail] = useState(initialEmail);
  const [username, setUsername] = useState(
    () => getInitialManagerProfile(userId)?.username || initialUsername
  );
  const [fullName, setFullName] = useState(
    () => getInitialManagerProfile(userId)?.name || initialFullName
  );
  const [phone, setPhone] = useState(
    () => initialPhone || getInitialManagerProfile(userId)?.phone || ""
  );
  const [savedPhone, setSavedPhone] = useState(initialPhone);
  const [phoneVerified, setPhoneVerified] = useState(initialPhoneVerified);
  const [hasPassword, setHasPassword] = useState(initialHasPassword);

  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(
    () => getInitialManagerProfile(userId)?.avatarUrl
  );
  const [avatarResolved, setAvatarResolved] = useState<boolean>(() =>
    Boolean(getInitialManagerProfile(userId)?.avatarResolved)
  );
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [preferredLanguage, setPreferredLanguage] = useState<"it" | "en">(
    initialLanguage
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<
    "email" | "username" | "phone" | "password" | null
  >(null);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [billingLoading, setBillingLoading] = useState(false);
  const [billingMessage, setBillingMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [bioStatus, setBioStatus] = useState<BiometricStatus | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioMessage, setBioMessage] = useState<string | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const syncBio = () => setBioStatus(getAndroidBiometricStatus());
    syncBio();
    window.addEventListener("focus", syncBio);
    return () => window.removeEventListener("focus", syncBio);
  }, []);

  async function handleEnableBiometric() {
    if (bioBusy) return;
    setBioBusy(true);
    setBioMessage(null);
    const res = await enrollAndroidBiometricSession({
      title: "Attiva sblocco biometrico",
      subtitle: username ? `Abilita accesso rapido per @${username}` : "Conferma la tua identità",
      deviceLabel: "OkClient Manager Android",
    });
    setBioStatus(res.status);
    setBioBusy(false);
    if (res.ok) {
      showToast("Sblocco biometrico attivato");
    } else if (!res.cancelled) {
      setBioMessage(res.error || "Impossibile attivare lo sblocco biometrico.");
    }
  }

  async function handleDisableBiometric() {
    if (bioBusy) return;
    setBioBusy(true);
    setBioMessage(null);
    const next = await disableAndroidBiometricSession();
    setBioStatus(next);
    setBioBusy(false);
    showToast("Sblocco biometrico disattivato");
  }

  useIsomorphicLayoutEffect(() => {
    const cached = hydrateManagerProfileFromStorage(userId);
    if (!cached) return;
    if (cached.phone) setPhone((prev) => prev || cached.phone);
    if (cached.username) setUsername((prev) => prev || cached.username || "");
    if (cached.avatarUrl) setAvatarUrl(cached.avatarUrl);
    if (cached.avatarResolved) setAvatarResolved(true);
  }, [userId]);

  useEffect(() => {
    markClientHydrated();
    let active = true;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }: any) => {
      if (!active || !data.user) return;
      const u = data.user as {
        id: string;
        email?: string;
        username?: string;
        phone?: string;
        phoneVerified?: boolean;
        hasPassword?: boolean;
        user_metadata?: {
          full_name?: string;
          username?: string;
          phone?: string;
          phone_verified?: boolean;
          avatar_url?: string;
          preferred_language?: "it" | "en";
        };
      };
      const meta = u.user_metadata;
      const nextEmail = u.email?.trim() || initialEmail;
      const nextUsername =
        u.username?.trim() || meta?.username?.trim() || initialUsername;
      const nextName =
        meta?.full_name?.trim() ||
        initialFullName ||
        nextUsername ||
        nextEmail.split("@")[0] ||
        "Account";
      const nextPhone = u.phone?.trim() || meta?.phone?.trim() || initialPhone || "";
      const nextPhoneVerified = Boolean(
        u.phoneVerified ?? meta?.phone_verified ?? initialPhoneVerified
      );
      const metaAvatar = meta?.avatar_url?.trim() || undefined;
      const sameUserCached = hydrateManagerProfileFromStorage(userId);
      const preservedAvatar = metaAvatar ?? sameUserCached?.avatarUrl;

      setEmail(nextEmail);
      if (nextUsername) setUsername(nextUsername);
      setFullName(nextName);
      setPhone(nextPhone);
      setSavedPhone(nextPhone);
      setPhoneVerified(nextPhoneVerified);
      if (typeof u.hasPassword === "boolean") setHasPassword(u.hasPassword);
      if (preservedAvatar) setAvatarUrl(preservedAvatar);

      const saved = saveManagerProfileCache({
        id: userId,
        email: nextEmail,
        username: nextUsername,
        name: nextName,
        phone: nextPhone || sameUserCached?.phone || "",
        phoneVerified: nextPhoneVerified,
        avatarUrl: preservedAvatar,
        avatarResolved: Boolean(
          metaAvatar || sameUserCached?.avatarResolved || !nextPhone
        ),
      });
      if (saved.avatarResolved) {
        setAvatarResolved(true);
      }

      if (nextPhone) {
        fetch(`/api/messaging/accounts?phone=${encodeURIComponent(nextPhone)}`)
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
                (match ? undefined : metaAvatar ?? preservedAvatar);

              setManagerAvatarResolved(userId, resolvedUrl);
              setAvatarUrl(resolvedUrl);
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
      if (!detail || detail.id !== userId) return;
      setFullName(detail.name);
      setEmail(detail.email);
      if (detail.username) setUsername(detail.username);
      setPhone(detail.phone);
      setSavedPhone(detail.phone);
      if (typeof detail.phoneVerified === "boolean") {
        setPhoneVerified(detail.phoneVerified);
      }
      setAvatarUrl(detail.avatarUrl);
      setAvatarResolved(true);
    };
    window.addEventListener("okclient-account-updated", onAccountUpdated);

    return () => {
      active = false;
      window.removeEventListener("okclient-account-updated", onAccountUpdated);
    };
  }, [userId, initialEmail, initialUsername, initialFullName, initialPhone, initialPhoneVerified]);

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
    }, 2800);
  }

  async function handleAvatarUpload(file: File | undefined) {
    if (!file) return;
    setUploadingAvatar(true);
    try {
      markLocalAvatarMutation();
      const nextUrl = await uploadProfileAvatarFile(file);
      if (!nextUrl) {
        setError("Impossibile caricare la foto profilo.");
        return;
      }
      await cacheAvatarFile(userId, nextUrl, file);
      setAvatarUrl(nextUrl);
      setAvatarResolved(true);
      setPendingAvatarFile(null);
      await persistManagerProfile(
        {
          id: userId,
          email,
          username,
          name: fullName.trim() || username || email.split("@")[0] || "Account",
          phone: savedPhone.trim(),
          phoneVerified,
          language: preferredLanguage,
          avatarUrl: nextUrl,
        },
        { avatarFile: file }
      );
      showToast("Foto profilo aggiornata");
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  async function handleRemoveAvatar() {
    setUploadingAvatar(true);
    try {
      markLocalAvatarMutation();
      setManagerAvatarResolved(userId, undefined);
      setAvatarUrl(undefined);
      setAvatarResolved(true);
      await persistManagerProfile({
        id: userId,
        email,
        username,
        name: fullName.trim() || username || email.split("@")[0] || "Account",
        phone: savedPhone.trim(),
        phoneVerified,
        language: preferredLanguage,
        avatarUrl: undefined,
      });
      showToast("Foto profilo rimossa");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSubmitCredentials(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setErrorField(null);

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanName = fullName.trim();

    if (!cleanUsername || !cleanEmail) {
      setError("Username ed email sono obbligatori.");
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        username: cleanUsername,
        email: cleanEmail,
        fullName: cleanName || cleanUsername,
        preferredLanguage,
      };
      if (cleanPhone) {
        payload.phone = cleanPhone;
      }

      const res = await fetch("/api/auth/credentials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: {
          id: string;
          email: string;
          username: string;
          phone?: string;
          phoneVerified?: boolean;
          user_metadata?: {
            full_name?: string;
            preferred_language?: "it" | "en";
            avatar_url?: string;
          };
        };
        error?: string;
      };

      if (!res.ok || !json.user) {
        const msg = json.error || t("saveError");
        setError(msg);
        setErrorField(detectCredentialErrorField(msg));
        return;
      }

      const nextEmail = json.user.email || cleanEmail;
      const nextUsername = json.user.username || cleanUsername;
      const nextPhone = json.user.phone || cleanPhone;
      const nextPhoneVerified = Boolean(json.user.phoneVerified);
      const nextName =
        json.user.user_metadata?.full_name || cleanName || nextUsername;

      setEmail(nextEmail);
      setUsername(nextUsername);
      setPhone(nextPhone);
      setSavedPhone(nextPhone);
      setPhoneVerified(nextPhoneVerified);
      setFullName(nextName);

      await persistManagerProfile(
        {
          id: userId,
          email: nextEmail,
          username: nextUsername,
          name: nextName,
          phone: nextPhone,
          phoneVerified: nextPhoneVerified,
          language: preferredLanguage,
          avatarUrl: json.user.user_metadata?.avatar_url ?? avatarUrl,
        },
        { skipMessagingSync: true }
      );

      showToast("Credenziali e profilo aggiornati!");
    } catch {
      setError("Impossibile salvare le credenziali. Riprova.");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (hasPassword && !currentPassword) {
      setPasswordError("Inserisci la password attuale.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("La nuova password deve contenere almeno 8 caratteri.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("La nuova password e la conferma non coincidono.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/auth/credentials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: hasPassword ? currentPassword : undefined,
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        sessionsRevoked?: number;
        error?: string;
      };

      if (!res.ok) {
        setPasswordError(json.error || "Impossibile aggiornare la password.");
        return;
      }

      setHasPassword(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      const revokedNote =
        typeof json.sessionsRevoked === "number" && json.sessionsRevoked > 0
          ? ` (${json.sessionsRevoked} altre sessioni disconnesse per sicurezza).`
          : ".";
      setPasswordSuccess(`Password aggiornata con successo${revokedNote}`);
      showToast("Password aggiornata!");
    } catch {
      setPasswordError("Errore di connessione durante il cambio password.");
    } finally {
      setSavingPassword(false);
    }
  }

  const phoneHasUnsavedChanges =
    phone.trim() !== savedPhone.trim() && phone.trim().length > 0;

  return (
    <DashboardShell>
      <div className="mx-auto w-full max-w-3xl flex-1 space-y-4 md:space-y-6">
        {/* Sezione Profilo e Credenziali */}
        <GlassCard intensity="strong" className="p-4 md:p-8 space-y-5 md:space-y-6">
          <div className="flex flex-wrap items-center gap-4 border-b border-white/25 pb-5">
            {avatarUrl ? (
              <ProfileAvatar
                name={fullName || username || email || "Account"}
                avatarUrl={avatarUrl}
                size="xl"
                fallback="A"
                cacheScope={userId}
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
                  name={fullName || username || email || "Account"}
                  avatarUrl={avatarUrl}
                  size="xl"
                  fallback="A"
                  cacheScope={userId}
                  loading={!avatarResolved}
                />
              </button>
            )}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-semibold text-white">
                  {fullName || username || email}
                </p>
                <span className="shrink-0 rounded-full border border-sky-200/55 bg-sky-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-sky-100">
                  Account Manager
                </span>
                {phoneVerified ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300/60 bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-100">
                    <CheckCircle2 className="h-3 w-3" />
                    Telefono verificato
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300/60 bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-100">
                    <AlertTriangle className="h-3 w-3" />
                    Telefono non verificato
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-white/80">
                {username ? <span>@{username}</span> : null}
                {email ? <span className="truncate">{email}</span> : null}
                {savedPhone ? <span>{savedPhone}</span> : null}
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

          <form onSubmit={handleSubmitCredentials} className="space-y-4">
            <GlassInput
              name="accountType"
              type="text"
              label="Tipo account"
              value="Manager"
              disabled
              className="opacity-85 cursor-not-allowed"
            />

            <GlassInput
              name="username"
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              required
              label="Username"
              placeholder="tuo_username"
              helperText="Identificativo univoco per accedere (3-30 caratteri minuscoli)."
              error={errorField === "username" ? error ?? undefined : undefined}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />

            <GlassInput
              name="email"
              type="email"
              required
              label={t("emailLabel")}
              placeholder="nome@agenzia.it"
              error={errorField === "email" ? error ?? undefined : undefined}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <GlassInput
              name="fullName"
              type="text"
              label="Nome visualizzato"
              placeholder={t("fullNamePlaceholder")}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />

            <GlassInput
              name="phone"
              type="tel"
              label="Numero di telefono (Chat)"
              placeholder="+39 333 123 4567"
              helperText={
                phoneHasUnsavedChanges
                  ? "Salva le credenziali prima di verificare il nuovo numero."
                  : "Cambiando il numero dovrai confermarlo nuovamente."
              }
              error={errorField === "phone" ? error ?? undefined : undefined}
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
                <option value="it" className="text-slate-900">
                  {tLang("it")}
                </option>
                <option value="en" className="text-slate-900">
                  {tLang("en")}
                </option>
              </select>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-2xl border border-rose-300/70 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100"
              >
                {error}
              </div>
            ) : null}

            <div className="flex justify-end pt-2">
              <GlassButton
                type="submit"
                variant="primary"
                size="md"
                className="w-full md:w-auto"
                disabled={saving}
              >
                {saving ? t("saving") : "Salva credenziali e profilo"}
              </GlassButton>
            </div>
          </form>

          {/* Conferma telefono dal profilo */}
          <div className="border-t border-white/20 pt-5">
            {phoneHasUnsavedChanges ? (
              <div className="rounded-2xl border border-amber-300/60 bg-amber-400/18 px-4 py-3 text-xs text-amber-100">
                Hai modificato il numero di telefono nel modulo qui sopra: salva prima le credenziali per poter richiedere il codice di verifica per il nuovo numero.
              </div>
            ) : (
              <PhoneVerificationBox
                phone={savedPhone}
                phoneVerified={phoneVerified}
                onVerified={() => {
                  setPhoneVerified(true);
                  void persistManagerProfile(
                    {
                      id: userId,
                      email,
                      username,
                      name: fullName.trim() || username || email,
                      phone: savedPhone,
                      phoneVerified: true,
                      language: preferredLanguage,
                      avatarUrl,
                    },
                    { skipMessagingSync: true }
                  );
                  showToast("Numero di telefono verificato!");
                }}
              />
            )}
          </div>
        </GlassCard>

        {/* Sezione Cambio Password */}
        <GlassCard intensity="strong" className="p-4 md:p-8 space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-white/85" />
              <span>{hasPassword ? "Cambio password" : "Imposta password"}</span>
            </h2>
            <p className="text-sm text-white/80">
              Aggiorna la password del tuo account. Le altre sessioni attive verranno disconnesse per sicurezza.
            </p>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            {hasPassword ? (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="currentPassword"
                  className="text-sm font-medium text-white/95"
                >
                  Password attuale
                </label>
                <div className="relative">
                  <input
                    id="currentPassword"
                    type={showPasswords ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    placeholder="Inserisci la password attuale"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-2xl border border-white/55 bg-white/16 px-4 py-2.5 pr-11 text-sm text-white placeholder:text-white/70 backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_6px_18px_-6px_rgba(15,23,42,0.16)] focus:outline-none focus:ring-2 focus:ring-white/60 focus:bg-white/24 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords((prev) => !prev)}
                    aria-label={
                      showPasswords ? "Nascondi password" : "Mostra password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/75 hover:text-white cursor-pointer"
                  >
                    {showPasswords ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            ) : null}

            <GlassInput
              name="newPassword"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              label="Nuova password"
              placeholder="Almeno 8 caratteri"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />

            <GlassInput
              name="confirmNewPassword"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              label="Conferma nuova password"
              placeholder="Ripeti la nuova password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
            />

            {passwordError ? (
              <div
                role="alert"
                className="rounded-2xl border border-rose-300/70 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100"
              >
                {passwordError}
              </div>
            ) : null}

            {passwordSuccess ? (
              <div className="rounded-2xl border border-emerald-300/60 bg-emerald-400/20 px-4 py-2.5 text-xs font-medium text-emerald-100">
                {passwordSuccess}
              </div>
            ) : null}

            <div className="flex justify-end pt-1">
              <GlassButton
                type="submit"
                variant="primary"
                size="md"
                className="w-full md:w-auto"
                disabled={savingPassword}
              >
                {savingPassword ? "Aggiornamento..." : "Aggiorna password"}
              </GlassButton>
            </div>
          </form>
        </GlassCard>

        {/* Sezione Sblocco Biometrico */}
        <GlassCard intensity="strong" className="p-4 md:p-8 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Fingerprint className="h-5 w-5 text-white/85" />
                <span>Sblocco biometrico</span>
              </h2>
              <p className="text-sm text-white/80">
                Accedi più velocemente con impronta digitale o riconoscimento
                facciale sull&apos;app Android, con chiave cifrata in Android
                Keystore.
              </p>
            </div>
            {bioStatus?.bridgeAvailable ? (
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  bioStatus.available && bioStatus.enrolled
                    ? "border-emerald-300/60 bg-emerald-400/20 text-emerald-100"
                    : bioStatus.available
                      ? "border-white/40 bg-white/12 text-white/90"
                      : "border-amber-300/50 bg-amber-400/15 text-amber-100"
                }`}
              >
                {bioStatus.available && bioStatus.enrolled
                  ? "Attivo"
                  : bioStatus.available
                    ? "Non attivo"
                    : "Non disponibile"}
              </span>
            ) : null}
          </div>

          {bioStatus?.bridgeAvailable ? (
            bioStatus.available ? (
              <div className="space-y-3">
                <div className="rounded-2xl border border-white/30 bg-white/10 p-3.5 text-xs text-white/85 flex items-start gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-200 mt-0.5" />
                  <span>
                    {bioStatus.enrolled
                      ? `Attivo su questo dispositivo${
                          bioStatus.accountLabel
                            ? ` per ${bioStatus.accountLabel}`
                            : ""
                        }. Nessuna password salvata in chiaro.`
                      : "Pronto per l'attivazione. Il token di sessione viene cifrato con Android Keystore e sbloccato solo dal tuo sensore biometrico."}
                  </span>
                </div>

                {bioMessage ? (
                  <div
                    role="alert"
                    className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100"
                  >
                    {bioMessage}
                  </div>
                ) : null}

                <div className="flex flex-wrap justify-end gap-2">
                  {bioStatus.enrolled ? (
                    <GlassButton
                      type="button"
                      variant="danger"
                      size="md"
                      disabled={bioBusy}
                      onClick={handleDisableBiometric}
                    >
                      {bioBusy ? "Disattivazione..." : "Disattiva sblocco biometrico"}
                    </GlassButton>
                  ) : (
                    <GlassButton
                      type="button"
                      variant="success"
                      size="md"
                      disabled={bioBusy}
                      onClick={handleEnableBiometric}
                    >
                      <Fingerprint className="h-4 w-4" />
                      <span>
                        {bioBusy ? "Conferma sul sensore..." : "Attiva sblocco biometrico"}
                      </span>
                    </GlassButton>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-300/40 bg-amber-500/15 p-3.5 text-xs text-amber-100">
                {bioStatus.message}
              </div>
            )
          ) : (
            <div className="rounded-2xl border border-white/30 bg-white/10 p-3.5 text-xs text-white/80">
              Lo sblocco con impronta digitale o volto è disponibile
              nell&apos;app Android OkClient Manager tramite Android Keystore.
              Da browser web utilizza email o username e password.
            </div>
          )}
        </GlassCard>

        {/* Sezione Abbonamento e Fatturazione */}
        <GlassCard intensity="strong" className="p-4 md:p-8 space-y-4">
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
              className="w-full md:w-auto"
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

        {/* Sezione Guida introduttiva e Aiuto */}
        <GlassCard intensity="strong" className="p-4 md:p-8 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-sky-200" />
                <span>Guida introduttiva e tutorial</span>
              </h2>
              <p className="text-sm text-white/80">
                Rivedi in qualsiasi momento la panoramica di Dashboard, Chat
                clienti, Post, Calendario e sicurezza account.
              </p>
            </div>
            <GlassButton
              type="button"
              variant="secondary"
              size="md"
              className="w-full sm:w-auto shrink-0"
              onClick={() => setTutorialOpen(true)}
            >
              <BookOpen className="h-4 w-4" />
              <span>Rivedi tutorial</span>
            </GlassButton>
          </div>
        </GlassCard>
      </div>

      {toast ? (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 md:top-auto md:left-auto md:translate-x-0 md:bottom-5 md:right-24 z-50 max-w-[calc(100vw-1.5rem)] md:max-w-none flex items-center gap-2 rounded-2xl border border-white/55 bg-white/24 px-4 py-2.5 text-sm font-medium text-white shadow-xl backdrop-blur-xl">
          <Check className="h-4 w-4 text-emerald-300" />
          <span>{toast}</span>
        </div>
      ) : null}
      {tutorialOpen ? (
        <ManagerOnboardingClient
          reviewMode
          isAuthenticated
          onClose={() => setTutorialOpen(false)}
        />
      ) : null}
      {pendingAvatarFile && (
        <AvatarCropModal
          file={pendingAvatarFile}
          saving={uploadingAvatar}
          onCancel={() => setPendingAvatarFile(null)}
          onConfirm={handleAvatarUpload}
        />
      )}
    </DashboardShell>
  );
}
