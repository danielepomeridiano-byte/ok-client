"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";
import { PhoneVerificationBox } from "@/components/auth/PhoneVerificationBox";
import {
  detectCredentialErrorField,
  evaluatePasswordStrength,
  normalizePhonePreview,
  suggestUsernameFromName,
  validateEmailInline,
  validatePhoneInline,
  validateUsernameInline,
} from "@/lib/authFormat";
import { markManagerOnboardingSeen } from "@/lib/onboardingState";

interface WelcomeEmailSummary {
  sent: boolean;
  status: "sent" | "queued_no_provider" | "failed";
  provider: string;
  from: string;
  emailProviderConfigured: boolean;
  reason?: string;
}

interface CreatedUserSummary {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  phoneVerified: boolean;
  welcomeEmail?: WelcomeEmailSummary;
}

const WIZARD_STEPS = [
  { id: 0, title: "Identità", icon: User },
  { id: 1, title: "Contatti", icon: Mail },
  { id: 2, title: "Sicurezza", icon: ShieldCheck },
  { id: 3, title: "Verifica", icon: CheckCircle2 },
] as const;

export function ManagerSignupWizard() {
  const t = useTranslations("auth");
  const tBrand = useTranslations("brand");
  const router = useRouter();

  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);

  // Step 0: Identity
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameTouched, setUsernameTouched] = useState(false);

  // Step 1: Contact
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  // Step 2: Security
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Touched & server error state
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverErrorField, setServerErrorField] = useState<
    "email" | "username" | "phone" | "password" | null
  >(null);
  const [loading, setLoading] = useState(false);
  const [createdUser, setCreatedUser] = useState<CreatedUserSummary | null>(null);

  const usernameError = validateUsernameInline(username);
  const emailError = validateEmailInline(email);
  const phoneError = validatePhoneInline(phone);
  const normalizedPhone = normalizePhonePreview(phone);
  const pwStrength = evaluatePasswordStrength(password);
  const passwordMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

  function markTouched(field: string) {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  function clearServerErrorFor(field: "email" | "username" | "phone" | "password") {
    if (serverErrorField === field) {
      setServerError(null);
      setServerErrorField(null);
    }
  }

  function handleFullNameChange(val: string) {
    setFullName(val);
    if (!usernameTouched) {
      const suggested = suggestUsernameFromName(val);
      setUsername(suggested);
    }
  }

  function handleNextFromStep0() {
    setServerError(null);
    markTouched("username");
    if (usernameError) return;
    setStep(1);
  }

  function handleNextFromStep1() {
    setServerError(null);
    markTouched("email");
    markTouched("phone");
    if (emailError || phoneError) return;
    setStep(2);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (step === 0) {
      handleNextFromStep0();
      return;
    }
    if (step === 1) {
      handleNextFromStep1();
      return;
    }
    if (step !== 2) return;

    setServerError(null);
    setServerErrorField(null);
    markTouched("password");
    markTouched("confirmPassword");

    if (usernameError) {
      setStep(0);
      return;
    }
    if (emailError || phoneError) {
      setStep(1);
      return;
    }
    if (password.length < 8) {
      setServerError("La password deve contenere almeno 8 caratteri.");
      setServerErrorField("password");
      return;
    }
    if (password !== confirmPassword) {
      setServerError("La password e la conferma non coincidono.");
      setServerErrorField("password");
      return;
    }

    setLoading(true);
    try {
      const cleanUsername = username.trim().toLowerCase();
      const cleanEmail = email.trim();
      const cleanPhone = phone.trim();
      const cleanFullName = fullName.trim();

      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: cleanUsername,
          fullName: cleanFullName || undefined,
          email: cleanEmail,
          phone: cleanPhone,
          password,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        user?: {
          id: string;
          username: string;
          email: string;
          phone?: string;
          phoneVerified?: boolean;
          user_metadata?: { full_name?: string; phone?: string };
        };
        welcomeEmail?: WelcomeEmailSummary;
        error?: string;
      };

      if (!res.ok || !json.user) {
        const msg = json.error || t("errors.generic");
        const field = detectCredentialErrorField(msg);
        setServerError(msg);
        setServerErrorField(field);
        if (field === "username") setStep(0);
        else if (field === "email" || field === "phone") setStep(1);
        setLoading(false);
        return;
      }

      markManagerOnboardingSeen(json.user.id);
      const registeredPhone =
        json.user.phone || json.user.user_metadata?.phone || cleanPhone;
      setCreatedUser({
        id: json.user.id,
        username: json.user.username || cleanUsername,
        fullName:
          json.user.user_metadata?.full_name || cleanFullName || cleanUsername,
        email: json.user.email || cleanEmail,
        phone: registeredPhone,
        phoneVerified: Boolean(json.user.phoneVerified),
        welcomeEmail: json.welcomeEmail,
      });
      setStep(3);
      setLoading(false);
    } catch {
      setServerError("Impossibile contattare il server. Controlla la connessione e riprova.");
      setLoading(false);
    }
  }

  function handleContinueToDashboard() {
    router.push("/dashboard");
    router.refresh();
  }

  const strengthBarColor =
    pwStrength.score >= 4
      ? "bg-emerald-300"
      : pwStrength.score === 3
        ? "bg-sky-300"
        : pwStrength.score === 2
          ? "bg-amber-300"
          : "bg-rose-300";

  return (
    <div className="min-h-dvh md:min-h-screen flex items-center justify-center px-3 py-6 md:px-4 md:py-10">
      <div className="w-full max-w-md space-y-4 md:space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/ok-icon.png"
              alt={tBrand("name")}
              className="h-10 w-10 rounded-xl border border-white/55 object-cover shadow-sm"
            />
            <span className="text-xl font-bold tracking-tight text-white drop-shadow-xs">
              {tBrand("name")}
            </span>
          </Link>
        </div>

        <GlassCard intensity="strong" className="p-5 md:p-7 space-y-5">
          {/* Progress Header */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-100/90">
                  Registrazione guidata Manager
                </p>
                <h1 className="text-xl font-bold text-white leading-tight">
                  {step === 0 && "Scegli profilo e username"}
                  {step === 1 && "Aggiungi email e telefono"}
                  {step === 2 && "Imposta una password sicura"}
                  {step === 3 && "Account attivo e pronto"}
                </h1>
              </div>
              <span className="rounded-full border border-white/40 bg-white/12 px-2.5 py-1 text-[11px] font-semibold text-white shrink-0">
                {step + 1} / {WIZARD_STEPS.length}
              </span>
            </div>

            <div
              className="grid grid-cols-4 gap-1.5"
              aria-label="Avanzamento registrazione"
            >
              {WIZARD_STEPS.map((s) => {
                const active = s.id === step;
                const done = s.id < step;
                const canJump = !createdUser && s.id < step;
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={!canJump}
                    onClick={() => {
                      if (canJump) setStep(s.id);
                    }}
                    className={`flex flex-col gap-1 text-left ${
                      canJump ? "cursor-pointer" : "cursor-default"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-full rounded-full transition-all ${
                        active
                          ? "bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]"
                          : done
                            ? "bg-emerald-300/85"
                            : "bg-white/25"
                      }`}
                    />
                    <span
                      className={`text-[10px] font-medium truncate ${
                        active
                          ? "text-white"
                          : done
                            ? "text-emerald-100/90"
                            : "text-white/60"
                      }`}
                    >
                      {s.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {step === 3 && createdUser ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-300/60 bg-emerald-400/20 p-4 text-center space-y-2">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-emerald-200/70 bg-emerald-400/25 text-emerald-50">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <p className="text-base font-bold text-white">
                  Benvenuto, {createdUser.fullName}!
                </p>
                <p className="text-xs text-emerald-50/95">
                  Account <strong className="text-white">@{createdUser.username}</strong> ({createdUser.email}) creato con successo.
                </p>
              </div>

              {/* Honest Welcome Email Status Banner */}
              {createdUser.welcomeEmail ? (
                createdUser.welcomeEmail.sent ? (
                  <div className="rounded-2xl border border-sky-200/55 bg-sky-400/20 px-3.5 py-3 text-xs text-sky-50 flex items-start gap-2.5">
                    <Mail className="h-4 w-4 shrink-0 text-sky-200 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-semibold text-white">
                        Email di benvenuto inviata
                      </p>
                      <p className="text-sky-100/95 leading-relaxed">
                        Abbiamo inviato il riepilogo del tuo account (senza password) a{" "}
                        <strong>{createdUser.email}</strong> da{" "}
                        <strong>{createdUser.welcomeEmail.from}</strong>.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-amber-300/60 bg-amber-400/18 px-3.5 py-3 text-xs text-amber-50 flex items-start gap-2.5">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-200 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-semibold text-white">
                        Account attivo &bull; Email di benvenuto in coda
                      </p>
                      <p className="text-amber-100/95 leading-relaxed">
                        {createdUser.welcomeEmail.emailProviderConfigured
                          ? "L'invio dell'email di benvenuto non è andato a buon fine temporaneamente ed è stato registrato in outbox per il retry."
                          : "Il provider email del server non è ancora configurato: nessuna email finta è stata inviata. La benvenuto è registrata in outbox D1 (mittente teamokclient@gmail.com) pronta per l'invio."}
                      </p>
                    </div>
                  </div>
                )
              ) : null}

              <PhoneVerificationBox
                phone={createdUser.phone}
                phoneVerified={createdUser.phoneVerified}
                autoRequest
                onVerified={() =>
                  setCreatedUser((prev) =>
                    prev ? { ...prev, phoneVerified: true } : prev
                  )
                }
                onContinue={handleContinueToDashboard}
                continueLabel="Vai alla Dashboard"
                skipLabel="Entra subito in Dashboard e verifica più tardi"
              />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* STEP 0: Identity */}
              {step === 0 && (
                <div className="space-y-4">
                  <p className="text-xs text-white/80 leading-relaxed">
                    Inserisci il nome del tuo studio o profilo e scegli lo
                    username univoco che userai per accedere.
                  </p>

                  <GlassInput
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    label="Nome visualizzato o Studio (opzionale)"
                    placeholder="Es. Studio Verde Social"
                    helperText="Mostrato nella dashboard e nelle chat con i clienti."
                    value={fullName}
                    onChange={(e) => handleFullNameChange(e.target.value)}
                  />

                  <GlassInput
                    name="username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    required
                    label="Username *"
                    placeholder="es. studio_verde"
                    helperText="3-30 caratteri minuscoli (lettere, numeri, '.', '_' o '-')."
                    error={
                      serverErrorField === "username"
                        ? serverError ?? undefined
                        : touched.username && usernameError
                          ? usernameError
                          : undefined
                    }
                    value={username}
                    onBlur={() => markTouched("username")}
                    onChange={(e) => {
                      setUsernameTouched(true);
                      setUsername(e.target.value.toLowerCase());
                      clearServerErrorFor("username");
                    }}
                  />

                  {username.trim() && !usernameError && serverErrorField !== "username" ? (
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/55 bg-emerald-400/20 px-3 py-1 text-xs font-medium text-emerald-100">
                      <Check className="h-3.5 w-3.5" />
                      <span>Identificativo valido: @{username.trim().toLowerCase()}</span>
                    </div>
                  ) : null}
                </div>
              )}

              {/* STEP 1: Contacts */}
              {step === 1 && (
                <div className="space-y-4">
                  <p className="text-xs text-white/80 leading-relaxed">
                    Email e telefono proteggono il tuo account e collegano la
                    chat clienti sincronizzata.
                  </p>

                  <GlassInput
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    label={`${t("emailLabel")} *`}
                    placeholder={t("emailPlaceholder")}
                    helperText="Riceverai qui l'email di benvenuto e i codici di recupero da teamokclient@gmail.com."
                    error={
                      serverErrorField === "email"
                        ? serverError ?? undefined
                        : touched.email && emailError
                          ? emailError
                          : undefined
                    }
                    value={email}
                    onBlur={() => markTouched("email")}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearServerErrorFor("email");
                    }}
                  />

                  <GlassInput
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    required
                    label="Numero di telefono *"
                    placeholder="+39 333 123 4567"
                    helperText="Usato per identificare il tuo profilo nella Chat clienti."
                    error={
                      serverErrorField === "phone"
                        ? serverError ?? undefined
                        : touched.phone && phoneError
                          ? phoneError
                          : undefined
                    }
                    value={phone}
                    onBlur={() => markTouched("phone")}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      clearServerErrorFor("phone");
                    }}
                  />

                  {phone.trim() && !phoneError && serverErrorField !== "phone" ? (
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/55 bg-emerald-400/20 px-3 py-1 text-xs font-medium text-emerald-100">
                      <Phone className="h-3 w-3" />
                      <span>Formato salvato: {normalizedPhone}</span>
                    </div>
                  ) : null}
                </div>
              )}

              {/* STEP 2: Security & Summary */}
              {step === 2 && (
                <div className="space-y-4">
                  {/* Compact Editable Summary */}
                  <div className="rounded-2xl border border-white/35 bg-white/10 p-3 text-xs text-white/85 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white truncate">
                        @{username.trim().toLowerCase()}
                        {fullName.trim() ? ` (${fullName.trim()})` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => setStep(0)}
                        className="text-[11px] font-semibold text-sky-200 hover:underline cursor-pointer shrink-0"
                      >
                        Modifica
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-white/75">
                      <span className="truncate">
                        {email.trim()} &bull; {normalizedPhone || phone.trim()}
                      </span>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="text-[11px] font-semibold text-sky-200 hover:underline cursor-pointer shrink-0"
                      >
                        Modifica
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="signup-password"
                      className="text-sm font-medium text-white/95"
                    >
                      {t("passwordLabel")} *
                    </label>
                    <div className="relative">
                      <input
                        id="signup-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        placeholder="Almeno 8 caratteri"
                        value={password}
                        onBlur={() => markTouched("password")}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearServerErrorFor("password");
                        }}
                        className="w-full rounded-2xl border border-white/55 bg-white/16 px-4 py-2.5 pr-11 text-sm text-white placeholder:text-white/70 backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_6px_18px_-6px_rgba(15,23,42,0.16)] focus:outline-none focus:ring-2 focus:ring-white/60 focus:bg-white/24 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Nascondi password" : "Mostra password"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/75 hover:text-white cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    {/* Strength Indicator & Requirements */}
                    {password.length > 0 ? (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-white/75">Sicurezza password</span>
                          <span className="font-semibold text-white">
                            {pwStrength.label}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((lvl) => (
                            <span
                              key={lvl}
                              className={`h-1 rounded-full transition-colors ${
                                pwStrength.score >= lvl
                                  ? strengthBarColor
                                  : "bg-white/20"
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-white/80">
                          <span
                            className={
                              pwStrength.hasMinLength
                                ? "text-emerald-200"
                                : "text-white/65"
                            }
                          >
                            {pwStrength.hasMinLength ? "✓" : "•"} Almeno 8 caratteri
                          </span>
                          <span
                            className={
                              pwStrength.hasLetterAndNumber
                                ? "text-emerald-200"
                                : "text-white/65"
                            }
                          >
                            {pwStrength.hasLetterAndNumber ? "✓" : "•"} Lettere e numeri
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <GlassInput
                    name="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    label="Conferma password *"
                    placeholder="Ripeti la password"
                    error={
                      serverErrorField === "password"
                        ? serverError ?? undefined
                        : passwordMismatch
                          ? "Le due password non coincidono."
                          : undefined
                    }
                    value={confirmPassword}
                    onBlur={() => markTouched("confirmPassword")}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      clearServerErrorFor("password");
                    }}
                  />
                </div>
              )}

              {serverError && !serverErrorField ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100"
                >
                  {serverError}
                </div>
              ) : null}

              {/* Wizard Footer Actions */}
              <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-white/20">
                {step > 0 ? (
                  <GlassButton
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={loading}
                    onClick={() => {
                      setServerError(null);
                      setStep((prev) => (prev > 0 ? ((prev - 1) as 0 | 1 | 2) : 0));
                    }}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Indietro</span>
                  </GlassButton>
                ) : (
                  <Link
                    href="/?tour=1"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-white/80 hover:text-white underline-offset-4 hover:underline"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-sky-200" />
                    <span>Rivedi tutorial</span>
                  </Link>
                )}

                {step < 2 ? (
                  <GlassButton type="submit" variant="primary" size="md">
                    <span>Avanti</span>
                    <ArrowRight className="h-4 w-4" />
                  </GlassButton>
                ) : (
                  <GlassButton
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={loading}
                  >
                    {loading ? t("loading") : "Crea account Manager"}
                  </GlassButton>
                )}
              </div>
            </form>
          )}

          {step < 3 ? (
            <p className="text-center text-sm text-white/80 pt-1">
              {t("hasAccount")}{" "}
              <Link
                href="/login"
                className="font-semibold text-white underline-offset-4 hover:underline"
              >
                {t("goToLogin")}
              </Link>
            </p>
          ) : null}
        </GlassCard>
      </div>
    </div>
  );
}
