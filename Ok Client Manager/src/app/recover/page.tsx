"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  UserSearch,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";

type RecoveryTab = "password" | "username";

function RecoverPageInner() {
  const tBrand = useTranslations("brand");
  const searchParams = useSearchParams();

  const initialMode: RecoveryTab =
    searchParams.get("mode") === "username" ? "username" : "password";
  const initialIdentifier = searchParams.get("identifier") ?? "";
  const initialCode = (searchParams.get("code") ?? "").trim().toUpperCase();

  const [tab, setTab] = useState<RecoveryTab>(initialMode);

  // Password recovery state
  const [pwStep, setPwStep] = useState<"request" | "confirm" | "done">(
    initialCode ? "confirm" : "request"
  );
  const [pwIdentifier, setPwIdentifier] = useState(initialIdentifier);
  const [pwCode, setPwCode] = useState(initialCode);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwRequestResult, setPwRequestResult] = useState<{
    message: string;
    deliveryChannel: string;
    from?: string;
    emailProviderConfigured: boolean;
  } | null>(null);
  const [pwDoneMessage, setPwDoneMessage] = useState<string | null>(null);

  // Username/email recovery state
  const [contact, setContact] = useState("");
  const [userLoading, setUserLoading] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);
  const [userResult, setUserResult] = useState<{
    message: string;
    deliveryChannel: string;
    from?: string;
    emailProviderConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    const mode = searchParams.get("mode");
    if (mode === "username" || mode === "password") {
      setTab(mode);
    }
    const idParam = searchParams.get("identifier");
    if (idParam) {
      setPwIdentifier((prev) => prev || idParam);
    }
    const codeParam = searchParams.get("code")?.trim().toUpperCase();
    if (codeParam) {
      setPwCode((prev) => prev || codeParam);
      setPwStep("confirm");
    }
  }, [searchParams]);

  async function handleRequestPasswordRecovery(e: FormEvent) {
    e.preventDefault();
    setPwError(null);
    if (!pwIdentifier.trim()) {
      setPwError("Inserisci email o username.");
      return;
    }

    setPwLoading(true);
    try {
      const res = await fetch("/api/auth/recover/password/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: pwIdentifier.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        deliveryChannel?: string;
        from?: string;
        emailProviderConfigured?: boolean;
        error?: string;
      };

      if (!res.ok) {
        setPwError(data.error || "Impossibile inviare la richiesta di recupero.");
        return;
      }

      setPwRequestResult({
        message:
          data.message ||
          "Se l'account esiste ed è idoneo al recupero, la richiesta è stata presa in carico.",
        deliveryChannel: data.deliveryChannel ?? "outbox_pending",
        from: data.from,
        emailProviderConfigured: Boolean(data.emailProviderConfigured),
      });
      setPwStep("confirm");
    } catch {
      setPwError("Errore di connessione. Riprova.");
    } finally {
      setPwLoading(false);
    }
  }

  async function handleConfirmPasswordRecovery(e: FormEvent) {
    e.preventDefault();
    setPwError(null);

    if (!pwIdentifier.trim() || !pwCode.trim()) {
      setPwError("Inserisci email o username e il codice di recupero.");
      return;
    }
    if (newPassword.length < 8) {
      setPwError("La nuova password deve contenere almeno 8 caratteri.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("La nuova password e la conferma non coincidono.");
      return;
    }

    setPwLoading(true);
    try {
      const res = await fetch("/api/auth/recover/password/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: pwIdentifier.trim(),
          code: pwCode.trim().toUpperCase(),
          newPassword,
          confirmPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        setPwError(data.error || "Codice di recupero non valido o scaduto.");
        return;
      }

      setPwDoneMessage(
        data.message ||
          "Password aggiornata e account sbloccato. Ora puoi accedere."
      );
      setPwStep("done");
    } catch {
      setPwError("Errore di connessione. Riprova.");
    } finally {
      setPwLoading(false);
    }
  }

  async function handleRecoverUsername(e: FormEvent) {
    e.preventDefault();
    setUserError(null);
    setUserResult(null);

    if (!contact.trim()) {
      setUserError("Inserisci la tua email o il numero di telefono.");
      return;
    }

    setUserLoading(true);
    try {
      const res = await fetch("/api/auth/recover/username", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contact: contact.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        deliveryChannel?: string;
        from?: string;
        emailProviderConfigured?: boolean;
        error?: string;
      };

      if (!res.ok) {
        setUserError(data.error || "Impossibile elaborare la richiesta.");
        return;
      }

      setUserResult({
        message:
          data.message ||
          "Se esiste un account associato ai dati inseriti, la richiesta di recupero è stata presa in carico.",
        deliveryChannel: data.deliveryChannel ?? "outbox_pending",
        from: data.from,
        emailProviderConfigured: Boolean(data.emailProviderConfigured),
      });
    } catch {
      setUserError("Errore di connessione. Riprova.");
    } finally {
      setUserLoading(false);
    }
  }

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

        <GlassCard intensity="strong" className="p-5 md:p-8 space-y-5">
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold text-white">
              Recupero accesso
            </h1>
            <p className="text-xs text-white/80">
              Reimposta la password o richiedi un promemoria del tuo username.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/35 bg-white/10 p-1">
            <button
              type="button"
              onClick={() => setTab("password")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                tab === "password"
                  ? "bg-white/26 text-white shadow-sm border border-white/55"
                  : "text-white/80 hover:text-white"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Password
            </button>
            <button
              type="button"
              onClick={() => setTab("username")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                tab === "username"
                  ? "bg-white/26 text-white shadow-sm border border-white/55"
                  : "text-white/80 hover:text-white"
              }`}
            >
              <UserSearch className="h-3.5 w-3.5" />
              Username / Email
            </button>
          </div>

          {tab === "password" ? (
            pwStep === "done" ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-300/60 bg-emerald-400/20 p-4 text-xs text-emerald-50 space-y-1.5">
                  <p className="font-semibold text-sm flex items-center gap-2 text-white">
                    <CheckCircle2 className="h-4.5 w-4.5 text-emerald-200" />
                    Password aggiornata
                  </p>
                  <p className="leading-relaxed">{pwDoneMessage}</p>
                </div>
                <Link
                  href="/login"
                  className="inline-flex w-full items-center justify-center rounded-2xl border border-white/65 bg-white/24 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/34 transition-colors"
                >
                  Vai al login
                </Link>
              </div>
            ) : pwStep === "request" ? (
              <form onSubmit={handleRequestPasswordRecovery} className="space-y-4">
                <GlassInput
                  name="pwIdentifier"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  required
                  label="Email o username"
                  placeholder="nome@agenzia.it oppure tuo_username"
                  value={pwIdentifier}
                  onChange={(e) => setPwIdentifier(e.target.value)}
                />

                {pwError ? (
                  <div className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100">
                    {pwError}
                  </div>
                ) : null}

                <GlassButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={pwLoading}
                >
                  {pwLoading ? "Invio richiesta..." : "Richiedi codice di recupero"}
                </GlassButton>

                <button
                  type="button"
                  onClick={() => {
                    setPwError(null);
                    setPwStep("confirm");
                  }}
                  className="w-full text-center text-xs font-medium text-white/85 underline-offset-4 hover:text-white hover:underline cursor-pointer"
                >
                  Hai già un codice di recupero? Inseriscilo ora
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                {pwRequestResult ? (
                  pwRequestResult.emailProviderConfigured &&
                  pwRequestResult.deliveryChannel !== "outbox_pending" ? (
                    <div className="rounded-2xl border border-sky-200/55 bg-sky-400/20 p-3.5 text-xs text-sky-50 space-y-1">
                      <p className="font-semibold flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        Email inviata da {pwRequestResult.from || "OkClient Team <teamokclient@gmail.com>"}
                      </p>
                      <p className="leading-relaxed text-sky-100/95">
                        {pwRequestResult.message} Controlla la casella associata al tuo account (anche spam/promozioni) per il codice monouso valido 15 minuti.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-amber-300/65 bg-amber-400/20 p-3.5 text-xs text-amber-50 space-y-1">
                      <p className="font-semibold flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Invio email non attivo sul server
                      </p>
                      <p className="leading-relaxed text-amber-100/95">
                        Richiesta registrata in outbox D1 (mittente configurato: {pwRequestResult.from || "teamokclient@gmail.com"}), ma il provider email server non è ancora attivo. Nessuna email è stata inviata.
                      </p>
                    </div>
                  )
                ) : null}

                <form
                  onSubmit={handleConfirmPasswordRecovery}
                  className="space-y-3.5"
                >
                  <GlassInput
                    name="confirmIdentifier"
                    type="text"
                    autoCapitalize="none"
                    required
                    label="Email o username"
                    placeholder="nome@agenzia.it oppure tuo_username"
                    value={pwIdentifier}
                    onChange={(e) => setPwIdentifier(e.target.value)}
                  />

                  <GlassInput
                    name="code"
                    type="text"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    required
                    label="Codice di recupero"
                    placeholder="Es. AB12CD34"
                    value={pwCode}
                    onChange={(e) => setPwCode(e.target.value.toUpperCase())}
                    className="font-mono tracking-widest uppercase"
                  />

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="recover-new-pw"
                      className="text-sm font-medium text-white/95"
                    >
                      Nuova password
                    </label>
                    <div className="relative">
                      <input
                        id="recover-new-pw"
                        type={showNewPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        placeholder="Almeno 8 caratteri"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full rounded-2xl border border-white/55 bg-white/16 px-4 py-2.5 pr-11 text-sm text-white placeholder:text-white/70 backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_6px_18px_-6px_rgba(15,23,42,0.16)] focus:outline-none focus:ring-2 focus:ring-white/60 focus:bg-white/24 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={
                          showNewPassword
                            ? "Nascondi password"
                            : "Mostra password"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/75 hover:text-white cursor-pointer"
                      >
                        {showNewPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <GlassInput
                    name="confirmNewPassword"
                    type={showNewPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    label="Conferma nuova password"
                    placeholder="Ripeti la nuova password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />

                  {pwError ? (
                    <div className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100">
                      {pwError}
                    </div>
                  ) : null}

                  <GlassButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    className="w-full"
                    disabled={pwLoading}
                  >
                    {pwLoading
                      ? "Aggiornamento..."
                      : "Conferma e reimposta password"}
                  </GlassButton>

                  <button
                    type="button"
                    onClick={() => {
                      setPwError(null);
                      setPwStep("request");
                    }}
                    className="w-full text-center text-xs font-medium text-white/85 underline-offset-4 hover:text-white hover:underline cursor-pointer"
                  >
                    Richiedi un nuovo codice
                  </button>
                </form>
              </div>
            )
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-white/80 leading-relaxed">
                Inserisci l&apos;email o il numero di telefono associato al tuo account. Per proteggere la privacy non confermiamo se un account esiste.
              </p>

              <form onSubmit={handleRecoverUsername} className="space-y-4">
                <GlassInput
                  name="contact"
                  type="text"
                  required
                  label="Email o numero di telefono"
                  placeholder="nome@agenzia.it oppure +39 333 123 4567"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                />

                {userError ? (
                  <div className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100">
                    {userError}
                  </div>
                ) : null}

                {userResult ? (
                  userResult.emailProviderConfigured &&
                  userResult.deliveryChannel !== "outbox_pending" ? (
                    <div className="rounded-2xl border border-sky-200/55 bg-sky-400/20 p-3.5 text-xs text-sky-50 space-y-1.5">
                      <p className="font-semibold flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        Richiesta registrata • Mittente {userResult.from || "teamokclient@gmail.com"}
                      </p>
                      <p className="leading-relaxed text-sky-100/95">
                        {userResult.message}
                      </p>
                      <p className="text-sky-100/85 leading-relaxed">
                        Se presente un&apos;email associata all&apos;account, riceverai il promemoria da <strong>teamokclient@gmail.com</strong>. Nessun canale SMS esterno è attivo.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-amber-300/65 bg-amber-400/20 p-3.5 text-xs text-amber-50 space-y-1.5">
                      <p className="font-semibold flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Richiesta registrata in outbox • Invio email non attivo
                      </p>
                      <p className="leading-relaxed text-amber-100/95">
                        {userResult.message}
                      </p>
                      <p className="text-amber-100/90 leading-relaxed">
                        Il provider email server ({userResult.from || "teamokclient@gmail.com"}) non è ancora attivo e non è attivo alcun canale SMS esterno. Nessuna email è stata inviata.
                      </p>
                    </div>
                  )
                ) : null}

                <GlassButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={userLoading}
                >
                  {userLoading ? "Invio..." : "Richiedi promemoria username"}
                </GlassButton>
              </form>
            </div>
          )}

          <div className="border-t border-white/20 pt-3.5 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-white underline-offset-4 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Torna al login
            </Link>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}

export default function RecoverPage() {
  return (
    <Suspense fallback={null}>
      <RecoverPageInner />
    </Suspense>
  );
}
