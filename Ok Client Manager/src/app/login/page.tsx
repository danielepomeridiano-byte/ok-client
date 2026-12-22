"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";
import { formatCountdown, formatLockDurationLabel } from "@/lib/authFormat";
import { markManagerOnboardingSeen } from "@/lib/onboardingState";
import {
  enrollAndroidBiometricSession,
  getAndroidBiometricStatus,
  loginWithAndroidBiometric,
  type BiometricStatus,
} from "@/lib/biometricBridge";

interface LockState {
  identifier: string;
  lockEndMs: number;
  initialDurationSeconds: number;
  lockLevel: number;
  accountBlocked: boolean;
  message: string;
}

export default function LoginPage() {
  const t = useTranslations("auth");
  const tBrand = useTranslations("brand");
  const router = useRouter();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [lockState, setLockState] = useState<LockState | null>(null);
  const [countdownSeconds, setCountdownSeconds] = useState<number>(0);
  const [lockExpiredNotice, setLockExpiredNotice] = useState(false);
  const [loading, setLoading] = useState(false);

  // Android Biometric state
  const [bioStatus, setBioStatus] = useState<BiometricStatus | null>(null);
  const [bioLoading, setBioLoading] = useState(false);
  const [bioError, setBioError] = useState<string | null>(null);
  const [biometricOfferUser, setBiometricOfferUser] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const [bioEnrollBusy, setBioEnrollBusy] = useState(false);
  const [bioEnrollDone, setBioEnrollDone] = useState(false);

  useEffect(() => {
    const refreshBio = () => setBioStatus(getAndroidBiometricStatus());
    refreshBio();
    window.addEventListener("focus", refreshBio);
    document.addEventListener("visibilitychange", refreshBio);
    return () => {
      window.removeEventListener("focus", refreshBio);
      document.removeEventListener("visibilitychange", refreshBio);
    };
  }, []);

  const normalizedIdentifier = identifier.trim().toLowerCase();
  const lockAppliesToCurrent =
    lockState !== null && lockState.identifier === normalizedIdentifier;
  const isAccountBlocked = Boolean(
    lockAppliesToCurrent && lockState?.accountBlocked
  );
  const isTimedLocked = Boolean(
    lockAppliesToCurrent &&
      lockState &&
      !lockState.accountBlocked &&
      countdownSeconds > 0
  );
  const submitDisabled = loading || isAccountBlocked || isTimedLocked;

  useEffect(() => {
    if (!lockState || lockState.accountBlocked || !lockState.lockEndMs) {
      setCountdownSeconds(0);
      return;
    }

    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((lockState.lockEndMs - Date.now()) / 1000)
      );
      setCountdownSeconds(remaining);
      if (remaining <= 0) {
        setLockExpiredNotice(true);
      }
    };

    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [lockState]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitDisabled) return;

    setError(null);
    setLockExpiredNotice(false);

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !password) {
      setError(t("errors.missingFields"));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: trimmedIdentifier,
          password,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        user?: {
          id: string;
          email: string;
          username?: string;
          phone?: string;
          user_metadata?: {
            full_name?: string;
            phone?: string;
          };
        };
        error?: string;
        attemptsRemaining?: number;
        lockedUntil?: string | null;
        lockSecondsRemaining?: number;
        lockLevel?: number;
        accountBlocked?: boolean;
      };

      if (!res.ok || !json.user) {
        const isBlocked = Boolean(json.accountBlocked) || res.status === 423;
        const lockSecs =
          typeof json.lockSecondsRemaining === "number"
            ? json.lockSecondsRemaining
            : 0;
        const parsedLockedUntil = json.lockedUntil
          ? Date.parse(json.lockedUntil)
          : 0;
        const lockEndMs =
          parsedLockedUntil > Date.now()
            ? parsedLockedUntil
            : lockSecs > 0
              ? Date.now() + lockSecs * 1000
              : 0;

        if (isBlocked) {
          setAttemptsRemaining(0);
          setLockState({
            identifier: trimmedIdentifier.toLowerCase(),
            lockEndMs,
            initialDurationSeconds: lockSecs || 86400,
            lockLevel: json.lockLevel ?? 5,
            accountBlocked: true,
            message:
              json.error ||
              "Account bloccato per troppi tentativi falliti. Completa il recupero password per sbloccarlo.",
          });
          setError(null);
        } else if (res.status === 429 || lockEndMs > Date.now()) {
          const effectiveSeconds = Math.max(
            1,
            lockSecs || Math.ceil((lockEndMs - Date.now()) / 1000)
          );
          setAttemptsRemaining(0);
          setLockState({
            identifier: trimmedIdentifier.toLowerCase(),
            lockEndMs: lockEndMs || Date.now() + effectiveSeconds * 1000,
            initialDurationSeconds: effectiveSeconds,
            lockLevel: json.lockLevel ?? 1,
            accountBlocked: false,
            message:
              json.error ||
              "Troppi tentativi falliti. Account temporaneamente bloccato.",
          });
          setCountdownSeconds(effectiveSeconds);
          setError(null);
        } else {
          setLockState(null);
          setError(json.error || t("errors.invalidCredentials"));
          if (res.status === 401 && typeof json.attemptsRemaining === "number") {
            setAttemptsRemaining(json.attemptsRemaining);
          } else {
            setAttemptsRemaining(null);
          }
        }
        setLoading(false);
        return;
      }

      setLockState(null);
      setAttemptsRemaining(null);
      markManagerOnboardingSeen(json.user.id);
      const userPhone = json.user.phone || json.user.user_metadata?.phone;
      if (userPhone) {
        await fetch("/api/messaging/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: json.user.id,
            role: "manager",
            name:
              json.user.user_metadata?.full_name ||
              json.user.username ||
              json.user.email,
            email: json.user.email,
            phone: userPhone,
          }),
        }).catch(() => {});
      }

      const currentBio = getAndroidBiometricStatus();
      setBioStatus(currentBio);
      const shouldOfferBiometric =
        currentBio.bridgeAvailable &&
        currentBio.available &&
        (!currentBio.enrolled || currentBio.accountId !== json.user.id);

      if (shouldOfferBiometric) {
        setBiometricOfferUser({
          id: json.user.id,
          label: json.user.username
            ? `@${json.user.username}`
            : json.user.email,
        });
        setBioError(null);
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Impossibile contattare il server. Riprova.");
      setLoading(false);
    }
  }

  async function handleBiometricLogin() {
    if (bioLoading || loading) return;
    setError(null);
    setBioError(null);
    setBioLoading(true);
    try {
      const res = await loginWithAndroidBiometric<{
        id: string;
        email: string;
        username?: string;
        phone?: string;
        user_metadata?: { full_name?: string; phone?: string };
      }>({
        title: "Accedi a OkClient Manager",
        subtitle: bioStatus?.accountLabel
          ? `Conferma per entrare come ${bioStatus.accountLabel}`
          : "Usa impronta digitale o volto per accedere",
      });
      setBioStatus(res.status);

      if (!res.ok || !res.user) {
        if (!res.cancelled) {
          setBioError(
            res.error ||
              "Accesso biometrico non riuscito. Accedi con email/username e password."
          );
        }
        setBioLoading(false);
        return;
      }

      markManagerOnboardingSeen(res.user.id);
      const userPhone = res.user.phone || res.user.user_metadata?.phone;
      if (userPhone) {
        await fetch("/api/messaging/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: res.user.id,
            role: "manager",
            name:
              res.user.user_metadata?.full_name ||
              res.user.username ||
              res.user.email,
            email: res.user.email,
            phone: userPhone,
          }),
        }).catch(() => {});
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setBioError(
        "Errore durante l'accesso biometrico. Usa le tue credenziali."
      );
      setBioLoading(false);
    }
  }

  async function handleActivateBiometricAfterLogin() {
    if (bioEnrollBusy) return;
    setBioError(null);
    setBioEnrollBusy(true);
    const res = await enrollAndroidBiometricSession({
      title: "Attiva sblocco biometrico",
      subtitle: biometricOfferUser?.label
        ? `Abilita accesso rapido per ${biometricOfferUser.label}`
        : "Conferma la tua identità per abilitare l'accesso rapido",
      deviceLabel: "OkClient Manager Android",
    });
    setBioStatus(res.status);
    setBioEnrollBusy(false);

    if (!res.ok) {
      if (!res.cancelled) {
        setBioError(
          res.error ||
            "Non è stato possibile attivare lo sblocco biometrico. Potrai riprovare dalle Impostazioni."
        );
      }
      return;
    }

    setBioEnrollDone(true);
    setTimeout(() => {
      router.push("/dashboard");
      router.refresh();
    }, 650);
  }

  function handleSkipBiometricOffer() {
    router.push("/dashboard");
    router.refresh();
  }

  const recoverPasswordHref = identifier.trim()
    ? `/recover?mode=password&identifier=${encodeURIComponent(identifier.trim())}`
    : "/recover?mode=password";

  return (
    <div className="min-h-dvh md:min-h-screen flex items-center justify-center px-3 py-6 md:px-4 md:py-12">
      <div className="w-full max-w-md space-y-5 md:space-y-6">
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

        <GlassCard intensity="strong" className="p-5 md:p-8 space-y-5 md:space-y-6">
          {biometricOfferUser ? (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-300/60 bg-emerald-400/20 text-emerald-100 shadow-sm">
                {bioEnrollDone ? (
                  <CheckCircle2 className="h-7 w-7" />
                ) : (
                  <Fingerprint className="h-7 w-7" />
                )}
              </div>

              <div className="space-y-1.5">
                <h1 className="text-xl font-bold text-white">
                  {bioEnrollDone
                    ? "Sblocco biometrico attivo"
                    : "Attiva lo sblocco biometrico?"}
                </h1>
                <p className="text-xs sm:text-sm text-white/82 leading-relaxed">
                  {bioEnrollDone
                    ? "Perfetto! Reindirizzamento alla tua Dashboard..."
                    : `Accesso effettuato come ${biometricOfferUser.label}. La prossima volta potrai entrare con impronta digitale o volto senza digitare la password.`}
                </p>
              </div>

              {!bioEnrollDone ? (
                <>
                  <div className="rounded-2xl border border-white/35 bg-white/10 p-3 text-left text-xs text-white/85 flex items-start gap-2.5">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-200 mt-0.5" />
                    <span>
                      Nessuna password salvata in chiaro: il token di sessione è
                      protetto in Android Keystore e legato al tuo sensore
                      biometrico.
                    </span>
                  </div>

                  {bioError ? (
                    <div
                      role="alert"
                      className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-50 text-left"
                    >
                      {bioError}
                    </div>
                  ) : null}

                  <div className="space-y-2.5">
                    <GlassButton
                      type="button"
                      variant="success"
                      size="lg"
                      className="w-full"
                      disabled={bioEnrollBusy}
                      onClick={handleActivateBiometricAfterLogin}
                    >
                      <Fingerprint className="h-5 w-5" />
                      <span>
                        {bioEnrollBusy
                          ? "Conferma sul sensore..."
                          : "Attiva impronta / volto"}
                      </span>
                    </GlassButton>

                    <GlassButton
                      type="button"
                      variant="secondary"
                      size="md"
                      className="w-full"
                      disabled={bioEnrollBusy}
                      onClick={handleSkipBiometricOffer}
                    >
                      Non ora, vai alla Dashboard
                    </GlassButton>
                  </div>
                </>
              ) : null}
            </div>
          ) : (
            <>
              <div className="space-y-1 text-center">
                <h1 className="text-2xl font-bold text-white">
                  {t("loginTitle")}
                </h1>
                <p className="text-sm text-white/80">{t("loginSubtitle")}</p>
              </div>

              {/* Android Biometric Quick Login (only when enrolled & available) */}
              {bioStatus?.bridgeAvailable &&
              bioStatus.available &&
              bioStatus.enrolled ? (
                <div className="space-y-3">
                  <GlassButton
                    type="button"
                    variant="success"
                    size="lg"
                    className="w-full"
                    disabled={bioLoading || loading}
                    onClick={handleBiometricLogin}
                  >
                    <Fingerprint className="h-5 w-5" />
                    <span>
                      {bioLoading
                        ? "Verifica biometrica..."
                        : bioStatus.accountLabel
                          ? `Accedi con impronta / volto (${bioStatus.accountLabel})`
                          : "Accedi con impronta / volto"}
                    </span>
                  </GlassButton>

                  {bioError ? (
                    <div
                      role="alert"
                      className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-50"
                    >
                      {bioError}
                    </div>
                  ) : null}

                  <div className="flex items-center gap-3 text-[11px] text-white/65">
                    <span className="h-px flex-1 bg-white/20" />
                    <span>oppure accedi con credenziali</span>
                    <span className="h-px flex-1 bg-white/20" />
                  </div>
                </div>
              ) : null}

              {/* Clear message on Android devices that don't support / haven't configured biometrics */}
              {bioStatus?.bridgeAvailable && !bioStatus.available ? (
                <div className="rounded-2xl border border-white/30 bg-white/10 px-3.5 py-2.5 text-xs text-white/80 flex items-start gap-2.5">
                  <Fingerprint className="h-4 w-4 shrink-0 text-white/65 mt-0.5" />
                  <span>{bioStatus.message}</span>
                </div>
              ) : null}

              {bioError &&
              !(
                bioStatus?.bridgeAvailable &&
                bioStatus.available &&
                bioStatus.enrolled
              ) ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-50"
                >
                  {bioError}
                </div>
              ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <GlassInput
              name="identifier"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              required
              label="Email o username"
              placeholder="nome@agenzia.it oppure tuo_username"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                setLockExpiredNotice(false);
              }}
            />

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-password"
                className="text-sm font-medium text-white/95"
              >
                {t("passwordLabel")}
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="Inserisci la tua password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
            </div>

            {/* Distinct Permanent Account Block Alert (Level 5) */}
            {isAccountBlocked && lockState ? (
              <div
                role="alert"
                className="rounded-2xl border-2 border-red-500/95 bg-red-600/25 p-4 text-xs text-red-50 shadow-[0_0_24px_-6px_rgba(239,68,68,0.65)] space-y-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="h-5 w-5 shrink-0 text-red-200 mt-0.5" />
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-sm text-white">
                        Account bloccato per sicurezza
                      </p>
                      <span className="rounded-full border border-red-300/80 bg-red-500/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-50">
                        Blocco permanente
                      </span>
                    </div>
                    <p className="leading-relaxed text-red-100">
                      {lockState.message}
                    </p>
                    <p className="text-red-100/90 leading-relaxed">
                      L&apos;accesso resta disabilitato anche inserendo la password corretta finché non completi il recupero password.
                    </p>
                  </div>
                </div>
                <Link
                  href={recoverPasswordHref}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200/80 bg-red-500/40 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500/55 transition-colors"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Sblocca account con Recupera password
                </Link>
              </div>
            ) : null}

            {/* Timed Lockout Box with Real-Time Red-Bordered Countdown */}
            {isTimedLocked && lockState ? (
              <div
                role="alert"
                className="rounded-2xl border-2 border-red-400/95 bg-red-500/20 p-4 text-xs text-red-50 shadow-[0_0_24px_-6px_rgba(248,113,113,0.55)] space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-red-200 mt-0.5" />
                  <div className="space-y-1 min-w-0">
                    <p className="font-bold text-white">
                      Accesso temporaneamente bloccato
                    </p>
                    <p className="text-red-100 leading-relaxed">
                      {lockState.message} Durata blocco:{" "}
                      <strong>
                        {formatLockDurationLabel(lockState.initialDurationSeconds)}
                      </strong>{" "}
                      (livello {lockState.lockLevel}/5).
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-red-400/95 bg-red-950/40 px-3.5 py-2.5">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-red-100">
                    <Clock className="h-4 w-4 text-red-200" />
                    Riprova tra
                  </span>
                  <span className="font-mono text-lg font-bold tracking-wider text-white tabular-nums">
                    {formatCountdown(countdownSeconds)}
                  </span>
                </div>
              </div>
            ) : null}

            {/* Lockout Expired Notice */}
            {lockExpiredNotice && !isTimedLocked && !isAccountBlocked ? (
              <div className="rounded-2xl border border-emerald-300/55 bg-emerald-400/20 px-4 py-2.5 text-xs font-medium text-emerald-100">
                Il blocco temporaneo è terminato. Puoi riprovare ad accedere.
              </div>
            ) : null}

            {/* Standard Credential Error + ALWAYS show attemptsRemaining */}
            {error && !isTimedLocked && !isAccountBlocked ? (
              <div
                role="alert"
                className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-3 text-xs font-medium text-rose-50 space-y-1.5"
              >
                <p>{error}</p>
                {attemptsRemaining !== null ? (
                  <p className="rounded-xl border border-rose-200/50 bg-rose-950/30 px-3 py-1.5 text-rose-100">
                    Tentativi rimasti prima del blocco:{" "}
                    <strong className="text-white text-sm">
                      {attemptsRemaining}
                    </strong>
                  </p>
                ) : null}
              </div>
            ) : null}

            <GlassButton
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={submitDisabled}
            >
              {loading
                ? t("loading")
                : isAccountBlocked
                  ? "Account bloccato"
                  : isTimedLocked
                    ? `Bloccato (${formatCountdown(countdownSeconds)})`
                    : t("loginButton")}
            </GlassButton>
          </form>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-white/20 pt-3.5 text-xs text-white/85">
            <Link
              href={recoverPasswordHref}
              className="font-medium text-white/95 underline-offset-4 hover:underline"
            >
              Recupera password
            </Link>
            <Link
              href="/recover?mode=username"
              className="font-medium text-white/95 underline-offset-4 hover:underline"
            >
              Recupera username/email
            </Link>
          </div>

          <p className="text-center text-sm text-white/80">
            {t("noAccount")}{" "}
            <Link
              href="/signup"
              className="font-semibold text-white underline-offset-4 hover:underline"
            >
              {t("goToSignup")}
            </Link>
          </p>

          <p className="text-center text-xs text-white/65">
            <Link
              href="/?tour=1"
              className="underline-offset-4 hover:text-white hover:underline"
            >
              Rivedi guida introduttiva
            </Link>
          </p>
            </>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
