"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { formatCountdown } from "@/lib/authFormat";

export interface PhoneVerifyRequestResponse {
  ok?: boolean;
  phone?: string;
  phoneVerified?: boolean;
  alreadyVerified?: boolean;
  expiresAt?: string;
  maxAttempts?: number;
  deliveryChannel?: "email" | "email_resend" | "outbox_pending";
  provider?: string;
  from?: string;
  smsSent?: boolean;
  emailProviderConfigured?: boolean;
  message?: string;
  error?: string;
  retryAfterSeconds?: number;
}

interface PhoneVerificationBoxProps {
  phone: string;
  phoneVerified: boolean;
  autoRequest?: boolean;
  onVerified?: (user?: Record<string, unknown>) => void;
  onContinue?: () => void;
  continueLabel?: string;
  skipLabel?: string;
  compact?: boolean;
}

export function PhoneVerificationBox({
  phone,
  phoneVerified,
  autoRequest = false,
  onVerified,
  onContinue,
  continueLabel = "Continua",
  skipLabel = "Verifica più tardi da Impostazioni",
  compact = false,
}: PhoneVerificationBoxProps) {
  const [verified, setVerified] = useState(phoneVerified);
  const [requesting, setRequesting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [code, setCode] = useState("");
  const [cooldownEndMs, setCooldownEndMs] = useState<number>(0);
  const [cooldownLeft, setCooldownLeft] = useState<number>(0);
  const [channelInfo, setChannelInfo] = useState<{
    deliveryChannel?: "email" | "email_resend" | "outbox_pending";
    from?: string;
    smsSent: boolean;
    emailProviderConfigured: boolean;
    message?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const autoRequestedRef = useRef(false);

  useEffect(() => {
    setVerified(phoneVerified);
  }, [phoneVerified]);

  useEffect(() => {
    if (!cooldownEndMs) {
      setCooldownLeft(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((cooldownEndMs - Date.now()) / 1000));
      setCooldownLeft(left);
      if (left <= 0) {
        setCooldownEndMs(0);
      }
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [cooldownEndMs]);

  const handleRequestCode = useCallback(async () => {
    if (!phone.trim() || requesting || verified) return;
    setRequesting(true);
    setError(null);
    setSuccessMsg(null);
    setAttemptsRemaining(null);

    try {
      const res = await fetch("/api/auth/phone/verify/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as PhoneVerifyRequestResponse;

      if (!res.ok) {
        if (typeof data.retryAfterSeconds === "number" && data.retryAfterSeconds > 0) {
          setCooldownEndMs(Date.now() + data.retryAfterSeconds * 1000);
        }
        setError(data.error || "Impossibile avviare la verifica del numero.");
        return;
      }

      if (data.alreadyVerified || data.phoneVerified) {
        setVerified(true);
        setSuccessMsg("Numero di telefono già verificato.");
        onVerified?.();
        return;
      }

      setChannelInfo({
        deliveryChannel: data.deliveryChannel,
        from: data.from,
        smsSent: Boolean(data.smsSent),
        emailProviderConfigured: Boolean(data.emailProviderConfigured),
        message: data.message,
      });
      setCooldownEndMs(Date.now() + 60 * 1000);
    } catch {
      setError("Errore di connessione durante la richiesta del codice.");
    } finally {
      setRequesting(false);
    }
  }, [phone, requesting, verified, onVerified]);

  useEffect(() => {
    if (autoRequest && !autoRequestedRef.current && phone.trim() && !verified) {
      autoRequestedRef.current = true;
      void handleRequestCode();
    }
  }, [autoRequest, phone, verified, handleRequestCode]);

  async function handleConfirm(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setAttemptsRemaining(null);

    const cleanCode = code.replace(/\D/g, "").slice(0, 6);
    if (cleanCode.length !== 6) {
      setError("Inserisci il codice numerico a 6 cifre.");
      return;
    }

    setConfirming(true);
    try {
      const res = await fetch("/api/auth/phone/verify/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleanCode }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        phoneVerified?: boolean;
        user?: Record<string, unknown>;
        error?: string;
        attemptsRemaining?: number;
        retryAfterSeconds?: number;
      };

      if (!res.ok) {
        setError(data.error || "Codice non valido.");
        if (typeof data.attemptsRemaining === "number") {
          setAttemptsRemaining(data.attemptsRemaining);
        }
        return;
      }

      setVerified(true);
      setCode("");
      setSuccessMsg("Numero di telefono verificato con successo.");
      onVerified?.(data.user);
    } catch {
      setError("Errore di connessione durante la conferma del codice.");
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div
      className={`rounded-2xl border border-white/40 bg-white/12 ${
        compact ? "p-3.5 space-y-3" : "p-4 md:p-5 space-y-4"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-white/90" />
            <span>Verifica numero di telefono</span>
          </p>
          <p className="text-xs text-white/80 mt-0.5 truncate">
            {phone ? phone : "Nessun numero associato"}
          </p>
        </div>

        {verified ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/60 bg-emerald-400/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Verificato
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-400/20 px-2.5 py-1 text-[11px] font-semibold text-amber-100">
            <AlertTriangle className="h-3.5 w-3.5" />
            Non verificato
          </span>
        )}
      </div>

      {verified ? (
        <div className="space-y-3">
          {successMsg ? (
            <div className="rounded-xl border border-emerald-300/55 bg-emerald-400/20 px-3.5 py-2.5 text-xs font-medium text-emerald-100">
              {successMsg}
            </div>
          ) : null}
          {onContinue ? (
            <button
              type="button"
              onClick={onContinue}
              className="w-full rounded-2xl border border-white/65 bg-white/24 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer"
            >
              {continueLabel}
            </button>
          ) : null}
        </div>
      ) : !phone.trim() ? (
        <p className="text-xs text-white/75">
          Salva prima un numero di telefono valido nelle credenziali per avviare la verifica.
        </p>
      ) : (
        <div className="space-y-3.5">
          {channelInfo ? (
            (channelInfo.deliveryChannel === "email" ||
              channelInfo.deliveryChannel === "email_resend") &&
            !channelInfo.smsSent ? (
              <div className="rounded-xl border border-sky-200/55 bg-sky-400/20 px-3.5 py-2.5 text-xs text-sky-50 space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  Codice inviato via email ({channelInfo.from || "teamokclient@gmail.com"})
                </p>
                <p className="text-sky-100/90 leading-relaxed">
                  Il codice a 6 cifre è stato inviato all&apos;email del tuo account (valido 10 minuti). Nessun invio SMS diretto è attivo al momento.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-300/65 bg-amber-400/20 px-3.5 py-2.5 text-xs text-amber-50 space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Verifica predisposta • Invio esterno non ancora attivo
                </p>
                <p className="text-amber-100/95 leading-relaxed">
                  Richiesta registrata in outbox D1: nessun provider SMS o email è ancora configurato sul server. Nessun SMS o email finta è stata inviata; potrai completare la verifica appena il canale email sarà attivo.
                </p>
              </div>
            )
          ) : (
            <p className="text-xs text-white/80 leading-relaxed">
              Richiedi un codice di conferma a 6 cifre per verificare il numero associato al tuo account.
            </p>
          )}

          <form onSubmit={handleConfirm} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="Codice 6 cifre (es. 123456)"
                className="flex-1 rounded-2xl border border-white/55 bg-white/16 px-4 py-2.5 text-sm font-mono tracking-[0.22em] text-white placeholder:font-sans placeholder:tracking-normal placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
              />
              <button
                type="submit"
                disabled={confirming || code.replace(/\D/g, "").length !== 6}
                className="rounded-2xl border border-white/65 bg-white/24 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {confirming ? "Verifica..." : "Conferma codice"}
              </button>
            </div>
          </form>

          {error ? (
            <div className="rounded-xl border border-rose-300/65 bg-rose-500/20 px-3.5 py-2 text-xs font-medium text-rose-100 space-y-1">
              <p>{error}</p>
              {attemptsRemaining !== null ? (
                <p className="text-rose-100/90">
                  Tentativi rimasti per questo codice: <strong>{attemptsRemaining}</strong>
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-0.5">
            <button
              type="button"
              disabled={requesting || cooldownLeft > 0}
              onClick={() => void handleRequestCode()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/50 bg-white/14 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/24 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              {cooldownLeft > 0 ? (
                <>
                  <Clock className="h-3.5 w-3.5" />
                  <span>Reinvia tra {formatCountdown(cooldownLeft)}</span>
                </>
              ) : (
                <>
                  <RefreshCw className={`h-3.5 w-3.5 ${requesting ? "animate-spin" : ""}`} />
                  <span>
                    {requesting
                      ? "Invio richiesta..."
                      : channelInfo
                      ? "Reinvia codice"
                      : "Richiedi codice 6 cifre"}
                  </span>
                </>
              )}
            </button>

            {onContinue ? (
              <button
                type="button"
                onClick={onContinue}
                className="text-xs font-medium text-white/85 underline-offset-4 hover:text-white hover:underline cursor-pointer text-center sm:text-right py-1"
              >
                {skipLabel}
              </button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
