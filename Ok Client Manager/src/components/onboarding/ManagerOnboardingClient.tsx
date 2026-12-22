"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Fingerprint,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  LogIn,
  Mail,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import {
  hasSeenManagerOnboarding,
  markManagerOnboardingSeen,
} from "@/lib/onboardingState";
import {
  getAndroidBiometricStatus,
  loginWithAndroidBiometric,
  type BiometricStatus,
} from "@/lib/biometricBridge";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface ManagerOnboardingClientProps {
  /** True when reopened from Settings or when logged in with ?tour=1 */
  reviewMode?: boolean;
  /** True when the user already has a valid Manager session */
  isAuthenticated?: boolean;
  /** Force showing the tour regardless of localStorage seen state */
  forceTour?: boolean;
  /** Optional close handler when rendered inside a modal (e.g. from Settings) */
  onClose?: () => void;
}

const STEP_LABELS = [
  "Benvenuto",
  "Dashboard",
  "Chat clienti",
  "Post e calendario",
  "Notifiche e sicurezza",
  "Inizia",
] as const;

export function ManagerOnboardingClient({
  reviewMode = false,
  isAuthenticated = false,
  forceTour = false,
  onClose,
}: ManagerOnboardingClientProps = {}) {
  const router = useRouter();
  const [ready, setReady] = useState(reviewMode || forceTour);
  const [step, setStep] = useState(0);
  const [bioStatus, setBioStatus] = useState<BiometricStatus | null>(null);
  const [bioLoading, setBioLoading] = useState(false);
  const [bioError, setBioError] = useState<string | null>(null);

  const totalSteps = reviewMode ? STEP_LABELS.length - 1 : STEP_LABELS.length;
  const isFinalStep = step === totalSteps - 1;
  const isChoiceStep = !reviewMode && step === STEP_LABELS.length - 1;

  useIsomorphicLayoutEffect(() => {
    if (reviewMode) {
      setReady(true);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const urlTour =
      forceTour ||
      params.get("tour") === "1" ||
      params.get("onboarding") === "1";

    if (!urlTour && !isAuthenticated && hasSeenManagerOnboarding()) {
      router.replace("/login");
      return;
    }

    setBioStatus(getAndroidBiometricStatus());
    setReady(true);
  }, [router, reviewMode, forceTour, isAuthenticated]);

  useEffect(() => {
    if (!ready) return;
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
  }, [ready, totalSteps, reviewMode, onClose]);

  function handleNext() {
    setBioError(null);
    if (step < totalSteps - 1) {
      setStep((s) => s + 1);
    } else if (reviewMode && onClose) {
      onClose();
    } else if (isAuthenticated) {
      markManagerOnboardingSeen();
      router.push("/dashboard");
    }
  }

  function handleBack() {
    setBioError(null);
    if (step > 0) {
      setStep((s) => s - 1);
    }
  }

  function handleSkip() {
    setBioError(null);
    markManagerOnboardingSeen();
    if (reviewMode && onClose) {
      onClose();
      return;
    }
    if (isAuthenticated) {
      router.push("/dashboard");
      return;
    }
    setStep(totalSteps - 1);
  }

  function handleGoToSignup() {
    markManagerOnboardingSeen();
    router.push("/signup");
  }

  function handleGoToLogin() {
    markManagerOnboardingSeen();
    router.push("/login");
  }

  async function handleQuickBiometricLogin() {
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
          : "Conferma la tua identità per accedere alla dashboard",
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
      setBioError("Errore durante l'accesso biometrico. Usa le credenziali.");
      setBioLoading(false);
    }
  }

  if (!ready) {
    return (
      <div className="min-h-dvh md:min-h-screen flex items-center justify-center px-4 py-8">
        <GlassCard
          intensity="strong"
          className="w-full max-w-sm p-7 flex flex-col items-center gap-3 text-center"
        >
          <img
            src="/ok-icon.png"
            alt="OkClient Manager"
            className="h-14 w-14 rounded-2xl border border-white/60 object-cover shadow-md"
          />
          <p className="text-sm font-medium text-white/85">
            Caricamento OkClient Manager...
          </p>
        </GlassCard>
      </div>
    );
  }

  const canQuickBiometric = Boolean(
    !reviewMode &&
      !isAuthenticated &&
      bioStatus?.bridgeAvailable &&
      bioStatus.available &&
      bioStatus.enrolled
  );

  const visibleStepLabels = reviewMode
    ? STEP_LABELS.slice(0, STEP_LABELS.length - 1)
    : STEP_LABELS;

  const cardBody = (
    <GlassCard
      intensity="strong"
      className="p-5 sm:p-7 md:p-8 flex flex-col justify-between gap-5 min-h-[500px] sm:min-h-[540px]"
    >
      {/* Top Bar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/ok-icon.png"
              alt="OkClient Manager"
              className="h-9 w-9 rounded-xl border border-white/60 object-cover shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate">
                OkClient Manager
              </p>
              <p className="text-[11px] text-white/75 truncate">
                Passo {step + 1} di {totalSteps} &bull; {visibleStepLabels[step]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!reviewMode && !isAuthenticated && !isChoiceStep ? (
              <button
                type="button"
                onClick={handleGoToLogin}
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
                {isAuthenticated ? "Dashboard" : "Salta"}
              </button>
            ) : null}
          </div>
        </div>

        {/* Step Progress Bars */}
        <div
          className="grid gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))`,
          }}
          role="tablist"
          aria-label="Avanzamento tutorial Manager"
        >
          {visibleStepLabels.map((label, idx) => (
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

      {/* Step Content */}
      <div className="flex-1 flex flex-col justify-center">
        {step === 0 && (
          <div className="space-y-5 text-center py-1">
            <div className="relative mx-auto w-fit">
              <div className="absolute -inset-3 rounded-3xl bg-sky-300/25 blur-xl pointer-events-none" />
              <img
                src="/ok-icon.png"
                alt="OkClient Manager"
                className="relative h-20 w-20 sm:h-22 sm:w-22 rounded-3xl border border-white/70 object-cover shadow-[0_14px_34px_-10px_rgba(15,23,42,0.45)]"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/45 bg-white/14 px-3.5 py-1 text-xs font-medium text-white/95">
              <Sparkles className="h-3.5 w-3.5 text-sky-200" />
              <span>Workspace professionale per Social Media Manager</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
                Benvenuto in OkClient Manager
              </h1>
              <p className="text-sm text-white/85 leading-relaxed max-w-md mx-auto">
                Un unico ambiente elegante per gestire i tuoi clienti,
                condividere post da approvare, pianificare il calendario e
                chattare in tempo reale senza disperdere messaggi.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-left">
              {[
                { icon: LayoutDashboard, label: "Dashboard live" },
                { icon: MessageCircle, label: "Chat dedicata" },
                { icon: CheckCircle2, label: "Approvazioni 1-clic" },
              ].map((pill) => {
                const Icon = pill.icon;
                return (
                  <div
                    key={pill.label}
                    className="rounded-2xl border border-white/35 bg-white/12 p-2.5 flex flex-col items-center text-center gap-1.5"
                  >
                    <Icon className="h-4 w-4 text-sky-200" />
                    <span className="text-[11px] font-semibold text-white leading-tight">
                      {pill.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {canQuickBiometric ? (
              <div className="pt-1">
                <GlassButton
                  variant="success"
                  size="md"
                  className="w-full"
                  disabled={bioLoading}
                  onClick={handleQuickBiometricLogin}
                >
                  <Fingerprint className="h-4.5 w-4.5" />
                  <span>
                    {bioLoading
                      ? "Verifica biometrica..."
                      : bioStatus?.accountLabel
                        ? `Accesso rapido (${bioStatus.accountLabel})`
                        : "Accedi subito con biometria"}
                  </span>
                </GlassButton>
              </div>
            ) : null}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4 py-1">
            <div className="space-y-1.5 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/12 px-3 py-1 text-xs font-semibold text-white/95">
                <LayoutDashboard className="h-3.5 w-3.5 text-sky-200" />
                Dashboard operativa
              </span>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Tutto sotto controllo a colpo d&apos;occhio
              </h2>
              <p className="text-xs sm:text-sm text-white/82 leading-relaxed">
                Appena entri vedi lo stato di tutti i clienti, i post in attesa
                di conferma e le azioni prioritarie della giornata.
              </p>
            </div>

            {/* Mini Liquid Glass Dashboard Mockup */}
            <div className="rounded-2xl border border-white/45 bg-white/12 p-3.5 space-y-3 shadow-inner">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-white/35 bg-white/12 p-2.5 text-center">
                  <p className="text-lg font-bold text-white">12</p>
                  <p className="text-[10px] text-white/75">Clienti attivi</p>
                </div>
                <div className="rounded-xl border border-amber-200/50 bg-amber-400/18 p-2.5 text-center">
                  <p className="text-lg font-bold text-amber-50">4</p>
                  <p className="text-[10px] text-amber-100">In attesa</p>
                </div>
                <div className="rounded-xl border border-emerald-200/50 bg-emerald-400/18 p-2.5 text-center">
                  <p className="text-lg font-bold text-emerald-50">28</p>
                  <p className="text-[10px] text-emerald-100">Approvati</p>
                </div>
              </div>

              <div className="space-y-2">
                {[
                  {
                    name: "Studio Verde Milano",
                    badge: "Approvato",
                    cls: "border-emerald-300/55 bg-emerald-400/20 text-emerald-100",
                  },
                  {
                    name: "Bistrot Centrale",
                    badge: "In attesa",
                    cls: "border-amber-300/55 bg-amber-400/20 text-amber-100",
                  },
                ].map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/30 bg-white/10 px-3 py-2"
                  >
                    <span className="flex items-center gap-2 text-xs font-medium text-white truncate">
                      <Users className="h-3.5 w-3.5 text-sky-200 shrink-0" />
                      {row.name}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${row.cls}`}
                    >
                      {row.badge}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 py-1">
            <div className="space-y-1.5 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/12 px-3 py-1 text-xs font-semibold text-white/95">
                <MessageCircle className="h-3.5 w-3.5 text-emerald-200" />
                Chat clienti integrata
              </span>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Linea diretta sincronizzata con Ok Client Chat
              </h2>
              <p className="text-xs sm:text-sm text-white/82 leading-relaxed">
                Separata dalle chat personali: invia bozze, foto, documenti e
                note vocali con conferme di lettura e messaggi fissati.
              </p>
            </div>

            {/* Mini Liquid Glass Chat Preview */}
            <div className="rounded-2xl border border-white/45 bg-white/12 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between border-b border-white/20 pb-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/50 bg-sky-400/30 text-xs font-bold text-white">
                    SV
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Studio Verde
                    </p>
                    <p className="text-[10px] text-emerald-200">Online</p>
                  </div>
                </div>
                <span className="rounded-full border border-white/35 bg-white/12 px-2 py-0.5 text-[10px] text-white/80">
                  Sync attiva
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="max-w-[85%] rounded-2xl rounded-tl-md border border-white/35 bg-white/16 px-3 py-2 text-white">
                  Ciao! Ho visto la bozza del reel di venerdì, perfetta così.
                </div>
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-md border border-sky-200/50 bg-sky-400/25 px-3 py-2 text-white">
                  <p>Ottimo! La segno approvata nel calendario editoriale.</p>
                  <span className="mt-1 flex items-center justify-end gap-1 text-[10px] text-sky-100/90">
                    10:42 <CheckCheck className="h-3 w-3" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4 py-1">
            <div className="space-y-1.5 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/12 px-3 py-1 text-xs font-semibold text-white/95">
                <CalendarDays className="h-3.5 w-3.5 text-sky-200" />
                Post, Approvazioni &amp; Calendario
              </span>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Dalla bozza all&apos;approvazione senza attriti
              </h2>
              <p className="text-xs sm:text-sm text-white/82 leading-relaxed">
                Prepara i post con media, caption e data prevista, poi condividi
                un link dedicato per raccogliere conferme o richieste di
                modifica ordinate.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-white/35 bg-white/12 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                    <ImagePlus className="h-4 w-4 text-sky-200" />
                    Post &amp; Review
                  </span>
                  <span className="rounded-full border border-emerald-300/60 bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100">
                    Approvato
                  </span>
                </div>
                <p className="text-xs text-white/80 leading-relaxed">
                  Link pubblico sicuro per i clienti, feedback chiari e storico
                  stati (In attesa, Approvato, Modifiche).
                </p>
              </div>

              <div className="rounded-2xl border border-white/35 bg-white/12 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                    <CalendarDays className="h-4 w-4 text-amber-200" />
                    Calendario
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-white/80">
                    <Clock className="h-3 w-3" />
                    Export CSV
                  </span>
                </div>
                <p className="text-xs text-white/80 leading-relaxed">
                  Vista mensile di tutte le uscite programmate per cliente, con
                  promemoria rapidi ed esportazione dei contenuti approvati.
                </p>
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4 py-1">
            <div className="space-y-1.5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200/60 bg-emerald-400/20 text-emerald-100 shadow-sm">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Notifiche puntuali e sicurezza account
              </h2>
              <p className="text-xs sm:text-sm text-white/82 leading-relaxed">
                Resti sempre aggiornato sui clienti e proteggi il tuo lavoro con
                controlli di sicurezza moderni.
              </p>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  icon: Bell,
                  color: "text-amber-200",
                  title: "Centro notifiche unificato",
                  desc: "Avvisi per nuovi messaggi clienti, approvazioni post e notifiche di sicurezza account.",
                },
                {
                  icon: KeyRound,
                  color: "text-sky-200",
                  title: "Protezione anti-intrusione e recupero sicuro",
                  desc: "Password cifrate, blocco progressivo sui tentativi errati e codici monouso di recupero inviati da teamokclient@gmail.com.",
                },
                {
                  icon: Fingerprint,
                  color: "text-emerald-200",
                  title: "Sblocco biometrico Android Keystore",
                  desc: "Sull'app Android puoi abilitare impronta digitale o volto dopo l'accesso, senza mai salvare password in chiaro.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-2xl border border-white/35 bg-white/12 p-3"
                  >
                    <Icon className={`h-4.5 w-4.5 shrink-0 mt-0.5 ${item.color}`} />
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-white">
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

        {step === 5 && !reviewMode && (
          <div className="space-y-5 text-center py-2">
            <img
              src="/ok-icon.png"
              alt="OkClient Manager"
              className="mx-auto h-16 w-16 rounded-2xl border border-white/65 object-cover shadow-md"
            />

            <div className="space-y-1.5">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {isAuthenticated ? "Guida completata!" : "Pronto a iniziare?"}
              </h2>
              <p className="text-sm text-white/82 max-w-sm mx-auto leading-relaxed">
                {isAuthenticated
                  ? "Sei già connesso al tuo account Manager. Puoi tornare subito alla Dashboard operativa."
                  : "Configura il tuo account Manager in 4 semplici passaggi guidati oppure accedi se sei già registrato."}
              </p>
            </div>

            {isAuthenticated ? (
              <div className="space-y-2.5 pt-1">
                <GlassButton
                  variant="primary"
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    markManagerOnboardingSeen();
                    router.push("/dashboard");
                  }}
                >
                  <LayoutDashboard className="h-4.5 w-4.5" />
                  <span>Torna alla Dashboard</span>
                </GlassButton>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                {canQuickBiometric ? (
                  <GlassButton
                    variant="success"
                    size="lg"
                    className="w-full"
                    disabled={bioLoading}
                    onClick={handleQuickBiometricLogin}
                  >
                    <Fingerprint className="h-5 w-5" />
                    <span>
                      {bioLoading
                        ? "Verifica biometrica..."
                        : bioStatus?.accountLabel
                          ? `Accedi con biometria (${bioStatus.accountLabel})`
                          : "Accedi con impronta / volto"}
                    </span>
                  </GlassButton>
                ) : null}

                <GlassButton
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={bioLoading}
                  onClick={handleGoToSignup}
                >
                  <UserPlus className="h-4.5 w-4.5" />
                  <span>Crea account Manager (guidato)</span>
                </GlassButton>

                <GlassButton
                  variant="secondary"
                  size="lg"
                  className="w-full"
                  disabled={bioLoading}
                  onClick={handleGoToLogin}
                >
                  <LogIn className="h-4.5 w-4.5" />
                  <span>Accedi con account esistente</span>
                </GlassButton>

                <p className="text-[11px] text-white/75 flex items-center justify-center gap-1.5 pt-1">
                  <Mail className="h-3.5 w-3.5 text-sky-200 shrink-0" />
                  <span>
                    Email di benvenuto e recupero da{" "}
                    <strong className="text-white/95">teamokclient@gmail.com</strong>
                  </span>
                </p>
              </div>
            )}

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

      {/* Bottom Navigation */}
      <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-white/20">
        {step > 0 ? (
          <GlassButton
            variant="secondary"
            size="md"
            onClick={handleBack}
            disabled={bioLoading}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Indietro</span>
          </GlassButton>
        ) : (
          <div />
        )}

        {reviewMode ? (
          <GlassButton variant="primary" size="md" onClick={handleNext}>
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
          </GlassButton>
        ) : !isChoiceStep ? (
          <GlassButton variant="primary" size="md" onClick={handleNext}>
            <span>{step === totalSteps - 2 ? "Inizia" : "Avanti"}</span>
            <ArrowRight className="h-4 w-4" />
          </GlassButton>
        ) : (
          <span className="text-xs text-white/75">
            Accesso rapido alla dashboard
          </span>
        )}
      </div>
    </GlassCard>
  );

  if (reviewMode) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tutorial OkClient Manager"
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget && onClose) onClose();
        }}
      >
        <div className="w-full max-w-lg my-auto">{cardBody}</div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh md:min-h-screen flex items-center justify-center px-3 py-5 md:px-6 md:py-10">
      <div className="w-full max-w-lg space-y-4">{cardBody}</div>
    </div>
  );
}
