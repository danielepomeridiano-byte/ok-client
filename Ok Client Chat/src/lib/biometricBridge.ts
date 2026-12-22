"use client";

export interface BiometricStatus {
  bridgeAvailable: boolean;
  supported: boolean;
  available: boolean;
  enrolled: boolean;
  authStrength: string;
  accountId: string;
  accountLabel: string;
  reason: string;
  message: string;
}

interface AndroidBiometricBridgeApi {
  getBiometricStatus?: () => string;
  saveBiometricSession?: (
    requestId: string,
    token: string,
    accountId: string,
    accountLabel: string,
    title: string,
    subtitle: string
  ) => void;
  authenticateBiometricSession?: (
    requestId: string,
    title: string,
    subtitle: string
  ) => void;
  clearBiometricSession?: () => boolean;
}

interface NativeBiometricResult {
  ok?: boolean;
  cancelled?: boolean;
  invalidated?: boolean;
  enrolled?: boolean;
  token?: string;
  accountId?: string;
  accountLabel?: string;
  authStrength?: string;
  error?: string;
}

declare global {
  interface Window {
    OkAndroidBridge?: AndroidBiometricBridgeApi;
    __okAndroidBiometricCallback?: (requestId: string, payloadJson: string) => void;
    __okAndroidBiometricPending?: Map<string, (res: NativeBiometricResult) => void>;
  }
}

const DEFAULT_WEB_STATUS: BiometricStatus = {
  bridgeAvailable: false,
  supported: false,
  available: false,
  enrolled: false,
  authStrength: "none",
  accountId: "",
  accountLabel: "",
  reason: "web_browser",
  message:
    "Lo sblocco biometrico è disponibile sull'app Android OkClient. Da browser accedi con email o username e password.",
};

function getBridge(): AndroidBiometricBridgeApi | null {
  if (typeof window === "undefined") return null;
  const b = window.OkAndroidBridge;
  if (!b || typeof b.getBiometricStatus !== "function") return null;
  return b;
}

function ensureCallbackDispatcher(): Map<string, (res: NativeBiometricResult) => void> {
  if (!window.__okAndroidBiometricPending) {
    window.__okAndroidBiometricPending = new Map();
  }
  if (!window.__okAndroidBiometricCallback) {
    window.__okAndroidBiometricCallback = (requestId: string, payloadJson: string) => {
      const pending = window.__okAndroidBiometricPending;
      if (!pending) return;
      const resolver = pending.get(requestId);
      if (!resolver) return;
      pending.delete(requestId);
      try {
        const parsed = JSON.parse(payloadJson || "{}") as NativeBiometricResult;
        resolver(parsed);
      } catch {
        resolver({ ok: false, error: "Risposta biometrica non valida." });
      }
    };
  }
  return window.__okAndroidBiometricPending;
}

function createRequestId(): string {
  return `bio_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function awaitNativeBiometric(
  invoke: (requestId: string) => void,
  timeoutMs = 90_000
): Promise<NativeBiometricResult> {
  return new Promise((resolve) => {
    const pending = ensureCallbackDispatcher();
    const reqId = createRequestId();
    const timer = setTimeout(() => {
      if (pending.has(reqId)) {
        pending.delete(reqId);
        resolve({
          ok: false,
          cancelled: true,
          error: "Verifica biometrica scaduta. Riprova o usa le tue credenziali.",
        });
      }
    }, timeoutMs);

    pending.set(reqId, (res) => {
      clearTimeout(timer);
      resolve(res);
    });

    try {
      invoke(reqId);
    } catch {
      clearTimeout(timer);
      pending.delete(reqId);
      resolve({
        ok: false,
        error: "Impossibile avviare il prompt biometrico nativo.",
      });
    }
  });
}

export function getAndroidBiometricStatus(): BiometricStatus {
  const bridge = getBridge();
  if (!bridge || typeof bridge.getBiometricStatus !== "function") {
    return { ...DEFAULT_WEB_STATUS };
  }
  try {
    const raw = bridge.getBiometricStatus();
    const parsed = JSON.parse(raw || "{}") as Partial<BiometricStatus>;
    return {
      bridgeAvailable: true,
      supported: Boolean(parsed.supported),
      available: Boolean(parsed.available),
      enrolled: Boolean(parsed.enrolled),
      authStrength: typeof parsed.authStrength === "string" ? parsed.authStrength : "none",
      accountId: typeof parsed.accountId === "string" ? parsed.accountId : "",
      accountLabel: typeof parsed.accountLabel === "string" ? parsed.accountLabel : "",
      reason: typeof parsed.reason === "string" ? parsed.reason : "unknown",
      message:
        typeof parsed.message === "string" && parsed.message
          ? parsed.message
          : "Stato biometrico non disponibile.",
    };
  } catch {
    return {
      ...DEFAULT_WEB_STATUS,
      bridgeAvailable: true,
      reason: "bridge_error",
      message: "Impossibile verificare lo stato biometrico del dispositivo.",
    };
  }
}

export async function enrollAndroidBiometricSession(params: {
  title: string;
  subtitle: string;
  deviceLabel?: string;
}): Promise<{
  ok: boolean;
  cancelled?: boolean;
  error?: string;
  status: BiometricStatus;
}> {
  const bridge = getBridge();
  if (!bridge || typeof bridge.saveBiometricSession !== "function") {
    return {
      ok: false,
      error: DEFAULT_WEB_STATUS.message,
      status: getAndroidBiometricStatus(),
    };
  }

  let biometricToken = "";
  let accountId = "";
  let accountLabel = "";
  try {
    const res = await fetch("/api/auth/biometric/enroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceLabel: params.deviceLabel || "Android OkClient",
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      biometricToken?: string;
      account?: { id?: string; username?: string; email?: string; name?: string };
      error?: string;
    };
    if (!res.ok || !json.biometricToken) {
      return {
        ok: false,
        error: json.error || "Impossibile preparare lo sblocco biometrico.",
        status: getAndroidBiometricStatus(),
      };
    }
    biometricToken = json.biometricToken;
    accountId = json.account?.id || "";
    accountLabel = json.account?.username
      ? `@${json.account.username}`
      : json.account?.email || json.account?.name || "";
  } catch {
    return {
      ok: false,
      error: "Errore di connessione al server durante l'attivazione biometrica.",
      status: getAndroidBiometricStatus(),
    };
  }

  const nativeRes = await awaitNativeBiometric((reqId) => {
    bridge.saveBiometricSession!(
      reqId,
      biometricToken,
      accountId,
      accountLabel,
      params.title,
      params.subtitle
    );
  });

  if (!nativeRes.ok) {
    // Immediately revoke unused server token if user cancelled or keystore failed
    fetch("/api/auth/biometric/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ biometricToken }),
    }).catch(() => {});

    return {
      ok: false,
      cancelled: Boolean(nativeRes.cancelled),
      error: nativeRes.error || "Attivazione biometrica non completata.",
      status: getAndroidBiometricStatus(),
    };
  }

  return {
    ok: true,
    status: getAndroidBiometricStatus(),
  };
}

export async function loginWithAndroidBiometric<TUser = Record<string, unknown>>(params: {
  title: string;
  subtitle: string;
}): Promise<{
  ok: boolean;
  cancelled?: boolean;
  invalidated?: boolean;
  revoked?: boolean;
  accountBlocked?: boolean;
  user?: TUser;
  error?: string;
  status: BiometricStatus;
}> {
  const bridge = getBridge();
  if (!bridge || typeof bridge.authenticateBiometricSession !== "function") {
    return {
      ok: false,
      error: DEFAULT_WEB_STATUS.message,
      status: getAndroidBiometricStatus(),
    };
  }

  const nativeRes = await awaitNativeBiometric((reqId) => {
    bridge.authenticateBiometricSession!(reqId, params.title, params.subtitle);
  });

  if (!nativeRes.ok || !nativeRes.token) {
    return {
      ok: false,
      cancelled: Boolean(nativeRes.cancelled),
      invalidated: Boolean(nativeRes.invalidated),
      error: nativeRes.error || "Verifica biometrica non riuscita.",
      status: getAndroidBiometricStatus(),
    };
  }

  try {
    const res = await fetch("/api/auth/biometric/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ biometricToken: nativeRes.token }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      user?: TUser;
      error?: string;
      revoked?: boolean;
      accountBlocked?: boolean;
    };

    if (!res.ok || !json.user) {
      if (json.revoked && typeof bridge.clearBiometricSession === "function") {
        try {
          bridge.clearBiometricSession();
        } catch {
          // ignore
        }
      }
      return {
        ok: false,
        revoked: Boolean(json.revoked),
        accountBlocked: Boolean(json.accountBlocked),
        error:
          json.error ||
          "Sessione biometrica non più valida. Accedi con le tue credenziali.",
        status: getAndroidBiometricStatus(),
      };
    }

    return {
      ok: true,
      user: json.user,
      status: getAndroidBiometricStatus(),
    };
  } catch {
    return {
      ok: false,
      error: "Impossibile contattare il server. Riprova o usa le tue credenziali.",
      status: getAndroidBiometricStatus(),
    };
  }
}

export async function disableAndroidBiometricSession(): Promise<BiometricStatus> {
  const bridge = getBridge();
  if (bridge && typeof bridge.clearBiometricSession === "function") {
    try {
      bridge.clearBiometricSession();
    } catch {
      // ignore
    }
  }
  await fetch("/api/auth/biometric/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ revokeAll: true }),
  }).catch(() => {});
  return getAndroidBiometricStatus();
}
