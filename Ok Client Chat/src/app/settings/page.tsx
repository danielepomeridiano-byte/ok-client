"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  LogOut,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  ClientShell,
  type ClientAccount,
} from "@/components/ClientShell";
import {
  CLIENT_ACCOUNT_UPDATED_EVENT,
  cacheAvatarFile,
  clearClientAvatarCache,
  getClientAccountScope,
  getInitialClientAccount,
  hydrateClientAccountFromStorage,
  isClientHydrated,
  markClientHydrated,
  markLocalAvatarMutation,
  saveClientAccountCache,
} from "@/lib/avatarCache";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import { PhoneVerificationBox } from "@/components/auth/PhoneVerificationBox";
import { clearMessagingStore } from "@/lib/messagingStore";

const AvatarCropModal = dynamic(
  () =>
    import("@/components/chat/AvatarCropModal").then((m) => m.AvatarCropModal),
  { ssr: false }
);

const ChatOnboardingClient = dynamic(
  () =>
    import("@/components/onboarding/ChatOnboardingClient").then(
      (m) => m.ChatOnboardingClient
    ),
  { ssr: false }
);
import {
  detectCredentialErrorField,
  publicUserToClientAccount,
  type AuthPublicUserPayload,
} from "@/lib/authFormat";
import {
  disableAndroidBiometricSession,
  enrollAndroidBiometricSession,
  getAndroidBiometricStatus,
  type BiometricStatus,
} from "@/lib/biometricBridge";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const INPUT_CLASS =
  "w-full rounded-2xl border border-white/55 bg-white/16 px-4 py-2.5 text-sm text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60";

export default function ClientSettingsPage() {
  const router = useRouter();
  const [account, setAccount] = useState<ClientAccount | null>(() =>
    getInitialClientAccount()
  );
  const [ready, setReady] = useState<boolean>(() => isClientHydrated());
  const [hasAuthSession, setHasAuthSession] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);

  // Profile / Credentials form state
  const [username, setUsername] = useState<string>(
    () => getInitialClientAccount()?.username ?? ""
  );
  const [email, setEmail] = useState<string>(
    () => getInitialClientAccount()?.email ?? ""
  );
  const [name, setName] = useState<string>(
    () => getInitialClientAccount()?.name ?? ""
  );
  const [phone, setPhone] = useState<string>(
    () => getInitialClientAccount()?.phone ?? ""
  );
  const [savedPhone, setSavedPhone] = useState<string>(
    () => getInitialClientAccount()?.phone ?? ""
  );
  const [phoneVerified, setPhoneVerified] = useState<boolean>(
    () => Boolean(getInitialClientAccount()?.phoneVerified)
  );
  const [hasPassword, setHasPassword] = useState<boolean>(
    () => Boolean(getInitialClientAccount()?.hasPassword)
  );

  const [saving, setSaving] = useState(false);
  const [credError, setCredError] = useState<string | null>(null);
  const [credErrorField, setCredErrorField] = useState<
    "email" | "username" | "phone" | "password" | null
  >(null);

  // Change password state (authenticated)
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [bioStatus, setBioStatus] = useState<BiometricStatus | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioMessage, setBioMessage] = useState<string | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);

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
      deviceLabel: "OkClient Chat Android",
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

  // Legacy local account upgrade / sync state
  const [legacyTab, setLegacyTab] = useState<"setup" | "signin">("setup");
  const [legacyUsername, setLegacyUsername] = useState("");
  const [legacyEmail, setLegacyEmail] = useState("");
  const [legacyPassword, setLegacyPassword] = useState("");
  const [legacyConfirmPassword, setLegacyConfirmPassword] = useState("");
  const [showLegacyPw, setShowLegacyPw] = useState(false);
  const [legacyLoginIdentifier, setLegacyLoginIdentifier] = useState("");
  const [legacyLoginPassword, setLegacyLoginPassword] = useState("");
  const [legacyLoading, setLegacyLoading] = useState(false);
  const [legacyError, setLegacyError] = useState<string | null>(null);
  const [legacyAttemptsRemaining, setLegacyAttemptsRemaining] = useState<
    number | null
  >(null);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  function syncFieldsFromAccount(acc: ClientAccount) {
    setAccount(acc);
    setName(acc.name);
    setPhone(acc.phone);
    setSavedPhone(acc.phone);
    setUsername(acc.username ?? "");
    setEmail(acc.email ?? "");
    setPhoneVerified(Boolean(acc.phoneVerified));
    setHasPassword(Boolean(acc.hasPassword));
  }

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }

  useIsomorphicLayoutEffect(() => {
    const cached = hydrateClientAccountFromStorage();
    if (cached) {
      syncFieldsFromAccount(cached);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    markClientHydrated();
    const onAccountUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<ClientAccount | undefined>).detail;
      if (!detail) return;
      syncFieldsFromAccount(detail);
    };
    window.addEventListener(CLIENT_ACCOUNT_UPDATED_EVENT, onAccountUpdated);

    let cancelled = false;
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { user?: AuthPublicUserPayload | null } | null) => {
        if (cancelled) return;
        if (data?.user) {
          const localFallback = hydrateClientAccountFromStorage() ?? undefined;
          const synced = publicUserToClientAccount(data.user, localFallback);
          const saved = saveClientAccountCache(synced, { avatarResolved: true });
          syncFieldsFromAccount(saved);
          setHasAuthSession(true);
        } else {
          setHasAuthSession(false);
        }
        setSessionChecked(true);
      })
      .catch(() => {
        if (!cancelled) {
          setHasAuthSession(false);
          setSessionChecked(true);
        }
      });

    return () => {
      cancelled = true;
      window.removeEventListener(CLIENT_ACCOUNT_UPDATED_EVENT, onAccountUpdated);
    };
  }, []);

  async function handleSaveCredentials(e: FormEvent) {
    e.preventDefault();
    if (!account) return;
    setCredError(null);
    setCredErrorField(null);

    if (hasAuthSession) {
      const cleanUsername = username.trim().toLowerCase();
      const cleanEmail = email.trim();
      const cleanPhone = phone.trim();
      const cleanName = name.trim();

      if (!cleanUsername || !cleanEmail || !cleanPhone) {
        setCredError("Username, email e numero di telefono sono obbligatori.");
        return;
      }

      setSaving(true);
      try {
        const res = await fetch("/api/auth/credentials", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: cleanUsername,
            email: cleanEmail,
            phone: cleanPhone,
            fullName: cleanName || cleanUsername,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          user?: AuthPublicUserPayload;
          error?: string;
        };

        if (!res.ok || !data.user) {
          const msg = data.error || "Impossibile aggiornare le credenziali.";
          setCredError(msg);
          setCredErrorField(detectCredentialErrorField(msg));
          return;
        }

        const nextAcc = publicUserToClientAccount(data.user, account);
        const saved = saveClientAccountCache(nextAcc, { avatarResolved: true });
        syncFieldsFromAccount(saved);
        showToast("Credenziali e profilo aggiornati!");
      } catch {
        setCredError("Errore di connessione durante il salvataggio.");
      } finally {
        setSaving(false);
      }
      return;
    }

    // Legacy local session without auth cookie: allow display name update safely
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/messaging/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: account.id,
          role: "client",
          name: name.trim(),
          phone: account.phone,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        account?: ClientAccount;
        error?: string;
      };
      if (!res.ok || !data.account) {
        setCredError(data.error || "Impossibile aggiornare il profilo.");
        return;
      }
      const saved = saveClientAccountCache(
        { ...account, ...data.account },
        { avatarResolved: true }
      );
      syncFieldsFromAccount(saved);
      showToast("Nome profilo aggiornato");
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
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: AuthPublicUserPayload;
        sessionsRevoked?: number;
        error?: string;
      };

      if (!res.ok) {
        setPasswordError(data.error || "Impossibile aggiornare la password.");
        return;
      }

      if (data.user && account) {
        const nextAcc = publicUserToClientAccount(data.user, account);
        const saved = saveClientAccountCache(nextAcc, { avatarResolved: true });
        syncFieldsFromAccount(saved);
      } else {
        setHasPassword(true);
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      const revokedNote =
        typeof data.sessionsRevoked === "number" && data.sessionsRevoked > 0
          ? ` (${data.sessionsRevoked} altre sessioni disconnesse).`
          : ".";
      setPasswordSuccess(`Password aggiornata con successo${revokedNote}`);
      showToast("Password aggiornata!");
    } catch {
      setPasswordError("Errore di connessione durante il cambio password.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleLegacyUpgrade(e: FormEvent) {
    e.preventDefault();
    if (!account) return;
    setLegacyError(null);
    setLegacyAttemptsRemaining(null);

    if (
      !legacyUsername.trim() ||
      !legacyEmail.trim() ||
      !legacyPassword ||
      !legacyConfirmPassword
    ) {
      setLegacyError("Compila username, email, nuova password e conferma.");
      return;
    }
    if (legacyPassword.length < 8) {
      setLegacyError("La password deve contenere almeno 8 caratteri.");
      return;
    }
    if (legacyPassword !== legacyConfirmPassword) {
      setLegacyError("La nuova password e la conferma non coincidono.");
      return;
    }

    setLegacyLoading(true);
    try {
      const res = await fetch("/api/auth/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          legacyUpgrade: true,
          phone: account.phone,
          username: legacyUsername.trim().toLowerCase(),
          email: legacyEmail.trim(),
          fullName: account.name,
          newPassword: legacyPassword,
          confirmPassword: legacyConfirmPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: AuthPublicUserPayload;
        error?: string;
      };

      if (!res.ok || !data.user) {
        setLegacyError(
          data.error || "Impossibile impostare le credenziali su questo account."
        );
        return;
      }

      const upgraded = publicUserToClientAccount(data.user, account);
      const saved = saveClientAccountCache(upgraded, { avatarResolved: true });
      syncFieldsFromAccount(saved);
      setHasAuthSession(true);
      setLegacyPassword("");
      setLegacyConfirmPassword("");
      showToast("Credenziali impostate! Le tue conversazioni sono al sicuro.");
    } catch {
      setLegacyError("Errore di connessione. Riprova.");
    } finally {
      setLegacyLoading(false);
    }
  }

  async function handleLegacySignIn(e: FormEvent) {
    e.preventDefault();
    setLegacyError(null);
    setLegacyAttemptsRemaining(null);

    if (!legacyLoginIdentifier.trim() || !legacyLoginPassword) {
      setLegacyError("Inserisci email o username e password.");
      return;
    }

    setLegacyLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: legacyLoginIdentifier.trim(),
          password: legacyLoginPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: AuthPublicUserPayload;
        error?: string;
        attemptsRemaining?: number;
      };

      if (!res.ok || !data.user) {
        setLegacyError(data.error || "Credenziali non valide.");
        if (res.status === 401 && typeof data.attemptsRemaining === "number") {
          setLegacyAttemptsRemaining(data.attemptsRemaining);
        }
        return;
      }

      const synced = publicUserToClientAccount(data.user, account ?? undefined);
      const saved = saveClientAccountCache(synced, { avatarResolved: true });
      syncFieldsFromAccount(saved);
      setHasAuthSession(true);
      setLegacyLoginPassword("");
      showToast("Sessione sincronizzata!");
    } catch {
      setLegacyError("Errore di connessione. Riprova.");
    } finally {
      setLegacyLoading(false);
    }
  }

  async function handleAvatarUpload(file: File | undefined) {
    if (!file || !account) return;
    setUploadingAvatar(true);
    try {
      markLocalAvatarMutation();
      const formData = new FormData();
      formData.append("files", file);
      const uploadRes = await fetch("/api/messaging/upload", {
        method: "POST",
        body: formData,
      });
      if (!uploadRes.ok) return;
      const uploadData = (await uploadRes.json()) as {
        attachments?: Array<{ url?: string }>;
      };
      const avatarUrl = uploadData.attachments?.[0]?.url;
      if (!avatarUrl) return;

      await cacheAvatarFile(getClientAccountScope(account), avatarUrl, file);

      const optimistic: ClientAccount = {
        ...account,
        avatarUrl,
      };
      saveClientAccountCache(optimistic, { avatarResolved: true });
      setAccount(optimistic);
      setPendingAvatarFile(null);

      const res = await fetch("/api/messaging/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: account.id,
          role: "client",
          name: account.name,
          phone: account.phone,
          avatarUrl,
        }),
      });
      const data = (await res.json()) as { account?: ClientAccount };
      if (res.ok && data.account) {
        const saved = saveClientAccountCache(
          { ...account, ...data.account, avatarUrl: data.account.avatarUrl ?? avatarUrl },
          { avatarResolved: true }
        );
        setAccount(saved);
        showToast("Foto profilo aggiornata");
      }
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  async function handleRemoveAvatar() {
    if (!account) return;
    setUploadingAvatar(true);
    try {
      markLocalAvatarMutation();
      const optimistic: ClientAccount = {
        ...account,
        avatarUrl: undefined,
      };
      saveClientAccountCache(optimistic, { avatarResolved: true });
      setAccount(optimistic);

      const res = await fetch("/api/messaging/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: account.id,
          role: "client",
          name: account.name,
          phone: account.phone,
          removeAvatar: true,
        }),
      });
      const data = (await res.json()) as { account?: ClientAccount };
      if (res.ok && data.account) {
        const saved = saveClientAccountCache(
          { ...account, ...data.account, avatarUrl: undefined },
          { avatarResolved: true }
        );
        setAccount(saved);
        showToast("Foto profilo rimossa");
      }
    } finally {
      setUploadingAvatar(false);
    }
  }

  function handleSignOut() {
    const scope = getClientAccountScope(account);
    fetch("/api/auth/logout", { method: "POST", keepalive: true }).catch(() => {});
    if (account?.phone) {
      fetch("/api/messaging/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: account.phone,
          role: "client",
          offline: true,
        }),
        keepalive: true,
      }).catch(() => {});
    }
    clearClientAvatarCache(scope || undefined);
    clearMessagingStore();
    setAccount(null);
    router.push("/");
  }

  const accountScope = getClientAccountScope(account);
  const phoneHasUnsavedChanges =
    hasAuthSession && phone.trim() !== savedPhone.trim() && phone.trim().length > 0;

  if (!ready) return null;

  return (
    <ClientShell account={account} onAccountUpdate={setAccount}>
      <div className="mx-auto w-full max-w-2xl space-y-5 md:space-y-6">
        {!account ? (
          <div className="rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-6 md:p-10 text-center text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] space-y-4">
            <p className="text-sm text-white/85">
              Accedi nella sezione Chat per gestire le tue impostazioni e credenziali.
            </p>
            <Link
              href="/"
              className="inline-block rounded-2xl border border-white/60 bg-white/22 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/32"
            >
              Vai alla Chat
            </Link>
          </div>
        ) : (
          <>
            {/* Legacy local account upgrade / sync card (never kicks out local user!) */}
            {sessionChecked && !hasAuthSession && (
              <div className="rounded-2xl md:rounded-3xl border border-amber-300/65 bg-amber-500/18 p-4 md:p-6 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_12px_32px_-10px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] space-y-4">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="h-4.5 w-4.5 text-amber-200 shrink-0" />
                    Proteggi il tuo account precedente (chat preservate)
                  </p>
                  <p className="text-xs text-amber-50/95 leading-relaxed">
                    Sei connesso con una sessione locale precedente ({account.phone}). Imposta username, email e password oppure accedi con le tue credenziali per gestire sicurezza e verifica telefono senza perdere nessuna conversazione.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/35 bg-white/10 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setLegacyError(null);
                      setLegacyAttemptsRemaining(null);
                      setLegacyTab("setup");
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      legacyTab === "setup"
                        ? "bg-white/26 text-white border border-white/55"
                        : "text-white/80 hover:text-white"
                    }`}
                  >
                    Imposta password
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLegacyError(null);
                      setLegacyAttemptsRemaining(null);
                      setLegacyTab("signin");
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      legacyTab === "signin"
                        ? "bg-white/26 text-white border border-white/55"
                        : "text-white/80 hover:text-white"
                    }`}
                  >
                    Ho già una password
                  </button>
                </div>

                {legacyTab === "setup" ? (
                  <form onSubmit={handleLegacyUpgrade} className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-white/95">
                        Username
                      </label>
                      <input
                        type="text"
                        autoCapitalize="none"
                        required
                        value={legacyUsername}
                        onChange={(e) => setLegacyUsername(e.target.value)}
                        placeholder="es. muse_client"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-white/95">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={legacyEmail}
                        onChange={(e) => setLegacyEmail(e.target.value)}
                        placeholder="nome@email.it"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-white/95">
                        Nuova password
                      </label>
                      <div className="relative">
                        <input
                          type={showLegacyPw ? "text" : "password"}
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
                      <label className="text-xs font-medium text-white/95">
                        Conferma password
                      </label>
                      <input
                        type={showLegacyPw ? "text" : "password"}
                        required
                        minLength={8}
                        value={legacyConfirmPassword}
                        onChange={(e) => setLegacyConfirmPassword(e.target.value)}
                        placeholder="Ripeti la password"
                        className={INPUT_CLASS}
                      />
                    </div>

                    {legacyError ? (
                      <div className="rounded-xl border border-rose-300/65 bg-rose-500/20 px-3.5 py-2 text-xs text-rose-100">
                        {legacyError}
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={legacyLoading}
                      className="w-full rounded-2xl border border-white/65 bg-white/24 py-2.5 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer disabled:opacity-55"
                    >
                      {legacyLoading
                        ? "Salvataggio..."
                        : "Imposta credenziali e mantieni chat"}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleLegacySignIn} className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-white/95">
                        Email o username
                      </label>
                      <input
                        type="text"
                        autoCapitalize="none"
                        required
                        value={legacyLoginIdentifier}
                        onChange={(e) => setLegacyLoginIdentifier(e.target.value)}
                        placeholder="nome@email.it oppure username"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-white/95">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        value={legacyLoginPassword}
                        onChange={(e) => setLegacyLoginPassword(e.target.value)}
                        placeholder="La tua password"
                        className={INPUT_CLASS}
                      />
                    </div>

                    {legacyError ? (
                      <div className="rounded-xl border border-rose-300/65 bg-rose-500/20 px-3.5 py-2 text-xs text-rose-100 space-y-1">
                        <p>{legacyError}</p>
                        {legacyAttemptsRemaining !== null ? (
                          <p>
                            Tentativi rimasti prima del blocco:{" "}
                            <strong>{legacyAttemptsRemaining}</strong>
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={legacyLoading}
                      className="w-full rounded-2xl border border-white/65 bg-white/24 py-2.5 text-sm font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer disabled:opacity-55"
                    >
                      {legacyLoading ? "Accesso..." : "Sincronizza sessione"}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Profilo e Credenziali */}
            <div className="rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-4 md:p-8 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_12px_32px_-10px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] space-y-5 md:space-y-6">
              <div className="flex flex-wrap items-center gap-4 border-b border-white/25 pb-5">
                {account.avatarUrl ? (
                  <ProfileAvatar
                    name={account.name}
                    avatarUrl={account.avatarUrl}
                    size="xl"
                    fallback="C"
                    cacheScope={accountScope}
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
                      name={account.name}
                      avatarUrl={account.avatarUrl}
                      size="xl"
                      fallback="C"
                      cacheScope={accountScope}
                    />
                  </button>
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-white truncate">
                      {account.name}
                    </p>
                    <span className="shrink-0 rounded-full border border-emerald-200/55 bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-100">
                      Account Cliente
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
                          : account.avatarUrl
                            ? "Cambia foto profilo"
                            : "Carica foto profilo"}
                      </span>
                    </button>
                    {account.avatarUrl && (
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

              <form onSubmit={handleSaveCredentials} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-white/95">
                    Tipo account
                  </label>
                  <input
                    type="text"
                    value="Cliente"
                    disabled
                    className="w-full rounded-2xl border border-white/45 bg-white/12 px-4 py-2.5 text-sm text-white/85 cursor-not-allowed"
                  />
                </div>

                {hasAuthSession ? (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-white/95">
                        Username
                      </label>
                      <input
                        type="text"
                        autoCapitalize="none"
                        autoCorrect="off"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="tuo_username"
                        className={`${INPUT_CLASS} ${
                          credErrorField === "username"
                            ? "border-rose-300 ring-1 ring-rose-300/70"
                            : ""
                        }`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-white/95">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nome@email.it"
                        className={`${INPUT_CLASS} ${
                          credErrorField === "email"
                            ? "border-rose-300 ring-1 ring-rose-300/70"
                            : ""
                        }`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-white/95">
                        Numero di telefono
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+39 333 123 4567"
                        className={`${INPUT_CLASS} ${
                          credErrorField === "phone"
                            ? "border-rose-300 ring-1 ring-rose-300/70"
                            : ""
                        }`}
                      />
                      <p className="text-[11px] text-white/75">
                        {phoneHasUnsavedChanges
                          ? "Salva le credenziali prima di verificare il nuovo numero."
                          : "Cambiando il numero dovrai confermarlo nuovamente."}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-white/95">
                      Numero di telefono
                    </label>
                    <input
                      type="tel"
                      value={account.phone}
                      disabled
                      className="w-full rounded-2xl border border-white/45 bg-white/12 px-4 py-2.5 text-sm text-white/75 cursor-not-allowed"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-white/95">
                    Nome visualizzato
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Il tuo nome"
                    className={INPUT_CLASS}
                  />
                </div>

                {credError ? (
                  <div
                    role="alert"
                    className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100"
                  >
                    {credError}
                  </div>
                ) : null}

                <div className="flex flex-col-reverse md:flex-row md:flex-wrap md:items-center md:justify-between gap-2.5 md:gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex w-full md:w-auto items-center justify-center gap-2 rounded-2xl border border-rose-200/45 bg-rose-400/20 px-4 py-2.5 text-sm font-medium text-white hover:bg-rose-400/32 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    Esci dall&apos;account
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full md:w-auto rounded-2xl border border-white/60 bg-white/22 px-6 py-2.5 text-sm font-semibold text-white hover:bg-white/32 transition-colors cursor-pointer disabled:opacity-55"
                  >
                    {saving
                      ? "Salvataggio..."
                      : hasAuthSession
                        ? "Salva credenziali e profilo"
                        : "Salva nome"}
                  </button>
                </div>
              </form>

              {/* Verifica numero di telefono da profilo */}
              {hasAuthSession && (
                <div className="border-t border-white/20 pt-5">
                  {phoneHasUnsavedChanges ? (
                    <div className="rounded-2xl border border-amber-300/60 bg-amber-400/18 px-4 py-3 text-xs text-amber-100">
                      Hai modificato il numero di telefono: salva prima le credenziali per poter richiedere il codice di verifica per il nuovo numero.
                    </div>
                  ) : (
                    <PhoneVerificationBox
                      phone={savedPhone}
                      phoneVerified={phoneVerified}
                      onVerified={(updatedUser) => {
                        const nextAcc = updatedUser
                          ? publicUserToClientAccount(updatedUser, account)
                          : { ...account, phoneVerified: true };
                        const saved = saveClientAccountCache(nextAcc, {
                          avatarResolved: true,
                        });
                        syncFieldsFromAccount(saved);
                        showToast("Numero di telefono verificato!");
                      }}
                    />
                  )}
                </div>
              )}
            </div>

            {/* Sezione Cambio Password (solo con sessione autenticata) */}
            {hasAuthSession && (
              <div className="rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-4 md:p-8 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_12px_32px_-10px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] space-y-4">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                    <KeyRound className="h-5 w-5 text-white/85" />
                    <span>
                      {hasPassword ? "Cambio password" : "Imposta password"}
                    </span>
                  </h2>
                  <p className="text-xs md:text-sm text-white/80">
                    Aggiorna la password del tuo account. Le altre sessioni attive verranno disconnesse per sicurezza.
                  </p>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-3.5">
                  {hasPassword ? (
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-white/95">
                        Password attuale
                      </label>
                      <div className="relative">
                        <input
                          type={showPasswords ? "text" : "password"}
                          autoComplete="current-password"
                          required
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Inserisci la password attuale"
                          className={`${INPUT_CLASS} pr-11`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPasswords((prev) => !prev)}
                          aria-label={
                            showPasswords
                              ? "Nascondi password"
                              : "Mostra password"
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

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-white/95">
                      Nuova password
                    </label>
                    <input
                      type={showPasswords ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Almeno 8 caratteri"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-white/95">
                      Conferma nuova password
                    </label>
                    <input
                      type={showPasswords ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Ripeti la nuova password"
                      className={INPUT_CLASS}
                    />
                  </div>

                  {passwordError ? (
                    <div
                      role="alert"
                      className="rounded-2xl border border-rose-300/65 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100"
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
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="w-full md:w-auto rounded-2xl border border-white/60 bg-white/22 px-6 py-2.5 text-sm font-semibold text-white hover:bg-white/32 transition-colors cursor-pointer disabled:opacity-55"
                    >
                      {savingPassword
                        ? "Aggiornamento..."
                        : "Aggiorna password"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Sezione Sblocco Biometrico */}
            {hasAuthSession && (
              <div className="rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-4 md:p-8 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_12px_32px_-10px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                      <Fingerprint className="h-5 w-5 text-white/85" />
                      <span>Sblocco biometrico</span>
                    </h2>
                    <p className="text-xs md:text-sm text-white/80">
                      Accedi più velocemente con impronta digitale o volto
                      sull&apos;app Android, con token cifrato in Android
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
                            : "Pronto per l'attivazione. Il token di sessione viene cifrato con Android Keystore e sbloccato dal tuo sensore biometrico."}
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
                          <button
                            type="button"
                            disabled={bioBusy}
                            onClick={handleDisableBiometric}
                            className="rounded-2xl border border-rose-200/55 bg-rose-400/24 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-400/36 transition-colors cursor-pointer disabled:opacity-55"
                          >
                            {bioBusy
                              ? "Disattivazione..."
                              : "Disattiva sblocco biometrico"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={bioBusy}
                            onClick={handleEnableBiometric}
                            className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200/60 bg-emerald-400/24 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-400/36 transition-colors cursor-pointer disabled:opacity-55"
                          >
                            <Fingerprint className="h-4 w-4" />
                            <span>
                              {bioBusy
                                ? "Conferma sul sensore..."
                                : "Attiva sblocco biometrico"}
                            </span>
                          </button>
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
                    nell&apos;app Android OkClient Chat tramite Android
                    Keystore. Da browser web utilizza email o username e
                    password.
                  </div>
                )}
              </div>
            )}

            {/* Guida introduttiva e Tutorial */}
            <div className="rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-4 md:p-8 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_12px_32px_-10px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)]">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-emerald-200" />
                    <span>Guida introduttiva e tutorial</span>
                  </h2>
                  <p className="text-xs md:text-sm text-white/80">
                    Rivedi in qualsiasi momento come funzionano chat, notifiche,
                    azioni rapide e sicurezza del tuo account.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTutorialOpen(true)}
                  className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-2xl border border-white/55 bg-white/18 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/30 transition-colors cursor-pointer"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Rivedi tutorial</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {tutorialOpen ? (
        <ChatOnboardingClient
          reviewMode
          onClose={() => setTutorialOpen(false)}
        />
      ) : null}

      {toast && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 md:top-auto md:left-auto md:translate-x-0 md:bottom-6 md:right-24 z-50 max-w-[calc(100vw-1.5rem)] md:max-w-none flex items-center gap-2 rounded-2xl border border-white/60 bg-white/20 px-4 py-2.5 text-sm font-medium text-white shadow-xl backdrop-blur-xl backdrop-brightness-[0.86]">
          <Check className="h-4 w-4 text-emerald-300" />
          <span>{toast}</span>
        </div>
      )}
      {pendingAvatarFile && (
        <AvatarCropModal
          file={pendingAvatarFile}
          saving={uploadingAvatar}
          onCancel={() => setPendingAvatarFile(null)}
          onConfirm={handleAvatarUpload}
        />
      )}
    </ClientShell>
  );
}
