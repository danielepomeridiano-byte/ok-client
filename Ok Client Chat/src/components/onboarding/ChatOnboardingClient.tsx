"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  Fingerprint,
  Image as ImageIcon,
  LogIn,
  Mail,
  MessageCircle,
  Mic,
  Pin,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import type { ClientAccount } from "@/components/ClientShell";
import {
  publicUserToClientAccount,
  type AuthPublicUserPayload,
} from "@/lib/authFormat";
import { saveClientAccountCache } from "@/lib/avatarCache";
import {
  getAndroidBiometricStatus,
  loginWithAndroidBiometric,
  type BiometricStatus,
} from "@/lib/biometricBridge";

export interface ChatOnboardingClientProps {
  onChooseMode?: (mode: "login" | "signup") => void;
  onAuthenticated?: (account: ClientAccount) => void;
  /** True when reopened from Settings */
  reviewMode?: boolean;
  onClose?: () => void;
}

const STEP_LABELS = [
  "Benvenuto",
  "Chat diretta",
  "Notifiche e azioni",
  "Profilo e sicurezza",
  "Inizia",
] as const;

export function ChatOnboardingClient({
  onChooseMode,
  onAuthenticated,
  reviewMode = false,
  onClose,
}: ChatOnboardingClientProps) {
  const [step, setStep] = useState(0);
  const [bioStatus, setBioStatus] = useState<BiometricStatus | null>(null);
  const [bioLoading, setBioLoading] = useState(false);
  const [bioError, setBioError] = useState<string | null>(null);

  const visibleLabels = reviewMode
    ? STEP_LABELS.slice(0, STEP_LABELS.length - 1)
    : STEP_LABELS;
  const totalSteps = visibleLabels.length;
  const isFinalStep = step === totalSteps - 1;
  const isChoiceStep = !reviewMode && step === STEP_LABELS.length - 1;

  useEffect(() => {
    if (!reviewMode) {
      setBioStatus(getAndroidBiometricStatus());
    }
  }, [reviewMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        setStep((s) => (s < totalSteps - 1 ? s + 1 : s));
      } else if (e.key === "ArrowLeft") {
        setStep((s) => (s > 0 ? s - 1 : s));
      } else if (e.key === "Escape" && reviewMode && onClose) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [totalSteps, reviewMode, onClose]);

  const canQuickBiometric = Boolean(
    !reviewMode &&
      bioStatus?.bridgeAvailable &&
      bioStatus.available &&
      bioStatus.enrolled
  );

  function handleNext() {
    setBioError(null);
    if (step < totalSteps - 1) {
      setStep((s) => s + 1);
    } else if (reviewMode && onClose) {
      onClose();
    }
  }

  function handleBack() {
    setBioError(null);
    if (step > 0) setStep((s) => s - 1);
  }

  function handleSkip() {
    setBioError(null);
    if (reviewMode && onClose) {
      onClose();
      return;
    }
    setStep(totalSteps - 1);
  }

  async function handleQuickBiometricLogin() {
    if (bioLoading || !onAuthenticated) return;
    setBioError(null);
    setBioLoading(true);
    try {
      const res = await loginWithAndroidBiometric<AuthPublicUserPayload>({
        title: "Accedi a Ok Client Chat",
        subtitle: bioStatus?.accountLabel
          ? `Conferma per entrare come ${bioStatus.accountLabel}`
          : "Conferma la tua identità per aprire le chat",
      });
      setBioStatus(res.status);
      if (!res.ok || !res.user) {
        if (!res.cancelled) {
          setBioError(
            res.error || "Verifica biometrica non riuscita. Usa le credenziali."
          );
        }
        setBioLoading(false);
        return;
      }
      const clientAcc = publicUserToClientAccount(res.user);
      const saved = saveClientAccountCache(clientAcc, { avatarResolved: true });
      onAuthenticated(saved);
    } catch {
      setBioError("Errore durante l'accesso biometrico. Usa le credenziali.");
      setBioLoading(false);
    }
  }

  const cardBody = (
    <div className="w-full rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-5 sm:p-7 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_12px_32px_-10px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] flex flex-col justify-between gap-5 min-h-[480px] sm:min-h-[510px]">
      {/* Header & Progress */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/ok-icon.png"
              alt="Ok Client Chat"
              className="h-9 w-9 rounded-xl border border-white/60 object-cover shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate">
                Ok Client Chat
              </p>
              <p className="text-[11px] text-white/75 truncate">
                Passo {step + 1} di {totalSteps} &bull; {visibleLabels[step]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!reviewMode && !isChoiceStep && onChooseMode ? (
              <button
                type="button"
                onClick={() => onChooseMode("login")}
                className="rounded-full border border-white/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/95 hover:bg-white/22 transition-colors cursor-pointer"
              >
                Accedi
              </button>
            ) : null}

            {reviewMode && onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Chiudi tutorial"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/45 bg-white/12 text-white hover:bg-white/25 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            ) : !isChoiceStep ? (
              <button
                type="button"
                onClick={handleSkip}
                className="rounded-full border border-white/40 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/22 transition-colors cursor-pointer"
              >
                Salta
              </button>
            ) : null}
          </div>
        </div>

        <div
          className="grid gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))`,
          }}
          role="tablist"
          aria-label="Avanzamento tutorial Chat"
        >
          {visibleLabels.map((label, idx) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-label={`Vai al passo ${idx + 1}: ${label}`}
              aria-selected={step === idx}
              onClick={() => {
                setBioError(null);
                setStep(idx);
              }}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === step
                  ? "bg-white shadow-[0_0_10px_rgba(255,255,255,0.85)]"
                  : idx < step
                    ? "bg-white/65"
                    : "bg-white/25 hover:bg-white/40"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Step Body */}
      <div className="flex-1 flex flex-col justify-center">
        {step === 0 && (
          <div className="space-y-4 text-center py-1">
            <div className="relative mx-auto w-fit">
              <div className="absolute -inset-3 rounded-3xl bg-emerald-300/20 blur-xl pointer-events-none" />
              <img
                src="/ok-icon.png"
                alt="Ok Client Chat"
                className="relative h-20 w-20 rounded-3xl border border-white/70 object-cover shadow-md"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/45 bg-white/14 px-3.5 py-1 text-xs font-medium text-white/95">
              <Sparkles className="h-3.5 w-3.5 text-emerald-200" />
              <span>Linea diretta con la tua attività</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Benvenuto in Ok Client Chat
              </h1>
              <p className="text-sm text-white/85 leading-relaxed">
                Lo spazio dedicato per parlare con il tuo Social Media Manager,
                inviare foto e materiali e restare allineato sui contenuti in un
                posto ordinato.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              {[
                { icon: MessageCircle, label: "Chat dedicata" },
                { icon: ImageIcon, label: "Foto & vocali" },
                { icon: ShieldCheck, label: "Account sicuro" },
              ].map((pill) => {
                const Icon = pill.icon;
                return (
                  <div
                    key={pill.label}
                    className="rounded-2xl border border-white/35 bg-white/12 p-2.5 flex flex-col items-center gap-1.5"
                  >
                    <Icon className="h-4 w-4 text-emerald-200" />
                    <span className="text-[11px] font-semibold text-white leading-tight">
                      {pill.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {canQuickBiometric ? (
              <button
                type="button"
                disabled={bioLoading}
                onClick={handleQuickBiometricLogin}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-200/60 bg-emerald-400/24 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-400/36 transition-colors cursor-pointer disabled:opacity-55"
              >
                <Fingerprint className="h-4.5 w-4.5" />
                <span>
                  {bioLoading
                    ? "Verifica biometrica..."
                    : bioStatus?.accountLabel
                      ? `Accesso rapido (${bioStatus.accountLabel})`
                      : "Accedi subito con biometria"}
                </span>
              </button>
            ) : null}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4 py-1">
            <div className="space-y-1.5 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/12 px-3 py-1 text-xs font-semibold text-white/95">
                <MessageCircle className="h-3.5 w-3.5 text-emerald-200" />
                Chat con la tua attività
              </span>
              <h2 className="text-xl font-bold tracking-tight text-white">
                Conversazioni ordinate e sempre sincronizzate
              </h2>
              <p className="text-xs text-white/80 leading-relaxed">
                Condividi foto, video, documenti e note vocali con il tuo team
                senza mescolare lavoro e chat personali.
              </p>
            </div>

            {/* Mini Chat Preview */}
            <div className="rounded-2xl border border-white/45 bg-white/12 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between border-b border-white/20 pb-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/50 bg-emerald-400/30 text-xs font-bold text-white">
                    SM
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Il tuo Social Manager
                    </p>
                    <p className="text-[10px] text-emerald-200">Online</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/35 bg-white/12 px-2 py-0.5 text-[10px] text-white/85">
                  <Mic className="h-3 w-3" /> Vocali &amp; media
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="max-w-[88%] rounded-2xl rounded-tl-md border border-white/35 bg-white/16 px-3 py-2 text-white">
                  Ciao! Ho caricato le nuove foto per il post di domani, dimmi se
                  ti piacciono.
                </div>
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-md border border-emerald-200/50 bg-emerald-400/24 px-3 py-2 text-white">
                  <p>Bellissime! Approvate, procedi pure.</p>
                  <span className="mt-1 flex items-center justify-end gap-1 text-[10px] text-emerald-100/90">
                    11:15 <CheckCheck className="h-3 w-3" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 py-1">
            <div className="space-y-1.5 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/12 px-3 py-1 text-xs font-semibold text-white/95">
                <Bell className="h-3.5 w-3.5 text-amber-200" />
                Notifiche e azioni rapide
              </span>
              <h2 className="text-xl font-bold tracking-tight text-white">
                Rispondi in un gesto, non perdere nulla
              </h2>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  icon: Bell,
                  color: "text-amber-200",
                  title: "Notifiche in tempo reale",
                  desc: "Avvisi immediati per nuovi messaggi e aggiornamenti nella sezione Notifiche dedicata.",
                },
                {
                  icon: Pin,
                  color: "text-sky-200",
                  title: "Azioni sui messaggi",
                  desc: "Scorri per rispondere al volo, fissa i messaggi importanti, modifica o copia con un tocco.",
                },
                {
                  icon: ImageIcon,
                  color: "text-emerald-200",
                  title: "Inviti e allegati immediati",
                  desc: "I link di invito aprono subito la chat con la tua attività e puoi inviare foto, file o vocali.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-2xl border border-white/35 bg-white/12 p-3"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/45 bg-white/16">
                      <Icon className={`h-4 w-4 ${item.color}`} />
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-semibold text-white">
                        {item.title}
                      </p>
                      <p className="text-xs text-white/80 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4 py-1">
            <div className="space-y-2 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200/60 bg-emerald-400/20 text-emerald-100">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-bold tracking-tight text-white">
                Profilo e sicurezza sempre sotto controllo
              </h2>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-start gap-3 rounded-2xl border border-white/35 bg-white/12 p-3">
                <ShieldCheck className="h-4.5 w-4.5 shrink-0 text-sky-200 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-white">
                    Credenziali personali e recupero sicuro
                  </p>
                  <p className="text-xs text-white/80 leading-relaxed">
                    Accedi con email o username e password, aggiorna foto e
                    profilo da Impostazioni e recupera l&apos;accesso via email da
                    teamokclient@gmail.com.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-white/35 bg-white/12 p-3">
                <Fingerprint className="h-4.5 w-4.5 shrink-0 text-emerald-200 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-white">
                    Biometria Android &amp; continuità account
                  </p>
                  <p className="text-xs text-white/80 leading-relaxed">
                    Sull&apos;app Android puoi attivare impronta o volto con Android
                    Keystore. Se avevi già un account solo telefono, imposti la
                    password mantenendo tutte le chat.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 4 && !reviewMode && (
          <div className="space-y-4 text-center py-2">
            <img
              src="/ok-icon.png"
              alt="Ok Client Chat"
              className="mx-auto h-14 w-14 rounded-2xl border border-white/65 object-cover shadow-md"
            />
            <div className="space-y-1">
              <h2 className="text-2xl font-bold tracking-tight text-white">
                Inizia a chattare
              </h2>
              <p className="text-xs sm:text-sm text-white/82 leading-relaxed">
                Crea il tuo account cliente in 3 rapidi passaggi guidati oppure
                accedi se sei già registrato.
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              {canQuickBiometric ? (
                <button
                  type="button"
                  disabled={bioLoading}
                  onClick={handleQuickBiometricLogin}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-200/60 bg-emerald-400/24 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-400/36 transition-colors cursor-pointer disabled:opacity-55"
                >
                  <Fingerprint className="h-5 w-5" />
                  <span>
                    {bioLoading
                      ? "Verifica biometrica..."
                      : bioStatus?.accountLabel
                        ? `Accedi con biometria (${bioStatus.accountLabel})`
                        : "Accedi con impronta / volto"}
                  </span>
                </button>
              ) : null}

              <button
                type="button"
                disabled={bioLoading}
                onClick={() => onChooseMode?.("signup")}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/65 bg-white/24 px-4 py-3 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer disabled:opacity-55"
              >
                <UserPlus className="h-4.5 w-4.5" />
                <span>Registrati (procedura guidata)</span>
              </button>

              <button
                type="button"
                disabled={bioLoading}
                onClick={() => onChooseMode?.("login")}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/50 bg-white/12 px-4 py-3 text-sm font-semibold text-white hover:bg-white/22 transition-colors cursor-pointer disabled:opacity-55"
              >
                <LogIn className="h-4.5 w-4.5" />
                <span>Accedi con account esistente</span>
              </button>

              <p className="text-[11px] text-white/75 flex items-center justify-center gap-1.5 pt-1">
                <Mail className="h-3.5 w-3.5 text-emerald-200 shrink-0" />
                <span>
                  Email benvenuto e recupero da{" "}
                  <strong className="text-white/95">teamokclient@gmail.com</strong>
                </span>
              </p>
            </div>

            {bioError ? (
              <div
                role="alert"
                className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-50"
              >
                {bioError}
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Footer nav */}
      <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-white/20">
        {step > 0 ? (
          <button
            type="button"
            onClick={handleBack}
            disabled={bioLoading}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-white/45 bg-white/12 px-4 py-2 text-sm font-medium text-white hover:bg-white/22 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Indietro</span>
          </button>
        ) : (
          <div />
        )}

        {reviewMode ? (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-white/65 bg-white/24 px-5 py-2 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer"
          >
            {isFinalStep ? (
              <>
                <Check className="h-4 w-4" />
                <span>Chiudi guida</span>
              </>
            ) : (
              <>
                <span>Avanti</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        ) : !isChoiceStep ? (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-white/65 bg-white/24 px-5 py-2 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer"
          >
            <span>{step === totalSteps - 2 ? "Inizia" : "Avanti"}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <span className="text-xs text-white/75">Ingresso diretto</span>
        )}
      </div>
    </div>
  );

  if (reviewMode) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tutorial Ok Client Chat"
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget && onClose) onClose();
        }}
      >
        <div className="w-full max-w-md my-auto">{cardBody}</div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh md:min-h-screen flex items-center justify-center px-3 py-5 md:px-4 md:py-10">
      <div className="w-full max-w-md">{cardBody}</div>
    </div>
  );
}
