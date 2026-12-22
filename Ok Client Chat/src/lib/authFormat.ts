import type { CachedClientAccount } from "@/lib/avatarCache";

export interface AuthPublicUserPayload {
  id: string;
  role: "manager" | "client";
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
  };
}

export function publicUserToClientAccount(
  user: AuthPublicUserPayload,
  fallback?: Partial<CachedClientAccount>
): CachedClientAccount {
  const username =
    user.username?.trim() ||
    user.user_metadata?.username?.trim() ||
    fallback?.username;
  const name =
    user.user_metadata?.full_name?.trim() ||
    username ||
    fallback?.name ||
    user.email?.split("@")[0] ||
    "Cliente";
  const phone =
    user.phone?.trim() ||
    user.user_metadata?.phone?.trim() ||
    fallback?.phone ||
    "";
  const avatarUrl =
    user.user_metadata?.avatar_url?.trim() || fallback?.avatarUrl || undefined;

  return {
    id: user.id,
    role: user.role === "manager" ? "manager" : "client",
    name,
    username,
    email: user.email?.trim() || fallback?.email,
    phone,
    phoneVerified: Boolean(
      user.phoneVerified ??
        user.user_metadata?.phone_verified ??
        fallback?.phoneVerified ??
        false
    ),
    hasPassword: Boolean(user.hasPassword ?? fallback?.hasPassword ?? false),
    avatarUrl,
    lastSeenAt: fallback?.lastSeenAt,
  };
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function formatLockDurationLabel(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe >= 86400) return "24 ore";
  if (safe >= 3600) {
    const h = Math.round(safe / 3600);
    return h === 1 ? "1 ora" : `${h} ore`;
  }
  if (safe >= 60) {
    const m = Math.round(safe / 60);
    return m === 1 ? "1 minuto" : `${m} minuti`;
  }
  return safe === 1 ? "1 secondo" : `${safe} secondi`;
}

export function detectCredentialErrorField(
  message?: string | null
): "email" | "username" | "phone" | "password" | null {
  if (!message) return null;
  const lower = message.toLowerCase();
  if (lower.includes("username")) return "username";
  if (lower.includes("email")) return "email";
  if (lower.includes("telefono") || lower.includes("numero")) return "phone";
  if (lower.includes("password")) return "password";
  return null;
}

const CLIENT_USERNAME_REGEX = /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])?$/;
const CLIENT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CLIENT_PHONE_E164_REGEX = /^\+[1-9]\d{7,14}$/;
const CLIENT_RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "root",
  "system",
  "support",
  "help",
  "api",
  "auth",
  "login",
  "logout",
  "signup",
  "register",
  "settings",
  "dashboard",
  "null",
  "undefined",
  "okclient",
  "manager",
  "client",
]);

export function normalizePhonePreview(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  let cleaned = trimmed.replace(/[^\d+]/g, "");
  if (cleaned.startsWith("00")) cleaned = `+${cleaned.slice(2)}`;
  const hasPlus = cleaned.startsWith("+");
  const digits = cleaned.replace(/\D/g, "");
  if (!digits) return "";
  if (hasPlus) return `+${digits}`;
  if (/^3\d{9}$/.test(digits)) return `+39${digits}`;
  if (/^393\d{9}$/.test(digits)) return `+${digits}`;
  if (/^0\d{5,10}$/.test(digits)) return `+39${digits}`;
  if (/^390\d{5,10}$/.test(digits)) return `+${digits}`;
  return digits;
}

export function suggestUsernameFromName(rawName: string): string {
  const slug = rawName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_{2,}/g, "_")
    .slice(0, 24);
  if (slug.length < 3) return slug;
  if (CLIENT_RESERVED_USERNAMES.has(slug)) return `${slug}_chat`;
  return slug;
}

export function validateUsernameInline(raw: string): string | null {
  const v = raw.trim().toLowerCase();
  if (!v) return "Inserisci uno username per accedere al tuo account.";
  if (v.length < 3) return "Usa almeno 3 caratteri (es. mario_rossi).";
  if (v.length > 30) return "Lo username può contenere al massimo 30 caratteri.";
  if (v.includes("..")) return "Non usare due punti consecutivi nello username.";
  if (!CLIENT_USERNAME_REGEX.test(v)) {
    return "Usa solo lettere minuscole, numeri, '.', '_' o '-', senza simboli all'inizio o alla fine.";
  }
  if (CLIENT_RESERVED_USERNAMES.has(v)) {
    return "Questo username è riservato: scegline un altro.";
  }
  return null;
}

export function validateEmailInline(raw: string): string | null {
  const v = raw.trim().toLowerCase();
  if (!v) return "Inserisci il tuo indirizzo email.";
  if (v.length > 254 || !CLIENT_EMAIL_REGEX.test(v)) {
    return "Inserisci un indirizzo email valido (es. nome@email.it).";
  }
  return null;
}

export function validatePhoneInline(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "Inserisci il tuo numero di telefono.";
  const normalized = normalizePhonePreview(trimmed);
  if (!CLIENT_PHONE_E164_REGEX.test(normalized)) {
    return "Formato numero non valido (es. +39 333 123 4567).";
  }
  return null;
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  hasMinLength: boolean;
  hasLetterAndNumber: boolean;
  hasSymbolOrCase: boolean;
} {
  const hasMinLength = password.length >= 8;
  const hasLetterAndNumber = /[a-zA-Z]/.test(password) && /\d/.test(password);
  const hasSymbolOrCase =
    (/[a-z]/.test(password) && /[A-Z]/.test(password)) ||
    /[^a-zA-Z0-9]/.test(password);

  if (!password) {
    return {
      score: 0,
      label: "Inserisci una password",
      hasMinLength,
      hasLetterAndNumber,
      hasSymbolOrCase,
    };
  }

  let score = 1;
  if (hasMinLength) score += 1;
  if (hasMinLength && hasLetterAndNumber) score += 1;
  if (hasMinLength && hasLetterAndNumber && (hasSymbolOrCase || password.length >= 12)) {
    score += 1;
  }

  const clamped = Math.min(4, Math.max(1, score)) as 1 | 2 | 3 | 4;
  const labels: Record<1 | 2 | 3 | 4, string> = {
    1: "Troppo corta",
    2: "Sufficiente",
    3: "Buona",
    4: "Forte",
  };
  return {
    score: clamped,
    label: labels[clamped],
    hasMinLength,
    hasLetterAndNumber,
    hasSymbolOrCase,
  };
}
