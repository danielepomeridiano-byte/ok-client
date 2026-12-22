"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Mail,
  MessageCircle,
  Phone,
  ShieldAlert,
  ShieldCheck,
  UserSearch,
} from "lucide-react";
import type { ClientAccount } from "@/components/ClientShell";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import { PhoneVerificationBox } from "@/components/auth/PhoneVerificationBox";
import {
  cacheAvatarFile,
  saveClientAccountCache,
} from "@/lib/avatarCache";
import {
  detectCredentialErrorField,
  evaluatePasswordStrength,
  formatCountdown,
  formatLockDurationLabel,
  normalizePhonePreview,
  publicUserToClientAccount,
  suggestUsernameFromName,
  validateEmailInline,
  validatePhoneInline,
  validateUsernameInline,
  type AuthPublicUserPayload,
} from "@/lib/authFormat";
import {
  enrollAndroidBiometricSession,
  getAndroidBiometricStatus,
  loginWithAndroidBiometric,
  type BiometricStatus,
} from "@/lib/biometricBridge";

const AvatarCropModal = dynamic(
  () =>
    import("@/components/chat/AvatarCropModal").then((m) => m.AvatarCropModal),
  { ssr: false }
);

type AuthMode =
  | "login"
  | "signup"
  | "verify_phone"
  | "biometric_offer"
  | "recover_password"
  | "recover_username"
  | "legacy_setup";

interface LockState {
  identifier: string;
  lockEndMs: number;
  initialDurationSeconds: number;
  lockLevel: number;
  accountBlocked: boolean;
  message: string;
}

interface ClientAuthPanelProps {
  initialPhone?: string;
  initialMode?: "login" | "signup";
  onReviewOnboarding?: () => void;
  onAuthenticated: (account: ClientAccount) => void;
}

const INPUT_CLASS =
  "w-full rounded-2xl border border-white/55 bg-white/16 px-4 py-2.5 text-sm text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60";

export function ClientAuthPanel({
  initialPhone = "",
  initialMode = "login",
  onReviewOnboarding,
  onAuthenticated,
}: ClientAuthPanelProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [lockState, setLockState] = useState<LockState | null>(null);
  const [countdownSeconds, setCountdownSeconds] = useState<number>(0);
  const [lockExpiredNotice, setLockExpiredNotice] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);

  // Android Biometric state
  const [bioStatus, setBioStatus] = useState<BiometricStatus | null>(null);
  const [bioLoading, setBioLoading] = useState(false);
  const [bioError, setBioError] = useState<string | null>(null);
  const [bioEnrollBusy, setBioEnrollBusy] = useState(false);
  const [bioEnrollDone, setBioEnrollDone] = useState(false);

  useEffect(() => {
    const syncBio = () => setBioStatus(getAndroidBiometricStatus());
    syncBio();
    window.addEventListener("focus", syncBio);
    document.addEventListener("visibilitychange", syncBio);
    return () => {
      window.removeEventListener("focus", syncBio);
      document.removeEventListener("visibilitychange", syncBio);
    };
  }, []);

  // Signup state (3-step guided wizard)
  const [signupStep, setSignupStep] = useState<0 | 1 | 2>(0);
  const [signupUsername, setSignupUsername] = useState("");
  const [signupUsernameTouched, setSignupUsernameTouched] = useState(false);
  const [signupFullName, setSignupFullName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPhone, setSignupPhone] = useState(initialPhone);
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirmPassword, setSignupConfirmPassword] = useState("");
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [signupTouched, setSignupTouched] = useState<Record<string, boolean>>({});
  const [signupAvatarUrl, setSignupAvatarUrl] = useState<string | undefined>(
    undefined
  );
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [signupError, setSignupError] = useState<string | null>(null);
  const [signupErrorField, setSignupErrorField] = useState<
    "email" | "username" | "phone" | "password" | null
  >(null);
  const [signupLoading, setSignupLoading] = useState(false);
  const [welcomeEmailInfo, setWelcomeEmailInfo] = useState<{
    sent: boolean;
    status: "sent" | "queued_no_provider" | "failed";
    from: string;
    emailProviderConfigured: boolean;
  } | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // Post-signup / post-legacy verification account
  const [pendingAccount, setPendingAccount] = useState<ClientAccount | null>(null);
  const [pendingVerifyTitle, setPendingVerifyTitle] = useState("Account creato");

  // Legacy passwordless setup state
  const [legacyPhone, setLegacyPhone] = useState(initialPhone);
  const [legacyUsername, setLegacyUsername] = useState("");
  const [legacyEmail, setLegacyEmail] = useState("");
  const [legacyFullName, setLegacyFullName] = useState("");
  const [legacyPassword, setLegacyPassword] = useState("");
  const [legacyConfirmPassword, setLegacyConfirmPassword] = useState("");
  const [showLegacyPw, setShowLegacyPw] = useState(false);
  const [legacyError, setLegacyError] = useState<string | null>(null);
  const [legacyErrorField, setLegacyErrorField] = useState<
    "email" | "username" | "phone" | "password" | null
  >(null);
  const [legacyLoading, setLegacyLoading] = useState(false);

  // Recover password state
  const [pwStep, setPwStep] = useState<"request" | "confirm" | "done">("request");
  const [pwIdentifier, setPwIdentifier] = useState("");
  const [pwCode, setPwCode] = useState("");
  const [pwNew, setPwNew] = useState("");
  const [pwConfirm, setPwConfirm] = useState("");
  const [showRecoverPw, setShowRecoverPw] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwRequestResult, setPwRequestResult] = useState<{
    message: string;
    deliveryChannel: string;
    from?: string;
    emailProviderConfigured: boolean;
  } | null>(null);
  const [pwDoneMessage, setPwDoneMessage] = useState<string | null>(null);

  // Recover username state
  const [recContact, setRecContact] = useState("");
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const [recResult, setRecResult] = useState<{
    message: string;
    deliveryChannel: string;
    from?: string;
    emailProviderConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    if (initialPhone) {
      setSignupPhone((prev) => prev || initialPhone);
      setLegacyPhone((prev) => prev || initialPhone);
    }
  }, [initialPhone]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("recover") === "password") {
      const id = params.get("identifier")?.trim() || "";
      const code = params.get("code")?.trim().toUpperCase() || "";
      if (id) setPwIdentifier(id);
      if (code) {
        setPwCode(code);
        setPwStep("confirm");
      }
      setMode("recover_password");
    }
  }, []);

  const normalizedLoginIdentifier = loginIdentifier.trim().toLowerCase();
  const lockAppliesToCurrent =
    lockState !== null && lockState.identifier === normalizedLoginIdentifier;
  const isAccountBlocked = Boolean(
    lockAppliesToCurrent && lockState?.accountBlocked
  );
  const isTimedLocked = Boolean(
    lockAppliesToCurrent &&
      lockState &&
      !lockState.accountBlocked &&
      countdownSeconds > 0
  );
  const loginDisabled = loginLoading || isAccountBlocked || isTimedLocked;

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

  async function handleAvatarUpload(file: File | undefined) {
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("files", file);
      const res = await fetch("/api/messaging/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Upload fallito");
      const data = (await res.json()) as {
        attachments?: Array<{ url?: string }>;
      };
      const url = data.attachments?.[0]?.url;
      if (url) {
        await cacheAvatarFile(null, url, file);
        setSignupAvatarUrl(url);
        setPendingAvatarFile(null);
      }
    } catch {
      setSignupError("Impossibile caricare la foto profilo.");
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    if (loginDisabled) return;

    setLoginError(null);
    setLockExpiredNotice(false);

    const trimmed = loginIdentifier.trim();
    if (!trimmed || !loginPassword) {
      setLoginError("Inserisci email o username e password.");
      return;
    }

    setLoginLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: trimmed,
          password: loginPassword,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        user?: AuthPublicUserPayload;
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
            identifier: trimmed.toLowerCase(),
            lockEndMs,
            initialDurationSeconds: lockSecs || 86400,
            lockLevel: json.lockLevel ?? 5,
            accountBlocked: true,
            message:
              json.error ||
              "Account bloccato per troppi tentativi falliti. Completa il recupero password per sbloccarlo.",
          });
          setLoginError(null);
        } else if (res.status === 429 || lockEndMs > Date.now()) {
          const effectiveSeconds = Math.max(
            1,
            lockSecs || Math.ceil((lockEndMs - Date.now()) / 1000)
          );
          setAttemptsRemaining(0);
          setLockState({
            identifier: trimmed.toLowerCase(),
            lockEndMs: lockEndMs || Date.now() + effectiveSeconds * 1000,
            initialDurationSeconds: effectiveSeconds,
            lockLevel: json.lockLevel ?? 1,
            accountBlocked: false,
            message:
              json.error ||
              "Troppi tentativi falliti. Account temporaneamente bloccato.",
          });
          setCountdownSeconds(effectiveSeconds);
          setLoginError(null);
        } else {
          setLockState(null);
          setLoginError(json.error || "Credenziali non valide.");
          if (res.status === 401 && typeof json.attemptsRemaining === "number") {
            setAttemptsRemaining(json.attemptsRemaining);
          } else {
            setAttemptsRemaining(null);
          }
        }
        setLoginLoading(false);
        return;
      }

      setLockState(null);
      setAttemptsRemaining(null);
      const clientAcc = publicUserToClientAccount(json.user);
      const saved = saveClientAccountCache(clientAcc, { avatarResolved: true });

      const currentBio = getAndroidBiometricStatus();
      setBioStatus(currentBio);
      const shouldOfferBiometric =
        currentBio.bridgeAvailable &&
        currentBio.available &&
        (!currentBio.enrolled || currentBio.accountId !== saved.id);

      if (shouldOfferBiometric) {
        setPendingAccount(saved);
        setBioError(null);
        setBioEnrollDone(false);
        setMode("biometric_offer");
        setLoginLoading(false);
        return;
      }

      onAuthenticated(saved);
    } catch {
      setLoginError("Impossibile connettersi al server.");
      setLoginLoading(false);
    }
  }

  async function handleBiometricLogin() {
    if (bioLoading || loginLoading) return;
    setLoginError(null);
    setBioError(null);
    setBioLoading(true);
    try {
      const res = await loginWithAndroidBiometric<AuthPublicUserPayload>({
        title: "Accedi a Ok Client Chat",
        subtitle: bioStatus?.accountLabel
          ? `Conferma per entrare come ${bioStatus.accountLabel}`
          : "Usa impronta digitale o volto per aprire le chat",
      });
      setBioStatus(res.status);
      if (!res.ok || !res.user) {
        if (!res.cancelled) {
          setBioError(
            res.error ||
              "Accesso biometrico non riuscito. Usa email/username e password."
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

  async function handleEnableBiometricOffer() {
    if (!pendingAccount || bioEnrollBusy) return;
    setBioError(null);
    setBioEnrollBusy(true);
    const label = pendingAccount.username
      ? `@${pendingAccount.username}`
      : pendingAccount.email || pendingAccount.name;
    const res = await enrollAndroidBiometricSession({
      title: "Attiva sblocco biometrico",
      subtitle: `Abilita accesso rapido per ${label}`,
      deviceLabel: "OkClient Chat Android",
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
    const readyAccount = pendingAccount;
    setTimeout(() => {
      onAuthenticated(readyAccount);
    }, 600);
  }

  const signupUsernameErr = validateUsernameInline(signupUsername);
  const signupEmailErr = validateEmailInline(signupEmail);
  const signupPhoneErr = validatePhoneInline(signupPhone);
  const signupNormalizedPhone = normalizePhonePreview(signupPhone);
  const signupPwStrength = evaluatePasswordStrength(signupPassword);
  const signupPwMismatch =
    signupConfirmPassword.length > 0 && signupPassword !== signupConfirmPassword;

  function markSignupTouched(field: string) {
    setSignupTouched((prev) => ({ ...prev, [field]: true }));
  }

  function clearSignupServerField(
    field: "email" | "username" | "phone" | "password"
  ) {
    if (signupErrorField === field) {
      setSignupError(null);
      setSignupErrorField(null);
    }
  }

  async function handleSignupSubmit(e: FormEvent) {
    e.preventDefault();
    setSignupError(null);
    setSignupErrorField(null);

    if (signupStep === 0) {
      markSignupTouched("username");
      if (signupUsernameErr) return;
      setSignupStep(1);
      return;
    }

    if (signupStep === 1) {
      markSignupTouched("email");
      markSignupTouched("phone");
      if (signupEmailErr || signupPhoneErr) return;
      setSignupStep(2);
      return;
    }

    markSignupTouched("password");
    markSignupTouched("confirmPassword");

    if (signupUsernameErr) {
      setSignupStep(0);
      return;
    }
    if (signupEmailErr || signupPhoneErr) {
      setSignupStep(1);
      return;
    }

    const cleanUsername = signupUsername.trim().toLowerCase();
    const cleanEmail = signupEmail.trim();
    const cleanPhone = signupPhone.trim();
    const cleanFullName = signupFullName.trim();

    if (signupPassword.length < 8) {
      setSignupError("La password deve contenere almeno 8 caratteri.");
      setSignupErrorField("password");
      return;
    }

    if (signupPassword !== signupConfirmPassword) {
      setSignupError("La password e la conferma non coincidono.");
      setSignupErrorField("password");
      return;
    }

    setSignupLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: cleanUsername,
          fullName: cleanFullName || undefined,
          email: cleanEmail,
          phone: cleanPhone,
          password: signupPassword,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        user?: AuthPublicUserPayload;
        welcomeEmail?: {
          sent: boolean;
          status: "sent" | "queued_no_provider" | "failed";
          from: string;
          emailProviderConfigured: boolean;
        };
        error?: string;
      };

      if (!res.ok || !json.user) {
        const msg = json.error || "Errore durante la registrazione.";
        const field = detectCredentialErrorField(msg);
        setSignupError(msg);
        setSignupErrorField(field);
        if (field === "username") setSignupStep(0);
        else if (field === "email" || field === "phone") setSignupStep(1);
        setSignupLoading(false);
        return;
      }

      let clientAcc = publicUserToClientAccount(json.user, {
        avatarUrl: signupAvatarUrl,
      });

      if (signupAvatarUrl && clientAcc.phone) {
        const avatarRes = await fetch("/api/messaging/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: clientAcc.id,
            role: "client",
            name: clientAcc.name,
            email: clientAcc.email,
            phone: clientAcc.phone,
            avatarUrl: signupAvatarUrl,
          }),
        }).catch(() => null);
        if (avatarRes?.ok) {
          const avatarJson = (await avatarRes.json().catch(() => ({}))) as {
            account?: { avatarUrl?: string };
          };
          if (avatarJson.account?.avatarUrl) {
            clientAcc = { ...clientAcc, avatarUrl: avatarJson.account.avatarUrl };
          }
        }
      }

      const saved = saveClientAccountCache(clientAcc, { avatarResolved: true });
      setWelcomeEmailInfo(json.welcomeEmail ?? null);
      setPendingAccount(saved);
      setPendingVerifyTitle("Account registrato");
      setMode("verify_phone");
      setSignupLoading(false);
    } catch {
      setSignupError("Impossibile connettersi al server.");
      setSignupLoading(false);
    }
  }

  async function handleLegacySubmit(e: FormEvent) {
    e.preventDefault();
    setLegacyError(null);
    setLegacyErrorField(null);

    const cleanPhone = legacyPhone.trim();
    const cleanUsername = legacyUsername.trim().toLowerCase();
    const cleanEmail = legacyEmail.trim();
    const cleanName = legacyFullName.trim();

    if (
      !cleanPhone ||
      !cleanUsername ||
      !cleanEmail ||
      !legacyPassword ||
      !legacyConfirmPassword
    ) {
      setLegacyError(
        "Compila numero di telefono, username, email, password e conferma."
      );
      return;
    }

    if (legacyPassword.length < 8) {
      setLegacyError("La password deve contenere almeno 8 caratteri.");
      setLegacyErrorField("password");
      return;
    }

    if (legacyPassword !== legacyConfirmPassword) {
      setLegacyError("La password e la conferma non coincidono.");
      setLegacyErrorField("password");
      return;
    }

    setLegacyLoading(true);
    try {
      const res = await fetch("/api/auth/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          legacyUpgrade: true,
          phone: cleanPhone,
          username: cleanUsername,
          email: cleanEmail,
          fullName: cleanName || undefined,
          newPassword: legacyPassword,
          confirmPassword: legacyConfirmPassword,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: AuthPublicUserPayload;
        error?: string;
      };

      if (!res.ok || !json.user) {
        const msg = json.error || "Impossibile configurare le credenziali.";
        setLegacyError(msg);
        setLegacyErrorField(detectCredentialErrorField(msg));
        setLegacyLoading(false);
        return;
      }

      const clientAcc = publicUserToClientAccount(json.user);
      const saved = saveClientAccountCache(clientAcc, { avatarResolved: true });
      setPendingAccount(saved);
      setPendingVerifyTitle("Credenziali impostate • Chat preservate");
      setMode("verify_phone");
      setLegacyLoading(false);
    } catch {
      setLegacyError("Impossibile connettersi al server.");
      setLegacyLoading(false);
    }
  }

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
        message?: string;
        deliveryChannel?: string;
        from?: string;
        emailProviderConfigured?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setPwError(data.error || "Impossibile inviare la richiesta.");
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
    if (pwNew.length < 8) {
      setPwError("La nuova password deve contenere almeno 8 caratteri.");
      return;
    }
    if (pwNew !== pwConfirm) {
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
          newPassword: pwNew,
          confirmPassword: pwConfirm,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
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
    setRecError(null);
    setRecResult(null);
    if (!recContact.trim()) {
      setRecError("Inserisci email o numero di telefono.");
      return;
    }
    setRecLoading(true);
    try {
      const res = await fetch("/api/auth/recover/username", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contact: recContact.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        deliveryChannel?: string;
        from?: string;
        emailProviderConfigured?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setRecError(data.error || "Impossibile inviare la richiesta.");
        return;
      }
      setRecResult({
        message:
          data.message ||
          "Se esiste un account associato ai dati inseriti, la richiesta di recupero è stata presa in carico.",
        deliveryChannel: data.deliveryChannel ?? "outbox_pending",
        from: data.from,
        emailProviderConfigured: Boolean(data.emailProviderConfigured),
      });
    } catch {
      setRecError("Errore di connessione. Riprova.");
    } finally {
      setRecLoading(false);
    }
  }

  function openRecoverPassword(prefillIdentifier?: string) {
    if (prefillIdentifier) setPwIdentifier(prefillIdentifier);
    setPwError(null);
    setPwStep("request");
    setMode("recover_password");
  }

  return (
    <div className="min-h-dvh md:min-h-screen flex items-center justify-center px-3 py-6 md:px-4 md:py-12">
      <div className="w-full max-w-md rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-5 md:p-8 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_12px_32px_-10px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <img
            src="/ok-icon.png"
            alt="Ok Client Chat"
            className="mx-auto h-12 w-12 rounded-2xl border border-white/60 object-cover shadow-sm"
          />
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Ok Client Chat
          </h1>
          <p className="text-xs text-white/80">
            {mode === "login" && "Accedi con email o username e password."}
            {mode === "signup" && "Crea il tuo account cliente per iniziare a chattare."}
            {mode === "verify_phone" && "Conferma il numero di telefono del tuo account."}
            {mode === "biometric_offer" && "Configura l'accesso rapido con impronta digitale o volto."}
            {mode === "recover_password" && "Reimposta la password o sblocca il tuo account."}
            {mode === "recover_username" && "Richiedi un promemoria del tuo username."}
            {mode === "legacy_setup" &&
              "Imposta credenziali sul tuo account precedente senza perdere le chat."}
          </p>
        </div>

        {/* Deep-link Invite Banner */}
        {initialPhone && (mode === "login" || mode === "signup") ? (
          <div className="rounded-2xl border border-emerald-200/55 bg-emerald-400/18 px-3.5 py-2.5 text-xs text-emerald-50 flex items-start gap-2.5">
            <MessageCircle className="h-4 w-4 shrink-0 text-emerald-200 mt-0.5" />
            <span>
              <strong>Invito chat rilevato:</strong> accedi o registrati per
              aprire subito la conversazione collegata.
            </span>
          </div>
        ) : null}

        {/* Mode Switcher for Login / Signup */}
        {(mode === "login" || mode === "signup") && (
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/35 bg-white/10 p-1">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                mode === "login"
                  ? "bg-white/26 text-white border border-white/55 shadow-sm"
                  : "text-white/80 hover:text-white"
              }`}
            >
              Accedi
            </button>
            <button
              type="button"
              onClick={() => setMode("signup")}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                mode === "signup"
                  ? "bg-white/26 text-white border border-white/55 shadow-sm"
                  : "text-white/80 hover:text-white"
              }`}
            >
              Registrati
            </button>
          </div>
        )}

        {/* MODE: LOGIN */}
        {mode === "login" && (
          <div className="space-y-4">
            {/* Android Biometric Quick Login */}
            {bioStatus?.bridgeAvailable &&
            bioStatus.available &&
            bioStatus.enrolled ? (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={bioLoading || loginLoading}
                  onClick={handleBiometricLogin}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-200/60 bg-emerald-400/24 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-400/36 transition-colors cursor-pointer disabled:opacity-55"
                >
                  <Fingerprint className="h-5 w-5" />
                  <span>
                    {bioLoading
                      ? "Verifica biometrica..."
                      : bioStatus.accountLabel
                        ? `Accedi con impronta / volto (${bioStatus.accountLabel})`
                        : "Accedi con impronta / volto"}
                  </span>
                </button>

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

            {/* Clear message on Android devices without biometric support/enrollment */}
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

            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-white/95">
                  Email o username
                </label>
                <input
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  required
                  value={loginIdentifier}
                  onChange={(e) => {
                    setLoginIdentifier(e.target.value);
                    setLockExpiredNotice(false);
                  }}
                  placeholder="es. nome@email.it oppure tuo_username"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-white/95">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showLoginPw ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Inserisci la tua password"
                    className={`${INPUT_CLASS} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPw((prev) => !prev)}
                    aria-label={
                      showLoginPw ? "Nascondi password" : "Mostra password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/75 hover:text-white cursor-pointer"
                  >
                    {showLoginPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Permanent Block (Level 5) */}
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
                        L&apos;accesso resta disabilitato anche con la password corretta finché non completi il recupero password.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openRecoverPassword(loginIdentifier.trim())}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200/80 bg-red-500/40 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500/55 transition-colors cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Sblocca con Recupera password
                  </button>
                </div>
              ) : null}

              {/* Timed Lockout with Red-Bordered Real-Time Countdown */}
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
                          {formatLockDurationLabel(
                            lockState.initialDurationSeconds
                          )}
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

              {lockExpiredNotice && !isTimedLocked && !isAccountBlocked ? (
                <div className="rounded-2xl border border-emerald-300/55 bg-emerald-400/20 px-4 py-2.5 text-xs font-medium text-emerald-100">
                  Il blocco temporaneo è terminato. Puoi riprovare ad accedere.
                </div>
              ) : null}

              {/* Wrong Credentials + ALWAYS show attemptsRemaining */}
              {loginError && !isTimedLocked && !isAccountBlocked ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-3 text-xs font-medium text-rose-50 space-y-1.5"
                >
                  <p>{loginError}</p>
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

              <button
                type="submit"
                disabled={loginDisabled}
                className="w-full rounded-2xl border border-white/65 bg-white/24 py-2.5 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
              >
                {loginLoading
                  ? "Accesso..."
                  : isAccountBlocked
                    ? "Account bloccato"
                    : isTimedLocked
                      ? `Bloccato (${formatCountdown(countdownSeconds)})`
                      : "Accedi alla Chat"}
              </button>
            </form>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-white/20 pt-3 text-xs text-white/85">
              <button
                type="button"
                onClick={() => openRecoverPassword(loginIdentifier.trim())}
                className="font-medium text-white/95 underline-offset-4 hover:underline cursor-pointer"
              >
                Recupera password
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecError(null);
                  setRecResult(null);
                  setMode("recover_username");
                }}
                className="font-medium text-white/95 underline-offset-4 hover:underline cursor-pointer"
              >
                Recupera username/email
              </button>
            </div>

            <div className="rounded-2xl border border-white/35 bg-white/10 p-3 text-xs text-white/85 space-y-1.5">
              <p className="font-semibold text-white flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                Avevi già un account solo telefono (senza password)?
              </p>
              <p className="text-[11px] text-white/75 leading-relaxed">
                Imposta username, email e password per il tuo account esistente mantenendo tutte le tue conversazioni.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLegacyError(null);
                  setLegacyErrorField(null);
                  setMode("legacy_setup");
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-white underline underline-offset-4 hover:text-white/90 cursor-pointer pt-0.5"
              >
                Imposta password account precedente →
              </button>
            </div>

            {onReviewOnboarding ? (
              <p className="text-center text-xs text-white/65">
                <button
                  type="button"
                  onClick={onReviewOnboarding}
                  className="underline-offset-4 hover:text-white hover:underline cursor-pointer"
                >
                  Rivedi guida introduttiva
                </button>
              </p>
            ) : null}
          </div>
        )}

        {/* MODE: BIOMETRIC OFFER AFTER CREDENTIAL LOGIN */}
        {mode === "biometric_offer" && pendingAccount && (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-300/60 bg-emerald-400/20 text-emerald-100">
              {bioEnrollDone ? (
                <CheckCircle2 className="h-6 w-6" />
              ) : (
                <Fingerprint className="h-6 w-6" />
              )}
            </div>

            <div className="space-y-1">
              <h2 className="text-lg font-bold text-white">
                {bioEnrollDone
                  ? "Sblocco biometrico attivo"
                  : "Attiva lo sblocco biometrico?"}
              </h2>
              <p className="text-xs text-white/82 leading-relaxed">
                {bioEnrollDone
                  ? "Perfetto! Apertura della Chat..."
                  : "Accedi la prossima volta con impronta digitale o volto senza digitare la password."}
              </p>
            </div>

            {!bioEnrollDone ? (
              <>
                <div className="rounded-2xl border border-white/35 bg-white/10 p-3 text-left text-xs text-white/85 flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-200 mt-0.5" />
                  <span>
                    Nessuna password salvata in chiaro: la sessione è protetta
                    in Android Keystore e legata al tuo sensore biometrico.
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

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={bioEnrollBusy}
                    onClick={handleEnableBiometricOffer}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-200/60 bg-emerald-400/24 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-400/36 transition-colors cursor-pointer disabled:opacity-55"
                  >
                    <Fingerprint className="h-5 w-5" />
                    <span>
                      {bioEnrollBusy
                        ? "Conferma sul sensore..."
                        : "Attiva impronta / volto"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={bioEnrollBusy}
                    onClick={() => onAuthenticated(pendingAccount)}
                    className="w-full rounded-2xl border border-white/45 bg-white/12 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/22 transition-colors cursor-pointer disabled:opacity-55"
                  >
                    Non ora, entra in Chat
                  </button>
                </div>
              </>
            ) : null}
          </div>
        )}

        {/* MODE: SIGNUP (3-Step Guided Wizard) */}
        {mode === "signup" && (
          <form onSubmit={handleSignupSubmit} className="space-y-4" noValidate>
            {/* Wizard Step Progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-white/80">
                <span className="font-semibold text-white">
                  {signupStep === 0 && "Passo 1 di 3 • Profilo e username"}
                  {signupStep === 1 && "Passo 2 di 3 • Email e telefono"}
                  {signupStep === 2 && "Passo 3 di 3 • Password e sicurezza"}
                </span>
                <span>{Math.round(((signupStep + 1) / 3) * 100)}%</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[0, 1, 2].map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={idx >= signupStep}
                    onClick={() => {
                      if (idx < signupStep) setSignupStep(idx as 0 | 1 | 2);
                    }}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === signupStep
                        ? "bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]"
                        : idx < signupStep
                          ? "bg-emerald-300/85 cursor-pointer"
                          : "bg-white/25 cursor-default"
                    }`}
                  />
                ))}
              </div>
            </div>

            {signupStep === 0 && (
              <div className="space-y-3.5">
                <div className="flex items-center gap-3.5 rounded-2xl border border-white/40 bg-white/10 p-3">
                  {signupAvatarUrl ? (
                    <ProfileAvatar
                      name={signupFullName || signupUsername || "Tu"}
                      avatarUrl={signupAvatarUrl}
                      size="lg"
                      fallback="O"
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
                        name={signupFullName || signupUsername || "Tu"}
                        avatarUrl={signupAvatarUrl}
                        size="lg"
                        fallback="O"
                      />
                    </button>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-medium text-white/90">
                      Foto profilo (opzionale)
                    </p>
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
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingAvatar}
                        onClick={() => avatarInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/55 bg-white/16 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/28 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Camera className="h-3 w-3" />
                        <span>
                          {uploadingAvatar
                            ? "Caricamento..."
                            : signupAvatarUrl
                              ? "Cambia foto"
                              : "Carica foto"}
                        </span>
                      </button>
                      {signupAvatarUrl && (
                        <button
                          type="button"
                          onClick={() => setSignupAvatarUrl(undefined)}
                          className="text-[11px] text-rose-200 hover:text-white cursor-pointer"
                        >
                          Rimuovi
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/95">
                    Nome visualizzato (opzionale)
                  </label>
                  <input
                    type="text"
                    autoComplete="name"
                    value={signupFullName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSignupFullName(val);
                      if (!signupUsernameTouched) {
                        setSignupUsername(suggestUsernameFromName(val));
                      }
                    }}
                    placeholder="Es. Mario Rossi"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/95">
                    Username *
                  </label>
                  <input
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    required
                    value={signupUsername}
                    onBlur={() => markSignupTouched("username")}
                    onChange={(e) => {
                      setSignupUsernameTouched(true);
                      setSignupUsername(e.target.value.toLowerCase());
                      clearSignupServerField("username");
                    }}
                    placeholder="es. mario_rossi"
                    className={`${INPUT_CLASS} ${
                      signupErrorField === "username" ||
                      (signupTouched.username && signupUsernameErr)
                        ? "border-rose-300 ring-1 ring-rose-300/70"
                        : ""
                    }`}
                  />
                  {signupErrorField === "username" ? (
                    <p className="text-xs text-rose-200">{signupError}</p>
                  ) : signupTouched.username && signupUsernameErr ? (
                    <p className="text-xs text-rose-200">{signupUsernameErr}</p>
                  ) : signupUsername.trim() && !signupUsernameErr ? (
                    <p className="text-[11px] text-emerald-200 inline-flex items-center gap-1">
                      <Check className="h-3 w-3" /> Valido: @
                      {signupUsername.trim().toLowerCase()}
                    </p>
                  ) : (
                    <p className="text-[11px] text-white/70">
                      3-30 caratteri minuscoli (lettere, numeri, &apos;.&apos;, &apos;_&apos; o &apos;-&apos;).
                    </p>
                  )}
                </div>
              </div>
            )}

            {signupStep === 1 && (
              <div className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/95">
                    Email *
                  </label>
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={signupEmail}
                    onBlur={() => markSignupTouched("email")}
                    onChange={(e) => {
                      setSignupEmail(e.target.value);
                      clearSignupServerField("email");
                    }}
                    placeholder="nome@email.it"
                    className={`${INPUT_CLASS} ${
                      signupErrorField === "email" ||
                      (signupTouched.email && signupEmailErr)
                        ? "border-rose-300 ring-1 ring-rose-300/70"
                        : ""
                    }`}
                  />
                  {signupErrorField === "email" ? (
                    <p className="text-xs text-rose-200">{signupError}</p>
                  ) : signupTouched.email && signupEmailErr ? (
                    <p className="text-xs text-rose-200">{signupEmailErr}</p>
                  ) : (
                    <p className="text-[11px] text-white/70">
                      Riceverai email di benvenuto e codici di recupero da teamokclient@gmail.com.
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/95">
                    Numero di telefono *
                  </label>
                  <input
                    type="tel"
                    autoComplete="tel"
                    required
                    value={signupPhone}
                    onBlur={() => markSignupTouched("phone")}
                    onChange={(e) => {
                      setSignupPhone(e.target.value);
                      clearSignupServerField("phone");
                    }}
                    placeholder="+39 333 123 4567"
                    className={`${INPUT_CLASS} ${
                      signupErrorField === "phone" ||
                      (signupTouched.phone && signupPhoneErr)
                        ? "border-rose-300 ring-1 ring-rose-300/70"
                        : ""
                    }`}
                  />
                  {signupErrorField === "phone" ? (
                    <p className="text-xs text-rose-200">{signupError}</p>
                  ) : signupTouched.phone && signupPhoneErr ? (
                    <p className="text-xs text-rose-200">{signupPhoneErr}</p>
                  ) : signupPhone.trim() && !signupPhoneErr ? (
                    <p className="text-[11px] text-emerald-200 inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" /> Formato salvato:{" "}
                      {signupNormalizedPhone}
                    </p>
                  ) : (
                    <p className="text-[11px] text-white/70">
                      Collega la tua chat con il Social Media Manager.
                    </p>
                  )}
                </div>
              </div>
            )}

            {signupStep === 2 && (
              <div className="space-y-3.5">
                <div className="rounded-2xl border border-white/35 bg-white/10 p-3 text-xs text-white/85 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white truncate">
                      @{signupUsername.trim().toLowerCase()}
                      {signupFullName.trim() ? ` (${signupFullName.trim()})` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSignupStep(0)}
                      className="text-[11px] font-semibold text-emerald-200 hover:underline cursor-pointer shrink-0"
                    >
                      Modifica
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-white/75">
                    <span className="truncate">
                      {signupEmail.trim()} &bull;{" "}
                      {signupNormalizedPhone || signupPhone.trim()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSignupStep(1)}
                      className="text-[11px] font-semibold text-emerald-200 hover:underline cursor-pointer shrink-0"
                    >
                      Modifica
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/95">
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showSignupPw ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={signupPassword}
                      onBlur={() => markSignupTouched("password")}
                      onChange={(e) => {
                        setSignupPassword(e.target.value);
                        clearSignupServerField("password");
                      }}
                      placeholder="Almeno 8 caratteri"
                      className={`${INPUT_CLASS} pr-11 ${
                        signupErrorField === "password"
                          ? "border-rose-300 ring-1 ring-rose-300/70"
                          : ""
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPw((prev) => !prev)}
                      aria-label={
                        showSignupPw ? "Nascondi password" : "Mostra password"
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/75 hover:text-white cursor-pointer"
                    >
                      {showSignupPw ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {signupPassword.length > 0 ? (
                    <div className="space-y-1 pt-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-white/75">Sicurezza password</span>
                        <span className="font-semibold text-white">
                          {signupPwStrength.label}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[1, 2, 3, 4].map((lvl) => (
                          <span
                            key={lvl}
                            className={`h-1 rounded-full ${
                              signupPwStrength.score >= lvl
                                ? signupPwStrength.score >= 4
                                  ? "bg-emerald-300"
                                  : signupPwStrength.score === 3
                                    ? "bg-sky-300"
                                    : signupPwStrength.score === 2
                                      ? "bg-amber-300"
                                      : "bg-rose-300"
                                : "bg-white/20"
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-white/80">
                        <span
                          className={
                            signupPwStrength.hasMinLength
                              ? "text-emerald-200"
                              : "text-white/65"
                          }
                        >
                          {signupPwStrength.hasMinLength ? "✓" : "•"} Min 8 caratteri
                        </span>
                        <span
                          className={
                            signupPwStrength.hasLetterAndNumber
                              ? "text-emerald-200"
                              : "text-white/65"
                          }
                        >
                          {signupPwStrength.hasLetterAndNumber ? "✓" : "•"} Lettere e numeri
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-white/95">
                    Conferma password *
                  </label>
                  <input
                    type={showSignupPw ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={signupConfirmPassword}
                    onBlur={() => markSignupTouched("confirmPassword")}
                    onChange={(e) => {
                      setSignupConfirmPassword(e.target.value);
                      clearSignupServerField("password");
                    }}
                    placeholder="Ripeti la password"
                    className={`${INPUT_CLASS} ${
                      signupErrorField === "password" || signupPwMismatch
                        ? "border-rose-300 ring-1 ring-rose-300/70"
                        : ""
                    }`}
                  />
                  {signupPwMismatch ? (
                    <p className="text-xs text-rose-200">
                      Le due password non coincidono.
                    </p>
                  ) : null}
                </div>
              </div>
            )}

            {signupError && !signupErrorField ? (
              <div
                role="alert"
                className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100"
              >
                {signupError}
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2.5 pt-1 border-t border-white/20">
              {signupStep > 0 ? (
                <button
                  type="button"
                  disabled={signupLoading}
                  onClick={() => {
                    setSignupError(null);
                    setSignupStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : 0));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-white/45 bg-white/12 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/22 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Indietro</span>
                </button>
              ) : onReviewOnboarding ? (
                <button
                  type="button"
                  onClick={onReviewOnboarding}
                  className="text-xs font-medium text-white/80 hover:text-white underline-offset-4 hover:underline cursor-pointer"
                >
                  Rivedi guida
                </button>
              ) : (
                <div />
              )}

              {signupStep < 2 ? (
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-white/65 bg-white/24 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer"
                >
                  <span>Avanti</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={signupLoading}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-white/65 bg-white/24 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer disabled:opacity-55"
                >
                  <span>{signupLoading ? "Registrazione..." : "Crea account"}</span>
                </button>
              )}
            </div>
          </form>
        )}

        {/* MODE: POST-SIGNUP / POST-LEGACY PHONE VERIFICATION */}
        {mode === "verify_phone" && pendingAccount && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-300/55 bg-emerald-400/20 p-3.5 text-xs text-emerald-50 flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-200 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
                <p className="font-bold text-white">{pendingVerifyTitle}</p>
                <p className="text-emerald-100/95 truncate">
                  {pendingAccount.username ? `@${pendingAccount.username}` : pendingAccount.name}
                  {pendingAccount.email ? ` • ${pendingAccount.email}` : ""}
                </p>
              </div>
            </div>

            {welcomeEmailInfo ? (
              welcomeEmailInfo.sent ? (
                <div className="rounded-2xl border border-sky-200/55 bg-sky-400/20 px-3.5 py-2.5 text-xs text-sky-50 flex items-start gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-sky-200 mt-0.5" />
                  <p className="leading-relaxed">
                    Email di benvenuto inviata a{" "}
                    <strong>{pendingAccount.email}</strong> da{" "}
                    <strong>{welcomeEmailInfo.from}</strong> (senza password).
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-amber-300/60 bg-amber-400/18 px-3.5 py-2.5 text-xs text-amber-50 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-200 mt-0.5" />
                  <p className="leading-relaxed">
                    Account attivo! Email di benvenuto registrata in outbox D1 (
                    {welcomeEmailInfo.from}):{" "}
                    {welcomeEmailInfo.emailProviderConfigured
                      ? "invio in attesa di retry."
                      : "provider email server non ancora attivo, nessuna email finta inviata."}
                  </p>
                </div>
              )
            ) : null}

            <PhoneVerificationBox
              phone={pendingAccount.phone}
              phoneVerified={Boolean(pendingAccount.phoneVerified)}
              autoRequest
              onVerified={(updatedUser) => {
                const nextAcc = updatedUser
                  ? publicUserToClientAccount(updatedUser, pendingAccount)
                  : { ...pendingAccount, phoneVerified: true };
                const saved = saveClientAccountCache(nextAcc, {
                  avatarResolved: true,
                });
                setPendingAccount(saved);
              }}
              onContinue={() => {
                onAuthenticated(pendingAccount);
              }}
              continueLabel="Entra nella Chat"
              skipLabel="Entra nella Chat e verifica più tardi da Impostazioni"
            />
          </div>
        )}

        {/* MODE: LEGACY PASSWORDLESS ACCOUNT UPGRADE */}
        {mode === "legacy_setup" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-sky-200/50 bg-sky-400/18 p-3.5 text-xs text-sky-50 leading-relaxed">
              Inserisci il numero di telefono usato in precedenza su Ok Client Chat e scegli username, email e password. Tutte le tue chat esistenti rimarranno intatte.
            </div>

            <form onSubmit={handleLegacySubmit} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-sm font-medium text-white/95">
                  Numero di telefono dell&apos;account precedente
                </label>
                <input
                  type="tel"
                  autoComplete="tel"
                  required
                  value={legacyPhone}
                  onChange={(e) => setLegacyPhone(e.target.value)}
                  placeholder="+39 333 123 4567"
                  className={`${INPUT_CLASS} ${
                    legacyErrorField === "phone" ? "border-rose-300 ring-1 ring-rose-300/70" : ""
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-white/95">
                  Username
                </label>
                <input
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  required
                  value={legacyUsername}
                  onChange={(e) => setLegacyUsername(e.target.value)}
                  placeholder="es. muse_studio"
                  className={`${INPUT_CLASS} ${
                    legacyErrorField === "username" ? "border-rose-300 ring-1 ring-rose-300/70" : ""
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-white/95">
                  Email
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={legacyEmail}
                  onChange={(e) => setLegacyEmail(e.target.value)}
                  placeholder="nome@email.it"
                  className={`${INPUT_CLASS} ${
                    legacyErrorField === "email" ? "border-rose-300 ring-1 ring-rose-300/70" : ""
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-white/95">
                  Nome visualizzato (opzionale)
                </label>
                <input
                  type="text"
                  value={legacyFullName}
                  onChange={(e) => setLegacyFullName(e.target.value)}
                  placeholder="Lascia vuoto per mantenere il nome attuale"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-white/95">
                  Nuova password
                </label>
                <div className="relative">
                  <input
                    type={showLegacyPw ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={legacyPassword}
                    onChange={(e) => setLegacyPassword(e.target.value)}
                    placeholder="Almeno 8 caratteri"
                    className={`${INPUT_CLASS} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLegacyPw((prev) => !prev)}
                    aria-label={
                      showLegacyPw ? "Nascondi password" : "Mostra password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/75 hover:text-white cursor-pointer"
                  >
                    {showLegacyPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-white/95">
                  Conferma password
                </label>
                <input
                  type={showLegacyPw ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={legacyConfirmPassword}
                  onChange={(e) => setLegacyConfirmPassword(e.target.value)}
                  placeholder="Ripeti la password"
                  className={INPUT_CLASS}
                />
              </div>

              {legacyError ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100"
                >
                  {legacyError}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={legacyLoading}
                className="w-full rounded-2xl border border-white/65 bg-white/24 py-2.5 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer disabled:opacity-55"
              >
                {legacyLoading
                  ? "Configurazione..."
                  : "Imposta password e accedi"}
              </button>
            </form>

            <div className="flex flex-col gap-2 border-t border-white/20 pt-3 text-center text-xs">
              <button
                type="button"
                onClick={() => openRecoverPassword()}
                className="text-white/85 hover:text-white underline-offset-4 hover:underline cursor-pointer"
              >
                Hai già impostato una password? Usa Recupera password
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="inline-flex items-center justify-center gap-1.5 font-semibold text-white/95 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Torna ad Accedi
              </button>
            </div>
          </div>
        )}

        {/* MODE: RECOVER PASSWORD */}
        {mode === "recover_password" && (
          <div className="space-y-4">
            {pwStep === "done" ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-300/60 bg-emerald-400/20 p-4 text-xs text-emerald-50 space-y-1.5">
                  <p className="font-semibold text-sm flex items-center gap-2 text-white">
                    <CheckCircle2 className="h-4.5 w-4.5 text-emerald-200" />
                    Password aggiornata
                  </p>
                  <p className="leading-relaxed">{pwDoneMessage}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (pwIdentifier.trim()) {
                      setLoginIdentifier(pwIdentifier.trim());
                    }
                    setLockState(null);
                    setLoginError(null);
                    setMode("login");
                  }}
                  className="w-full rounded-2xl border border-white/65 bg-white/24 py-2.5 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer"
                >
                  Vai ad Accedi
                </button>
              </div>
            ) : pwStep === "request" ? (
              <form onSubmit={handleRequestPasswordRecovery} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-white/95">
                    Email o username
                  </label>
                  <input
                    type="text"
                    autoCapitalize="none"
                    required
                    value={pwIdentifier}
                    onChange={(e) => setPwIdentifier(e.target.value)}
                    placeholder="nome@email.it oppure tuo_username"
                    className={INPUT_CLASS}
                  />
                </div>

                {pwError ? (
                  <div className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100">
                    {pwError}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={pwLoading}
                  className="w-full rounded-2xl border border-white/65 bg-white/24 py-2.5 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer disabled:opacity-55"
                >
                  {pwLoading ? "Invio richiesta..." : "Richiedi codice di recupero"}
                </button>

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
                        {pwRequestResult.message} Controlla l&apos;email associata all&apos;account per il codice monouso valido 15 minuti.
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
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-white/95">
                      Email o username
                    </label>
                    <input
                      type="text"
                      autoCapitalize="none"
                      required
                      value={pwIdentifier}
                      onChange={(e) => setPwIdentifier(e.target.value)}
                      placeholder="nome@email.it oppure tuo_username"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-sm font-medium text-white/95">
                      Codice di recupero
                    </label>
                    <input
                      type="text"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      required
                      value={pwCode}
                      onChange={(e) => setPwCode(e.target.value.toUpperCase())}
                      placeholder="Es. AB12CD34"
                      className={`${INPUT_CLASS} font-mono tracking-widest uppercase`}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-sm font-medium text-white/95">
                      Nuova password
                    </label>
                    <div className="relative">
                      <input
                        type={showRecoverPw ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={pwNew}
                        onChange={(e) => setPwNew(e.target.value)}
                        placeholder="Almeno 8 caratteri"
                        className={`${INPUT_CLASS} pr-11`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowRecoverPw((prev) => !prev)}
                        aria-label={
                          showRecoverPw
                            ? "Nascondi password"
                            : "Mostra password"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/75 hover:text-white cursor-pointer"
                      >
                        {showRecoverPw ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-sm font-medium text-white/95">
                      Conferma nuova password
                    </label>
                    <input
                      type={showRecoverPw ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={pwConfirm}
                      onChange={(e) => setPwConfirm(e.target.value)}
                      placeholder="Ripeti la nuova password"
                      className={INPUT_CLASS}
                    />
                  </div>

                  {pwError ? (
                    <div className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100">
                      {pwError}
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    disabled={pwLoading}
                    className="w-full rounded-2xl border border-white/65 bg-white/24 py-2.5 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer disabled:opacity-55"
                  >
                    {pwLoading
                      ? "Aggiornamento..."
                      : "Conferma e reimposta password"}
                  </button>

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
            )}

            <div className="border-t border-white/20 pt-3 text-center">
              <button
                type="button"
                onClick={() => setMode("login")}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Torna ad Accedi
              </button>
            </div>
          </div>
        )}

        {/* MODE: RECOVER USERNAME / EMAIL */}
        {mode === "recover_username" && (
          <div className="space-y-4">
            <p className="text-xs text-white/80 leading-relaxed flex items-start gap-2">
              <UserSearch className="h-4 w-4 shrink-0 mt-0.5 text-white/85" />
              <span>
                Inserisci l&apos;email o il numero di telefono associato al tuo account. Per proteggere la privacy l&apos;esito non rivela se l&apos;account esiste.
              </span>
            </p>

            <form onSubmit={handleRecoverUsername} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-white/95">
                  Email o numero di telefono
                </label>
                <input
                  type="text"
                  required
                  value={recContact}
                  onChange={(e) => setRecContact(e.target.value)}
                  placeholder="nome@email.it oppure +39 333 123 4567"
                  className={INPUT_CLASS}
                />
              </div>

              {recError ? (
                <div className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100">
                  {recError}
                </div>
              ) : null}

              {recResult ? (
                recResult.emailProviderConfigured &&
                recResult.deliveryChannel !== "outbox_pending" ? (
                  <div className="rounded-2xl border border-sky-200/55 bg-sky-400/20 p-3.5 text-xs text-sky-50 space-y-1.5">
                    <p className="font-semibold flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      Richiesta registrata • Mittente {recResult.from || "teamokclient@gmail.com"}
                    </p>
                    <p className="leading-relaxed text-sky-100/95">
                      {recResult.message}
                    </p>
                    <p className="text-sky-100/85 leading-relaxed">
                      Se presente un&apos;email associata all&apos;account, riceverai il promemoria da <strong>teamokclient@gmail.com</strong>. Nessun invio SMS esterno è attivo.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-amber-300/65 bg-amber-400/20 p-3.5 text-xs text-amber-50 space-y-1.5">
                    <p className="font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Richiesta registrata in outbox • Invio email non attivo
                    </p>
                    <p className="leading-relaxed text-amber-100/95">
                      {recResult.message}
                    </p>
                    <p className="text-amber-100/90 leading-relaxed">
                      Il provider email server ({recResult.from || "teamokclient@gmail.com"}) non è ancora attivo e non è attivo alcun invio SMS esterno. Nessuna email è stata inviata.
                    </p>
                  </div>
                )
              ) : null}

              <button
                type="submit"
                disabled={recLoading}
                className="w-full rounded-2xl border border-white/65 bg-white/24 py-2.5 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer disabled:opacity-55"
              >
                {recLoading ? "Invio..." : "Richiedi promemoria username"}
              </button>
            </form>

            <div className="border-t border-white/20 pt-3 text-center">
              <button
                type="button"
                onClick={() => setMode("login")}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Torna ad Accedi
              </button>
            </div>
          </div>
        )}
      </div>

      {pendingAvatarFile ? (
        <AvatarCropModal
          file={pendingAvatarFile}
          saving={uploadingAvatar}
          onCancel={() => setPendingAvatarFile(null)}
          onConfirm={handleAvatarUpload}
        />
      ) : null}
    </div>
  );
}
