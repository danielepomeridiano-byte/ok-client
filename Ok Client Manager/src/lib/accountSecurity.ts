import {
  claimUniqueKey,
  deleteRecord,
  deleteUniqueKeyIfOwned,
  getDb,
  getRecord,
  getRuntimeEnvVar,
  listRecords,
  listRecordsWithIds,
  putRecord,
} from "./cloudDb";
import {
  DEFAULT_EMAIL_FROM,
  DEFAULT_EMAIL_REPLY_TO,
  buildAccountBlockedAlertTemplate,
  buildPasswordResetEmailTemplate,
  buildPhoneVerificationEmailTemplate,
  buildUsernameRecoveryEmailTemplate,
  buildWelcomeEmailTemplate,
  getEmailProviderStatus,
  sendTransactionalEmail,
  type EmailDeliveryChannel,
  type EmailProviderName,
} from "./emailService";

export type AccountRole = "manager" | "client";

export interface OnlineUser {
  id: string;
  role?: AccountRole;
  email: string;
  username?: string;
  phone?: string;
  rawPhone?: string;
  phoneVerified?: boolean;
  phoneVerifiedAt?: string;
  passwordHash: string;
  salt: string;
  passwordIterations?: number;
  hasPassword?: boolean;
  accountBlocked?: boolean;
  accountBlockedAt?: string;
  accountBlockedReason?: string;
  user_metadata: {
    full_name: string;
    username?: string;
    role?: AccountRole;
    preferred_language: string;
    phone?: string;
    phone_verified?: boolean;
    avatar_url?: string;
  };
  created_at: string;
  updated_at?: string;
  migrated_from_shared_id?: string;
}

export interface PublicUser {
  id: string;
  role: AccountRole;
  email: string;
  username: string;
  phone?: string;
  phoneVerified: boolean;
  phoneVerifiedAt?: string;
  hasPassword: boolean;
  accountBlocked: boolean;
  accountBlockedAt?: string;
  user_metadata: {
    full_name: string;
    username: string;
    role: AccountRole;
    preferred_language: string;
    phone?: string;
    phone_verified: boolean;
    avatar_url?: string;
  };
  created_at: string;
  updated_at?: string;
}

export interface UnifiedSharedAccount {
  id: string;
  authUserId?: string;
  role: AccountRole;
  name: string;
  username?: string;
  email?: string;
  phone: string;
  rawPhone: string;
  phoneVerified?: boolean;
  avatarUrl?: string;
  createdAt: string;
  lastSeenAt?: string;
}

export interface LockoutState {
  key: string;
  userId?: string;
  failedAttempts: number;
  lockLevel: number;
  lockedUntil: string | null;
  accountBlocked: boolean;
  lastFailedAttemptAt: string | null;
  lastSuccessfulLoginAt: string | null;
  cleanSince: string | null;
  updatedAt: string;
}

export interface LoginFailureMeta {
  attemptsRemaining: number;
  lockedUntil: string | null;
  lockSecondsRemaining: number;
  lockLevel: number;
  accountBlocked: boolean;
}

export interface LoginResult {
  ok: boolean;
  status: number;
  user?: PublicUser;
  error?: string;
  attemptsRemaining?: number;
  lockedUntil?: string | null;
  lockSecondsRemaining?: number;
  lockLevel?: number;
  accountBlocked?: boolean;
}

export interface ManagerSecurityNotification {
  id: string;
  type: "account_blocked";
  recipientUserId?: string;
  recipientEmail: string;
  recipientPhone: string;
  blockedAccountId: string;
  blockedUsername: string;
  blockedEmail: string;
  blockedPhone?: string;
  blockedRole: AccountRole;
  blockedAt: string;
  lockedUntil: string;
  lockLevel: number;
  reason: string;
  deliveryChannel: "in_app_d1_and_email" | "in_app_d1_and_resend" | "in_app_d1_only";
  emailSent: boolean;
  read: boolean;
  readAt?: string;
  createdAt: string;
}

export interface ManagerPostReviewNotification {
  id: string;
  type: "post_review";
  recipientUserId: string;
  recipientEmail: string;
  recipientPhone: string;
  clientId: string;
  clientName: string;
  postId: string;
  socialPostId?: string;
  postTitle: string;
  platform: string;
  reviewStatus: "approved" | "rejected" | "changes_requested";
  feedback?: string | null;
  read: boolean;
  readAt?: string;
  createdAt: string;
}

export type ManagerNotification =
  | ManagerSecurityNotification
  | ManagerPostReviewNotification;

export interface AuthOutboxEntry {
  id: string;
  kind:
    | "welcome"
    | "password_reset"
    | "username_recovery"
    | "phone_verification"
    | "account_blocked_alert";
  userId?: string;
  from: string;
  replyTo: string;
  targetEmail?: string;
  targetPhone?: string;
  subject?: string;
  status: "sent" | "queued_no_provider" | "failed";
  provider: EmailProviderName;
  channel: EmailDeliveryChannel;
  retryable: boolean;
  retryCount: number;
  lastAttemptAt: string;
  messageId?: string;
  retryPayload?: {
    role?: AccountRole;
    fullName?: string;
    username?: string;
    email?: string;
    appUrl?: string;
  };
  reason: string;
  createdAt: string;
}

export interface WelcomeEmailOutcome {
  sent: boolean;
  status: "sent" | "queued_no_provider" | "failed";
  provider: EmailProviderName;
  channel: EmailDeliveryChannel;
  from: string;
  replyTo: string;
  emailProviderConfigured: boolean;
  outboxId: string;
  reason: string;
}

interface StoredTokenRecord {
  id: string;
  userId: string;
  purpose: "password_reset" | "phone_verification";
  phone?: string;
  codeHash: string;
  salt: string;
  attempts: number;
  maxAttempts: number;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
}

interface RateLimitRecord {
  key: string;
  timestamps: number[];
  updatedAt: string;
}

interface SessionRecord {
  id: string;
  user_id: string;
  app?: "manager" | "chat";
  created_at: string;
  expires_at: string;
}

interface BiometricTokenRecord {
  id: string;
  user_id: string;
  app: "manager" | "chat";
  device_label: string;
  created_at: string;
  last_used_at: string;
  expires_at: string;
}

export class AuthError extends Error {
  status: number;
  details?: Record<string, unknown>;

  constructor(message: string, status = 400, details?: Record<string, unknown>) {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.details = details;
  }
}

export const PBKDF2_ITERATIONS = 100_000;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const SESSION_TTL_MS = 30 * 86400 * 1000;
export const BIOMETRIC_TOKEN_TTL_MS = 90 * 86400 * 1000;

export const LOCKOUT_MAX_ATTEMPTS = 5;
export const LOCKOUT_DURATIONS_SECONDS = [
  60, // Level 1: 1 minute
  300, // Level 2: 5 minutes
  1800, // Level 3: 30 minutes
  3600, // Level 4: 1 hour
  86400, // Level 5: 1 day + accountBlocked = true
] as const;
export const LOCKOUT_CLEAN_RESET_MS = 24 * 60 * 60 * 1000;

export const PRIMARY_MANAGER_EMAIL = "daniele.pomeridiano@gmail.com";
export const PRIMARY_MANAGER_PHONE = "+393475995722";

const RECOVERY_TOKEN_TTL_MS = 15 * 60 * 1000;
const RECOVERY_TOKEN_MAX_ATTEMPTS = 5;
const PHONE_CODE_TTL_MS = 10 * 60 * 1000;
const PHONE_CODE_MAX_ATTEMPTS = 5;

const COLLECTION_USERS = "auth_users";
const COLLECTION_SESSIONS = "auth_sessions";
const COLLECTION_BIOMETRIC_TOKENS = "auth_biometric_tokens";
const COLLECTION_PROFILES = "app_profiles";
const COLLECTION_SHARED_ACCOUNTS = "shared_accounts";
const COLLECTION_UNIQUE_EMAIL = "auth_unique_email";
const COLLECTION_UNIQUE_USERNAME = "auth_unique_username";
const COLLECTION_UNIQUE_PHONE = "auth_unique_phone";
const COLLECTION_LOCKOUTS = "auth_lockouts";
const COLLECTION_RECOVERY_TOKENS = "auth_recovery_tokens";
const COLLECTION_PHONE_VERIFICATIONS = "auth_phone_verifications";
const COLLECTION_RATE_LIMITS = "auth_rate_limits";
const COLLECTION_OUTBOX = "auth_outbox";
const COLLECTION_MANAGER_NOTIFICATIONS = "manager_notifications";
const COLLECTION_META = "auth_meta";
const MIGRATION_META_ID = "accounts_migration_v1";

const USERNAME_REGEX = /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])?$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_E164_REGEX = /^\+[1-9]\d{7,14}$/;
const RESERVED_USERNAMES = new Set([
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

const enc = new TextEncoder();

export function getSessionCookieName(app: "manager" | "chat"): string {
  return app === "chat" ? "okclient_chat_session" : "okclient_session";
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return new Uint8Array(0);
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function randomHex(byteLength: number): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(byteLength)));
}

export function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

export function constantTimeEqualHex(a: string, b: string): boolean {
  const ab = hexToBytes(a);
  const bb = hexToBytes(b);
  if (ab.length === 0 || bb.length === 0) return false;
  return constantTimeEqualBytes(ab, bb);
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(input));
  return bytesToHex(new Uint8Array(digest));
}

export async function hashPassword(
  password: string,
  saltHex: string,
  iterations = PBKDF2_ITERATIONS
): Promise<string> {
  const safeIterations = Math.min(Math.max(1, iterations), PBKDF2_ITERATIONS);
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: hexToBytes(saltHex) as BufferSource,
      iterations: safeIterations,
      hash: "SHA-256",
    },
    key,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

async function hashSecretCode(code: string, saltHex: string): Promise<string> {
  return sha256Hex(`${saltHex}:${code.trim().toUpperCase()}`);
}

function generateNumericCode(length = 6): string {
  const digits: string[] = [];
  const limit = 250; // largest multiple of 10 <= 255 for unbiased rejection sampling
  while (digits.length < length) {
    const buf = crypto.getRandomValues(new Uint8Array(length * 2));
    for (const byte of buf) {
      if (byte < limit) {
        digits.push(String(byte % 10));
        if (digits.length === length) break;
      }
    }
  }
  return digits.join("");
}

function generateRecoveryCode(length = 8): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 unambiguous chars -> exact divisor of 256
  const buf = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(buf, (b) => alphabet[b & 31]).join("");
}

/**
 * Normalizes phone numbers to Italian E.164 when possible.
 * Preserves international +<cc>... numbers and falls back to digits for legacy short inputs.
 */
export function normalizePhoneE164(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  let cleaned = trimmed.replace(/[^\d+]/g, "");
  if (cleaned.startsWith("00")) {
    cleaned = `+${cleaned.slice(2)}`;
  }
  const hasPlus = cleaned.startsWith("+");
  const digits = cleaned.replace(/\D/g, "");
  if (!digits) return "";
  if (hasPlus) {
    return `+${digits}`;
  }
  // Italian mobile without country code (10 digits starting with 3)
  if (/^3\d{9}$/.test(digits)) {
    return `+39${digits}`;
  }
  // Italian mobile with 39 without '+'
  if (/^393\d{9}$/.test(digits)) {
    return `+${digits}`;
  }
  // Italian landline without country code (6-11 digits starting with 0)
  if (/^0\d{5,10}$/.test(digits)) {
    return `+39${digits}`;
  }
  // Italian landline with 39 without '+'
  if (/^390\d{5,10}$/.test(digits)) {
    return `+${digits}`;
  }
  return digits;
}

export function isValidPhoneE164(normalized: string): boolean {
  return PHONE_E164_REGEX.test(normalized);
}

export function phonesMatch(a: string, b: string): boolean {
  const na = normalizePhoneE164(a).replace(/\D/g, "");
  const nb = normalizePhoneE164(b).replace(/\D/g, "");
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 9 && nb.length >= 9) {
    return na.endsWith(nb) || nb.endsWith(na);
  }
  return false;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateEmail(raw: string): string {
  const email = normalizeEmail(raw);
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    throw new AuthError("Inserisci un indirizzo email valido.", 400);
  }
  return email;
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsername(raw: string): string {
  const username = normalizeUsername(raw);
  if (
    username.length < 3 ||
    username.length > 30 ||
    !USERNAME_REGEX.test(username) ||
    username.includes("..")
  ) {
    throw new AuthError(
      "Username non valido: usa 3-30 caratteri minuscoli (lettere, numeri, '.', '_' o '-'), senza iniziare/finire con simboli o doppi punti.",
      400
    );
  }
  if (RESERVED_USERNAMES.has(username)) {
    throw new AuthError("Questo username è riservato e non può essere utilizzato.", 400);
  }
  return username;
}

export function validatePasswordStrength(password: string): void {
  if (
    typeof password !== "string" ||
    password.length < PASSWORD_MIN_LENGTH ||
    password.length > PASSWORD_MAX_LENGTH
  ) {
    throw new AuthError(
      `La password deve contenere tra ${PASSWORD_MIN_LENGTH} e ${PASSWORD_MAX_LENGTH} caratteri.`,
      400
    );
  }
}

export function validatePhone(raw: string): string {
  const normalized = normalizePhoneE164(raw);
  if (!isValidPhoneE164(normalized)) {
    throw new AuthError(
      "Numero di telefono non valido. Usa un formato valido (es. +39 333 123 4567).",
      400
    );
  }
  return normalized;
}

function slugifyDeterministic(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_{2,}/g, "_");
}

function stableShortTag(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 6).padStart(4, "0");
}

export function deriveDeterministicUsername(
  seed: { name?: string; email?: string; phone?: string; id: string },
  taken: Set<string>
): string {
  const nameSlug = seed.name ? slugifyDeterministic(seed.name) : "";
  const emailLocal = seed.email ? slugifyDeterministic(seed.email.split("@")[0] ?? "") : "";
  const phoneDigits = (seed.phone ?? "").replace(/\D/g, "");

  let base = "";
  if (nameSlug.length >= 3) {
    base = nameSlug;
  } else if (emailLocal.length >= 3) {
    base = emailLocal;
  } else if (phoneDigits.length >= 4) {
    base = `user_${phoneDigits.slice(-4)}`;
  } else {
    base = `user_${stableShortTag(seed.id)}`;
  }

  base = base.slice(0, 24).replace(/^[._-]+|[._-]+$/g, "");
  if (base.length < 3) {
    base = `user_${stableShortTag(seed.id)}`;
  }
  if (RESERVED_USERNAMES.has(base)) {
    base = `${base.slice(0, 20)}_acc`;
  }

  let candidate = base;
  let suffix = 2;
  while (taken.has(candidate) || !USERNAME_REGEX.test(candidate)) {
    const suffixStr = `_${suffix}`;
    candidate = `${base.slice(0, 30 - suffixStr.length).replace(/[._-]+$/, "")}${suffixStr}`;
    suffix += 1;
  }
  taken.add(candidate);
  return candidate;
}

export function publicUser(user: OnlineUser): PublicUser {
  const role: AccountRole = user.role === "client" ? "client" : "manager";
  const username =
    user.username?.trim().toLowerCase() ||
    user.user_metadata?.username?.trim().toLowerCase() ||
    slugifyDeterministic(user.user_metadata?.full_name || user.email || user.id) ||
    "user";
  const phone = user.phone || (user.user_metadata?.phone ? normalizePhoneE164(user.user_metadata.phone) : undefined);
  const phoneVerified = Boolean(user.phoneVerified ?? user.user_metadata?.phone_verified ?? false);
  const hasPassword = Boolean(user.hasPassword ?? (user.passwordHash && user.salt));
  const fullName = user.user_metadata?.full_name?.trim() || username;

  return {
    id: user.id,
    role,
    email: user.email || "",
    username,
    phone,
    phoneVerified,
    phoneVerifiedAt: user.phoneVerifiedAt,
    hasPassword,
    accountBlocked: Boolean(user.accountBlocked),
    accountBlockedAt: user.accountBlockedAt,
    user_metadata: {
      full_name: fullName,
      username,
      role,
      preferred_language: user.user_metadata?.preferred_language || "it",
      phone,
      phone_verified: phoneVerified,
      avatar_url: user.user_metadata?.avatar_url,
    },
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

function needsMigration(user: OnlineUser): boolean {
  if (!user.username || !user.role || typeof user.phoneVerified !== "boolean") return true;
  if (user.phone && user.phone !== normalizePhoneE164(user.phone)) return true;
  if (!user.user_metadata?.username) return true;
  return false;
}

const migratedDbCache = new WeakSet<object>();

/**
 * Lazy, idempotent migration unifying existing auth_users and shared_accounts in D1
 * without dropping existing records or invalidating existing sessions.
 */
export async function ensureAccountsMigrated(force = false): Promise<void> {
  const db = await getDb();
  if (!force) {
    if (migratedDbCache.has(db)) {
      return;
    }
    const meta = await getRecord<{ version: number }>(COLLECTION_META, MIGRATION_META_ID);
    if (meta?.version === 1) {
      migratedDbCache.add(db);
      return;
    }
  }

  const [rawUsers, rawShared, rawProfiles] = await Promise.all([
    listRecords<OnlineUser>(COLLECTION_USERS),
    listRecords<UnifiedSharedAccount>(COLLECTION_SHARED_ACCOUNTS),
    listRecords<Record<string, unknown>>(COLLECTION_PROFILES),
  ]);

  const usersSorted = [...rawUsers].sort((a, b) => {
    const c = String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""));
    return c !== 0 ? c : String(a.id).localeCompare(String(b.id));
  });
  const sharedSorted = [...rawShared].sort((a, b) => {
    const c = String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? ""));
    return c !== 0 ? c : String(a.id).localeCompare(String(b.id));
  });

  const takenUsernames = new Set<string>();
  for (const u of usersSorted) {
    if (u.username && USERNAME_REGEX.test(u.username.trim().toLowerCase())) {
      takenUsernames.add(u.username.trim().toLowerCase());
    }
  }

  const migratedUsers: OnlineUser[] = [];
  const linkedSharedIds = new Set<string>();
  const sharedById = new Map<string, UnifiedSharedAccount>(
    sharedSorted.map((s) => [s.id, { ...s }])
  );
  const profilesById = new Map<string, Record<string, unknown>>(
    rawProfiles.map((p) => [String(p.id), { ...p }])
  );

  // 1. Migrate existing auth_users in deterministic order
  for (const u of usersSorted) {
    const role: AccountRole = u.role === "client" ? "client" : "manager";
    const email = u.email ? normalizeEmail(u.email) : "";
    const existingPhoneRaw = u.phone || u.user_metadata?.phone || "";
    let phone = existingPhoneRaw ? normalizePhoneE164(existingPhoneRaw) : "";

    // Find matching shared account to enrich missing phone/avatar and link
    const matchedShared = sharedSorted.find((s) => {
      if (s.authUserId === u.id || s.id === u.id) return true;
      if (email && s.email && normalizeEmail(s.email) === email) return true;
      if (phone && s.phone && phonesMatch(s.phone, phone)) return true;
      return false;
    });

    if (!phone && matchedShared?.phone) {
      phone = normalizePhoneE164(matchedShared.phone);
    }

    let username = u.username?.trim().toLowerCase() ?? "";
    if (!username || !USERNAME_REGEX.test(username)) {
      username = deriveDeterministicUsername(
        {
          name: u.user_metadata?.full_name || matchedShared?.name,
          email,
          phone,
          id: u.id,
        },
        takenUsernames
      );
    }

    const phoneVerified = Boolean(u.phoneVerified ?? u.user_metadata?.phone_verified ?? false);
    const hasPassword = Boolean(u.hasPassword ?? (u.passwordHash && u.salt));
    const avatarUrl = u.user_metadata?.avatar_url || matchedShared?.avatarUrl;
    const fullName =
      u.user_metadata?.full_name?.trim() || matchedShared?.name?.trim() || username;

    const updatedUser: OnlineUser = {
      ...u,
      role,
      email,
      username,
      phone: phone || undefined,
      rawPhone: u.rawPhone || existingPhoneRaw || matchedShared?.rawPhone || phone || undefined,
      phoneVerified,
      hasPassword,
      passwordIterations: u.passwordIterations ?? (hasPassword ? PBKDF2_ITERATIONS : undefined),
      accountBlocked: Boolean(u.accountBlocked),
      user_metadata: {
        ...u.user_metadata,
        full_name: fullName,
        username,
        role,
        preferred_language: u.user_metadata?.preferred_language || "it",
        phone: phone || undefined,
        phone_verified: phoneVerified,
        avatar_url: avatarUrl,
      },
    };

    migratedUsers.push(updatedUser);
    await putRecord(COLLECTION_USERS, updatedUser.id, updatedUser, updatedUser.created_at, updatedUser.id);

    if (email) {
      await claimUniqueKey(COLLECTION_UNIQUE_EMAIL, email, updatedUser.id);
    }
    await claimUniqueKey(COLLECTION_UNIQUE_USERNAME, username, updatedUser.id);
    if (phone) {
      await claimUniqueKey(COLLECTION_UNIQUE_PHONE, phone, updatedUser.id);
    }

    if (matchedShared) {
      linkedSharedIds.add(matchedShared.id);
      const nextShared: UnifiedSharedAccount = {
        ...matchedShared,
        authUserId: updatedUser.id,
        role: updatedUser.role ?? matchedShared.role,
        name: matchedShared.name || fullName,
        username,
        email: email || matchedShared.email,
        phone: phone || normalizePhoneE164(matchedShared.phone),
        rawPhone: matchedShared.rawPhone || phone || matchedShared.phone,
        phoneVerified,
        avatarUrl,
      };
      sharedById.set(matchedShared.id, nextShared);
      await putRecord(
        COLLECTION_SHARED_ACCOUNTS,
        nextShared.id,
        nextShared,
        nextShared.createdAt,
        updatedUser.id
      );
    } else if (phone) {
      const createdShared: UnifiedSharedAccount = {
        id: updatedUser.id,
        authUserId: updatedUser.id,
        role,
        name: fullName,
        username,
        email: email || undefined,
        phone,
        rawPhone: updatedUser.rawPhone || phone,
        phoneVerified,
        avatarUrl,
        createdAt: updatedUser.created_at,
      };
      sharedById.set(createdShared.id, createdShared);
      linkedSharedIds.add(createdShared.id);
      await putRecord(
        COLLECTION_SHARED_ACCOUNTS,
        createdShared.id,
        createdShared,
        createdShared.createdAt,
        updatedUser.id
      );
    }

    const existingProfile = profilesById.get(updatedUser.id);
    if (existingProfile) {
      const nextProfile: Record<string, unknown> = {
        ...existingProfile,
        email: email || existingProfile.email,
        username,
        role,
        phone: phone || existingProfile.phone || null,
        phone_verified: phoneVerified,
      };
      await putRecord(
        COLLECTION_PROFILES,
        updatedUser.id,
        nextProfile,
        String(existingProfile.created_at ?? updatedUser.created_at),
        updatedUser.id
      );
    }
  }

  // 2. Migrate remaining shared_accounts (e.g. legacy Chat clients like Muse)
  for (const s of sharedSorted) {
    if (linkedSharedIds.has(s.id)) continue;

    const normalizedPhone = normalizePhoneE164(s.phone || s.rawPhone || "");
    const email = s.email ? normalizeEmail(s.email) : "";

    // Check if matches an already migrated user by phone or email
    const matchedUser = migratedUsers.find((u) => {
      if (s.authUserId && u.id === s.authUserId) return true;
      if (email && u.email && u.email === email) return true;
      if (normalizedPhone && u.phone && phonesMatch(u.phone, normalizedPhone)) return true;
      return false;
    });

    if (matchedUser) {
      const nextShared: UnifiedSharedAccount = {
        ...s,
        authUserId: matchedUser.id,
        username: matchedUser.username,
        email: matchedUser.email || s.email,
        phone: normalizedPhone || s.phone,
        phoneVerified: Boolean(matchedUser.phoneVerified),
      };
      sharedById.set(s.id, nextShared);
      await putRecord(
        COLLECTION_SHARED_ACCOUNTS,
        nextShared.id,
        nextShared,
        nextShared.createdAt,
        matchedUser.id
      );
      continue;
    }

    const role: AccountRole = s.role === "manager" ? "manager" : "client";
    const username = deriveDeterministicUsername(
      {
        name: s.name,
        email,
        phone: normalizedPhone,
        id: s.id,
      },
      takenUsernames
    );

    const createdUser: OnlineUser = {
      id: s.id,
      role,
      email,
      username,
      phone: normalizedPhone || undefined,
      rawPhone: s.rawPhone || s.phone || undefined,
      phoneVerified: false,
      passwordHash: "",
      salt: "",
      hasPassword: false,
      accountBlocked: false,
      user_metadata: {
        full_name: s.name?.trim() || username,
        username,
        role,
        preferred_language: "it",
        phone: normalizedPhone || undefined,
        phone_verified: false,
        avatar_url: s.avatarUrl,
      },
      created_at: s.createdAt || new Date().toISOString(),
      migrated_from_shared_id: s.id,
    };

    migratedUsers.push(createdUser);
    await putRecord(
      COLLECTION_USERS,
      createdUser.id,
      createdUser,
      createdUser.created_at,
      createdUser.id
    );

    if (email) {
      await claimUniqueKey(COLLECTION_UNIQUE_EMAIL, email, createdUser.id);
    }
    await claimUniqueKey(COLLECTION_UNIQUE_USERNAME, username, createdUser.id);
    if (normalizedPhone) {
      await claimUniqueKey(COLLECTION_UNIQUE_PHONE, normalizedPhone, createdUser.id);
    }

    const nextShared: UnifiedSharedAccount = {
      ...s,
      authUserId: createdUser.id,
      username,
      phone: normalizedPhone || s.phone,
      phoneVerified: false,
    };
    sharedById.set(s.id, nextShared);
    await putRecord(
      COLLECTION_SHARED_ACCOUNTS,
      nextShared.id,
      nextShared,
      nextShared.createdAt,
      createdUser.id
    );
  }

  await putRecord(COLLECTION_META, MIGRATION_META_ID, {
    version: 1,
    migratedAt: new Date().toISOString(),
  });
  migratedDbCache.add(db);
}

async function listAllUsersMigrated(): Promise<OnlineUser[]> {
  await ensureAccountsMigrated();
  const users = await listRecords<OnlineUser>(COLLECTION_USERS);
  if (users.some(needsMigration)) {
    await ensureAccountsMigrated(true);
    return listRecords<OnlineUser>(COLLECTION_USERS);
  }
  return users;
}

async function findUserByIdentifier(identifierRaw: string): Promise<OnlineUser | null> {
  const identifier = identifierRaw.trim().toLowerCase();
  if (!identifier) return null;
  const users = await listAllUsersMigrated();
  if (identifier.includes("@")) {
    return users.find((u) => u.email && normalizeEmail(u.email) === identifier) ?? null;
  }
  return (
    users.find(
      (u) =>
        (u.username && u.username.toLowerCase() === identifier) ||
        (u.user_metadata?.username && u.user_metadata.username.toLowerCase() === identifier)
    ) ??
    users.find((u) => u.email && normalizeEmail(u.email) === identifier) ??
    null
  );
}

async function findUserByEmailOrPhone(contactRaw: string): Promise<OnlineUser | null> {
  const trimmed = contactRaw.trim();
  if (!trimmed) return null;
  const users = await listAllUsersMigrated();
  if (trimmed.includes("@")) {
    const email = normalizeEmail(trimmed);
    return users.find((u) => u.email && normalizeEmail(u.email) === email) ?? null;
  }
  const normalizedPhone = normalizePhoneE164(trimmed);
  if (!normalizedPhone) return null;
  return (
    users.find((u) => {
      const uPhone = u.phone || u.user_metadata?.phone || "";
      return uPhone ? phonesMatch(uPhone, normalizedPhone) : false;
    }) ?? null
  );
}

async function syncUserToSharedAndProfile(user: OnlineUser): Promise<void> {
  const pub = publicUser(user);
  const nowIso = new Date().toISOString();

  // Sync shared_accounts if phone is set
  if (pub.phone) {
    const allShared = await listRecords<UnifiedSharedAccount>(COLLECTION_SHARED_ACCOUNTS);
    const matched = allShared.find(
      (s) =>
        s.authUserId === user.id ||
        s.id === user.id ||
        (s.phone && phonesMatch(s.phone, pub.phone!))
    );
    if (matched && matched.authUserId && matched.authUserId !== user.id) {
      throw new AuthError("Questo numero di telefono è già associato a un altro account.", 409);
    }
    const nextShared: UnifiedSharedAccount = matched
      ? {
          ...matched,
          authUserId: user.id,
          role: pub.role,
          name: pub.user_metadata.full_name,
          username: pub.username,
          email: pub.email || matched.email,
          phone: pub.phone,
          rawPhone: user.rawPhone || pub.phone,
          phoneVerified: pub.phoneVerified,
          avatarUrl: pub.user_metadata.avatar_url ?? matched.avatarUrl,
          lastSeenAt: matched.lastSeenAt ?? nowIso,
        }
      : {
          id: user.id,
          authUserId: user.id,
          role: pub.role,
          name: pub.user_metadata.full_name,
          username: pub.username,
          email: pub.email || undefined,
          phone: pub.phone,
          rawPhone: user.rawPhone || pub.phone,
          phoneVerified: pub.phoneVerified,
          avatarUrl: pub.user_metadata.avatar_url,
          createdAt: user.created_at,
          lastSeenAt: nowIso,
        };

    await putRecord(
      COLLECTION_SHARED_ACCOUNTS,
      nextShared.id,
      nextShared,
      nextShared.createdAt,
      user.id
    );
  }

  // Sync app_profiles for managers (or existing profile rows)
  const existingProfile = await getRecord<Record<string, unknown>>(COLLECTION_PROFILES, user.id);
  if (existingProfile || pub.role === "manager") {
    const nextProfile = {
      id: user.id,
      subscription_status: "trialing",
      trial_ends_at: new Date(Date.now() + 14 * 86400000).toISOString(),
      created_at: user.created_at,
      ...(existingProfile ?? {}),
      email: pub.email,
      username: pub.username,
      role: pub.role,
      full_name: pub.user_metadata.full_name,
      preferred_language: pub.user_metadata.preferred_language,
      phone: pub.phone ?? null,
      phone_verified: pub.phoneVerified,
      updated_at: nowIso,
    };
    await putRecord(
      COLLECTION_PROFILES,
      user.id,
      nextProfile,
      String(nextProfile.created_at ?? user.created_at),
      user.id
    );
  }
}

export async function createUnifiedAccount(input: {
  email: string;
  password: string;
  username?: string;
  fullName?: string;
  phone?: string;
  role?: AccountRole;
  preferredLanguage?: string;
}): Promise<OnlineUser> {
  await ensureAccountsMigrated();

  const role: AccountRole = input.role === "client" ? "client" : "manager";
  const email = validateEmail(input.email ?? "");
  validatePasswordStrength(input.password ?? "");

  const fullNameInput = (input.fullName ?? "").trim();
  const usernameInput = (input.username ?? "").trim();
  if (!usernameInput && !fullNameInput) {
    throw new AuthError("Inserisci uno username o un nome profilo.", 400);
  }

  let phone: string | undefined;
  const rawPhone = (input.phone ?? "").trim();
  if (rawPhone) {
    phone = validatePhone(rawPhone);
  } else if (role === "client") {
    throw new AuthError("Il numero di telefono è obbligatorio.", 400);
  }

  const users = await listAllUsersMigrated();
  const sharedAccounts = await listRecords<UnifiedSharedAccount>(COLLECTION_SHARED_ACCOUNTS);

  const takenUsernames = new Set(
    users.map((u) => (u.username ?? "").toLowerCase()).filter(Boolean)
  );
  const username = usernameInput
    ? validateUsername(usernameInput)
    : deriveDeterministicUsername(
        { name: fullNameInput, email, phone, id: email },
        takenUsernames
      );

  // Pre-checks before atomic reservation
  if (users.some((u) => u.email && normalizeEmail(u.email) === email)) {
    throw new AuthError("Esiste già un account registrato con questa email.", 409);
  }
  if (users.some((u) => (u.username ?? "").toLowerCase() === username)) {
    throw new AuthError("Questo username è già in uso.", 409);
  }
  if (phone) {
    const phoneUsedInUsers = users.some((u) => {
      const p = u.phone || u.user_metadata?.phone || "";
      return p ? phonesMatch(p, phone!) : false;
    });
    const phoneUsedInShared = sharedAccounts.some(
      (s) => s.phone && phonesMatch(s.phone, phone!)
    );
    if (phoneUsedInUsers || phoneUsedInShared) {
      throw new AuthError(
        "Questo numero di telefono è già associato a un altro account.",
        409
      );
    }
  }

  const accountId = crypto.randomUUID();
  const claimedKeys: Array<{ collection: string; key: string }> = [];

  try {
    const emailClaim = await claimUniqueKey(COLLECTION_UNIQUE_EMAIL, email, accountId);
    if (!emailClaim.ok) {
      throw new AuthError("Esiste già un account registrato con questa email.", 409);
    }
    claimedKeys.push({ collection: COLLECTION_UNIQUE_EMAIL, key: email });

    const usernameClaim = await claimUniqueKey(
      COLLECTION_UNIQUE_USERNAME,
      username,
      accountId
    );
    if (!usernameClaim.ok) {
      throw new AuthError("Questo username è già in uso.", 409);
    }
    claimedKeys.push({ collection: COLLECTION_UNIQUE_USERNAME, key: username });

    if (phone) {
      const phoneClaim = await claimUniqueKey(COLLECTION_UNIQUE_PHONE, phone, accountId);
      if (!phoneClaim.ok) {
        throw new AuthError(
          "Questo numero di telefono è già associato a un altro account.",
          409
        );
      }
      claimedKeys.push({ collection: COLLECTION_UNIQUE_PHONE, key: phone });
    }

    const salt = randomHex(16);
    const passwordHash = await hashPassword(input.password, salt, PBKDF2_ITERATIONS);
    const nowIso = new Date().toISOString();
    const displayName = fullNameInput || username;
    const preferredLanguage = input.preferredLanguage === "en" ? "en" : "it";

    const user: OnlineUser = {
      id: accountId,
      role,
      email,
      username,
      phone,
      rawPhone: rawPhone || phone,
      phoneVerified: false,
      passwordHash,
      salt,
      passwordIterations: PBKDF2_ITERATIONS,
      hasPassword: true,
      accountBlocked: false,
      user_metadata: {
        full_name: displayName,
        username,
        role,
        preferred_language: preferredLanguage,
        phone,
        phone_verified: false,
      },
      created_at: nowIso,
      updated_at: nowIso,
    };

    await putRecord(COLLECTION_USERS, user.id, user, user.created_at, user.id);
    await syncUserToSharedAndProfile(user);
    return user;
  } catch (err) {
    // Roll back any unique keys claimed during a failed/raced registration
    await Promise.all(
      claimedKeys.map((c) => deleteUniqueKeyIfOwned(c.collection, c.key, accountId))
    );
    throw err;
  }
}

async function checkRateLimit(
  action: string,
  subject: string,
  opts: { maxRequests: number; windowMs: number; cooldownMs?: number; nowMs?: number }
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const now = opts.nowMs ?? Date.now();
  const keyHash = await sha256Hex(`${action}:${subject.trim().toLowerCase()}`);
  const id = `${action}:${keyHash.slice(0, 32)}`;
  const existing = await getRecord<RateLimitRecord>(COLLECTION_RATE_LIMITS, id);
  const active = (existing?.timestamps ?? []).filter((ts) => now - ts < opts.windowMs);

  if (opts.cooldownMs && active.length > 0) {
    const last = active[active.length - 1];
    const diff = now - last;
    if (diff < opts.cooldownMs) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((opts.cooldownMs - diff) / 1000)),
      };
    }
  }

  if (active.length >= opts.maxRequests) {
    const oldest = active[0];
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + opts.windowMs - now) / 1000)),
    };
  }

  active.push(now);
  await putRecord(
    COLLECTION_RATE_LIMITS,
    id,
    {
      key: id,
      timestamps: active,
      updatedAt: new Date(now).toISOString(),
    } satisfies RateLimitRecord,
    new Date(now).toISOString()
  );
  return { allowed: true, retryAfterSeconds: 0 };
}

async function resolveAppBaseUrl(
  role: AccountRole,
  explicitAppUrl?: string
): Promise<string> {
  const explicit = (explicitAppUrl ?? "").trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const envUrl = ((await getRuntimeEnvVar("NEXT_PUBLIC_APP_URL")) ?? "").trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  return role === "client"
    ? "https://ok-client-chat.danielepomeridiano.workers.dev"
    : "https://ok-client-manager.danielepomeridiano.workers.dev";
}

function providerLabel(provider: EmailProviderName): string {
  if (provider === "brevo") return "Brevo API";
  if (provider === "gmail_smtp") return "Gmail SMTP";
  if (provider === "resend") return "Resend API";
  return "Outbox D1";
}

async function recordOutbox(
  entry: Omit<AuthOutboxEntry, "id" | "createdAt" | "lastAttemptAt" | "retryCount"> & {
    retryCount?: number;
    lastAttemptAt?: string;
  },
  nowMs?: number
): Promise<AuthOutboxEntry> {
  const nowIso = new Date(nowMs ?? Date.now()).toISOString();
  const full: AuthOutboxEntry = {
    id: `outbox-${nowMs ?? Date.now()}-${randomHex(6)}`,
    ...entry,
    retryCount: entry.retryCount ?? 0,
    lastAttemptAt: entry.lastAttemptAt ?? nowIso,
    createdAt: nowIso,
  };
  await putRecord(COLLECTION_OUTBOX, full.id, full, full.createdAt, full.userId ?? null);
  return full;
}

export async function sendWelcomeEmailForUser(
  userInput: OnlineUser | PublicUser,
  opts?: { appUrl?: string; nowMs?: number }
): Promise<WelcomeEmailOutcome> {
  const pub =
    "passwordHash" in userInput ? publicUser(userInput) : userInput;
  const now = opts?.nowMs ?? Date.now();
  const baseUrl = await resolveAppBaseUrl(pub.role, opts?.appUrl);
  const template = buildWelcomeEmailTemplate({
    fullName: pub.user_metadata.full_name || pub.username,
    username: pub.username,
    email: pub.email,
    role: pub.role,
    appUrl: baseUrl,
  });

  if (!pub.email) {
    const entry = await recordOutbox(
      {
        kind: "welcome",
        userId: pub.id,
        from: DEFAULT_EMAIL_FROM,
        replyTo: DEFAULT_EMAIL_REPLY_TO,
        targetPhone: pub.phone,
        subject: template.subject,
        status: "queued_no_provider",
        provider: "none",
        channel: "outbox_pending",
        retryable: false,
        reason: "Account senza indirizzo email associato",
      },
      now
    );
    return {
      sent: false,
      status: entry.status,
      provider: entry.provider,
      channel: entry.channel,
      from: entry.from,
      replyTo: entry.replyTo,
      emailProviderConfigured: false,
      outboxId: entry.id,
      reason: entry.reason,
    };
  }

  let sendRes: Awaited<ReturnType<typeof sendTransactionalEmail>>;
  try {
    sendRes = await sendTransactionalEmail({
      to: pub.email,
      toName: pub.user_metadata.full_name || pub.username,
      subject: template.subject,
      html: template.html,
      text: template.text,
    });
  } catch (err) {
    sendRes = {
      sent: false,
      configured: false,
      provider: "none",
      channel: "outbox_pending",
      from: DEFAULT_EMAIL_FROM,
      replyTo: DEFAULT_EMAIL_REPLY_TO,
      error: err instanceof Error ? err.message : "Errore imprevisto invio email benvenuto",
    };
  }

  const status: AuthOutboxEntry["status"] = sendRes.sent
    ? "sent"
    : sendRes.configured
      ? "failed"
      : "queued_no_provider";
  const reason = sendRes.sent
    ? `Email di benvenuto inviata da ${sendRes.from} via ${providerLabel(sendRes.provider)}`
    : sendRes.configured
      ? sendRes.error || `Invio email di benvenuto fallito via ${providerLabel(sendRes.provider)}`
      : "Nessun provider email configurato (BREVO_API_KEY / GMAIL_SMTP_APP_PASSWORD): registrata in outbox D1 per invio successivo";

  const entry = await recordOutbox(
    {
      kind: "welcome",
      userId: pub.id,
      from: sendRes.from,
      replyTo: sendRes.replyTo,
      targetEmail: pub.email,
      targetPhone: pub.phone,
      subject: template.subject,
      status,
      provider: sendRes.provider,
      channel: sendRes.channel,
      retryable: !sendRes.sent,
      messageId: sendRes.messageId,
      retryPayload: !sendRes.sent
        ? {
            role: pub.role,
            fullName: pub.user_metadata.full_name || pub.username,
            username: pub.username,
            email: pub.email,
            appUrl: baseUrl,
          }
        : undefined,
      reason,
    },
    now
  );

  return {
    sent: sendRes.sent,
    status,
    provider: sendRes.provider,
    channel: sendRes.channel,
    from: sendRes.from,
    replyTo: sendRes.replyTo,
    emailProviderConfigured: sendRes.configured,
    outboxId: entry.id,
    reason,
  };
}

export async function listAuthOutboxEntries(limit = 50): Promise<AuthOutboxEntry[]> {
  const all = await listRecords<AuthOutboxEntry>(COLLECTION_OUTBOX);
  return all
    .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))
    .slice(0, Math.max(1, Math.min(limit, 200)));
}

export async function retryPendingOutboxEmails(opts?: {
  limit?: number;
  nowMs?: number;
}): Promise<{
  emailProviderConfigured: boolean;
  provider: EmailProviderName;
  attempted: number;
  sent: number;
  failed: number;
}> {
  const providerStatus = await getEmailProviderStatus();
  if (!providerStatus.configured) {
    return {
      emailProviderConfigured: false,
      provider: "none",
      attempted: 0,
      sent: 0,
      failed: 0,
    };
  }

  const now = opts?.nowMs ?? Date.now();
  const nowIso = new Date(now).toISOString();
  const maxItems = Math.max(1, Math.min(opts?.limit ?? 20, 50));
  const all = await listRecords<AuthOutboxEntry>(COLLECTION_OUTBOX);
  const candidates = all
    .filter(
      (item) =>
        item.retryable &&
        item.status !== "sent" &&
        (item.kind === "welcome" || item.kind === "username_recovery") &&
        Boolean(item.targetEmail) &&
        Boolean(item.retryPayload?.username)
    )
    .slice(0, maxItems);

  let attempted = 0;
  let sent = 0;
  let failed = 0;

  for (const item of candidates) {
    attempted += 1;
    const payload = item.retryPayload!;
    const role: AccountRole = payload.role === "client" ? "client" : "manager";
    const baseUrl = await resolveAppBaseUrl(role, payload.appUrl);
    const tpl =
      item.kind === "welcome"
        ? buildWelcomeEmailTemplate({
            fullName: payload.fullName || payload.username || "Utente",
            username: payload.username!,
            email: payload.email || item.targetEmail!,
            role,
            appUrl: baseUrl,
          })
        : buildUsernameRecoveryEmailTemplate({
            fullName: payload.fullName || payload.username || "Utente",
            username: payload.username!,
            email: payload.email || item.targetEmail!,
            role,
            loginUrl: role === "manager" ? `${baseUrl}/login` : baseUrl,
          });

    const sendRes = await sendTransactionalEmail({
      to: item.targetEmail!,
      toName: payload.fullName || payload.username,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
    });

    const nextEntry: AuthOutboxEntry = {
      ...item,
      from: sendRes.from,
      replyTo: sendRes.replyTo,
      subject: tpl.subject,
      status: sendRes.sent ? "sent" : "failed",
      provider: sendRes.provider,
      channel: sendRes.channel,
      retryable: !sendRes.sent,
      retryCount: (item.retryCount ?? 0) + 1,
      lastAttemptAt: nowIso,
      messageId: sendRes.messageId ?? item.messageId,
      retryPayload: sendRes.sent ? undefined : item.retryPayload,
      reason: sendRes.sent
        ? `Retry riuscito da ${sendRes.from} via ${providerLabel(sendRes.provider)}`
        : sendRes.error || `Retry fallito via ${providerLabel(sendRes.provider)}`,
    };
    await putRecord(
      COLLECTION_OUTBOX,
      nextEntry.id,
      nextEntry,
      nextEntry.createdAt,
      nextEntry.userId ?? null
    );
    if (sendRes.sent) sent += 1;
    else failed += 1;
  }

  return {
    emailProviderConfigured: true,
    provider: providerStatus.provider,
    attempted,
    sent,
    failed,
  };
}

async function notifyPrimaryManagerAccountBlocked(
  blockedUser: OnlineUser,
  meta: { blockedAt: string; lockedUntil: string; reason: string; lockLevel: number },
  nowMs?: number
): Promise<ManagerSecurityNotification> {
  const users = await listAllUsersMigrated();
  const daniele = users.find(
    (u) =>
      (u.email && normalizeEmail(u.email) === PRIMARY_MANAGER_EMAIL) ||
      (u.phone && phonesMatch(u.phone, PRIMARY_MANAGER_PHONE))
  );

  const pubBlocked = publicUser(blockedUser);
  const template = buildAccountBlockedAlertTemplate({
    username: pubBlocked.username,
    email: pubBlocked.email,
    role: pubBlocked.role,
    blockedAt: meta.blockedAt,
    reason: meta.reason,
  });
  const emailResult = await sendTransactionalEmail({
    to: PRIMARY_MANAGER_EMAIL,
    subject: template.subject,
    html: template.html,
    text: template.text,
  });

  const deliveryChannel: ManagerSecurityNotification["deliveryChannel"] =
    emailResult.sent ? "in_app_d1_and_email" : "in_app_d1_only";

  const notification: ManagerSecurityNotification = {
    id: `secnotif-${nowMs ?? Date.now()}-${randomHex(6)}`,
    type: "account_blocked",
    recipientUserId: daniele?.id,
    recipientEmail: PRIMARY_MANAGER_EMAIL,
    recipientPhone: PRIMARY_MANAGER_PHONE,
    blockedAccountId: pubBlocked.id,
    blockedUsername: pubBlocked.username,
    blockedEmail: pubBlocked.email,
    blockedPhone: pubBlocked.phone,
    blockedRole: pubBlocked.role,
    blockedAt: meta.blockedAt,
    lockedUntil: meta.lockedUntil,
    lockLevel: meta.lockLevel,
    reason: meta.reason,
    deliveryChannel,
    emailSent: emailResult.sent,
    read: false,
    createdAt: meta.blockedAt,
  };

  await putRecord(
    COLLECTION_MANAGER_NOTIFICATIONS,
    notification.id,
    notification,
    notification.createdAt,
    daniele?.id ?? PRIMARY_MANAGER_EMAIL
  );

  await recordOutbox(
    {
      kind: "account_blocked_alert",
      userId: daniele?.id,
      from: emailResult.from,
      replyTo: emailResult.replyTo,
      targetEmail: PRIMARY_MANAGER_EMAIL,
      targetPhone: PRIMARY_MANAGER_PHONE,
      subject: template.subject,
      status: emailResult.sent
        ? "sent"
        : emailResult.configured
          ? "failed"
          : "queued_no_provider",
      provider: emailResult.provider,
      channel: emailResult.channel,
      retryable: false,
      messageId: emailResult.messageId,
      reason: emailResult.sent
        ? `Notifica email inviata da ${emailResult.from} via ${providerLabel(emailResult.provider)}`
        : emailResult.configured
          ? emailResult.error || `Invio email fallito via ${providerLabel(emailResult.provider)}`
          : "Nessun provider email configurato: notificato solo in-app su D1",
    },
    nowMs
  );

  return notification;
}

async function getLockoutKey(user: OnlineUser | null, identifierRaw: string): Promise<string> {
  if (user) return `user:${user.id}`;
  const hash = await sha256Hex(identifierRaw.trim().toLowerCase());
  return `ident:${hash.slice(0, 32)}`;
}

function emptyLockoutState(key: string, userId?: string, nowIso?: string): LockoutState {
  return {
    key,
    userId,
    failedAttempts: 0,
    lockLevel: 0,
    lockedUntil: null,
    accountBlocked: false,
    lastFailedAttemptAt: null,
    lastSuccessfulLoginAt: null,
    cleanSince: null,
    updatedAt: nowIso ?? new Date().toISOString(),
  };
}

export async function authenticateWithLockout(input: {
  identifier: string;
  password: string;
  expectedRole?: AccountRole;
  nowMs?: number;
}): Promise<LoginResult> {
  await ensureAccountsMigrated();

  const now = input.nowMs ?? Date.now();
  const nowIso = new Date(now).toISOString();
  const identifier = (input.identifier ?? "").trim();
  const password = input.password ?? "";

  if (!identifier || !password) {
    return {
      ok: false,
      status: 400,
      error: "Inserisci email o username e password.",
      attemptsRemaining: LOCKOUT_MAX_ATTEMPTS,
      lockedUntil: null,
      lockSecondsRemaining: 0,
      lockLevel: 0,
      accountBlocked: false,
    };
  }

  const user = await findUserByIdentifier(identifier);
  const lockoutKey = await getLockoutKey(user, identifier);
  const state =
    (await getRecord<LockoutState>(COLLECTION_LOCKOUTS, lockoutKey)) ??
    emptyLockoutState(lockoutKey, user?.id, nowIso);

  const lockedUntilMs = state.lockedUntil ? Date.parse(state.lockedUntil) : 0;
  const isAccountBlocked = Boolean(state.accountBlocked || user?.accountBlocked);

  // 1. Permanent block (Level 5) refuses even correct password until password recovery
  if (isAccountBlocked) {
    const lockSecondsRemaining =
      lockedUntilMs > now ? Math.ceil((lockedUntilMs - now) / 1000) : 0;
    return {
      ok: false,
      status: 423,
      error:
        "Account bloccato per troppi tentativi falliti. Completa il recupero password per sbloccarlo.",
      attemptsRemaining: 0,
      lockedUntil: state.lockedUntil,
      lockSecondsRemaining,
      lockLevel: Math.max(state.lockLevel, LOCKOUT_DURATIONS_SECONDS.length),
      accountBlocked: true,
    };
  }

  // 2. Active timed lockout refuses even correct password until timer expires
  if (lockedUntilMs > now) {
    const lockSecondsRemaining = Math.ceil((lockedUntilMs - now) / 1000);
    return {
      ok: false,
      status: 429,
      error: "Troppi tentativi falliti. Account temporaneamente bloccato.",
      attemptsRemaining: 0,
      lockedUntil: state.lockedUntil,
      lockSecondsRemaining,
      lockLevel: state.lockLevel,
      accountBlocked: false,
    };
  }

  // 3. Verify password using PBKDF2 + constant-time comparison
  let passwordValid = false;
  if (user && user.passwordHash && user.salt) {
    const derived = await hashPassword(
      password,
      user.salt,
      user.passwordIterations ?? PBKDF2_ITERATIONS
    );
    passwordValid = constantTimeEqualHex(derived, user.passwordHash);
  }

  if (!user || !passwordValid) {
    const nextFailedAttempts = state.failedAttempts + 1;
    if (nextFailedAttempts >= LOCKOUT_MAX_ATTEMPTS) {
      const nextLevel = Math.min(state.lockLevel + 1, LOCKOUT_DURATIONS_SECONDS.length);
      const durationSeconds = LOCKOUT_DURATIONS_SECONDS[nextLevel - 1];
      const lockedUntilIso = new Date(now + durationSeconds * 1000).toISOString();
      const finalBlock = nextLevel >= LOCKOUT_DURATIONS_SECONDS.length;

      const nextState: LockoutState = {
        ...state,
        userId: user?.id ?? state.userId,
        failedAttempts: 0,
        lockLevel: nextLevel,
        lockedUntil: lockedUntilIso,
        accountBlocked: finalBlock,
        lastFailedAttemptAt: nowIso,
        cleanSince: null,
        updatedAt: nowIso,
      };
      await putRecord(COLLECTION_LOCKOUTS, lockoutKey, nextState, nowIso, user?.id ?? null);

      if (finalBlock && user) {
        const reason = `Blocco automatico dopo 5 cicli di password errate (livello ${nextLevel})`;
        const blockedUser: OnlineUser = {
          ...user,
          accountBlocked: true,
          accountBlockedAt: nowIso,
          accountBlockedReason: reason,
          updated_at: nowIso,
        };
        await putRecord(
          COLLECTION_USERS,
          blockedUser.id,
          blockedUser,
          blockedUser.created_at,
          blockedUser.id
        );
        await revokeOtherSessions(blockedUser.id);
        await notifyPrimaryManagerAccountBlocked(
          blockedUser,
          {
            blockedAt: nowIso,
            lockedUntil: lockedUntilIso,
            reason,
            lockLevel: nextLevel,
          },
          now
        );
      }

      return {
        ok: false,
        status: finalBlock ? 423 : 429,
        error: finalBlock
          ? "Account bloccato per sicurezza dopo ripetuti tentativi falliti. Usa il recupero password per sbloccarlo."
          : "Troppi tentativi falliti. Account temporaneamente bloccato.",
        attemptsRemaining: 0,
        lockedUntil: lockedUntilIso,
        lockSecondsRemaining: durationSeconds,
        lockLevel: nextLevel,
        accountBlocked: finalBlock,
      };
    }

    const attemptsRemaining = LOCKOUT_MAX_ATTEMPTS - nextFailedAttempts;
    const nextState: LockoutState = {
      ...state,
      userId: user?.id ?? state.userId,
      failedAttempts: nextFailedAttempts,
      lockedUntil: null,
      accountBlocked: false,
      lastFailedAttemptAt: nowIso,
      cleanSince: null,
      updatedAt: nowIso,
    };
    await putRecord(COLLECTION_LOCKOUTS, lockoutKey, nextState, nowIso, user?.id ?? null);

    return {
      ok: false,
      status: 401,
      error: "Credenziali non valide.",
      attemptsRemaining,
      lockedUntil: null,
      lockSecondsRemaining: 0,
      lockLevel: state.lockLevel,
      accountBlocked: false,
    };
  }

  // 4. Password is valid: reset consecutive failed attempts.
  // Escalation lockLevel resets ONLY after a clean 24h period without failed attempts
  // followed by a successful login (or immediately upon password recovery).
  const lastFailMs = state.lastFailedAttemptAt ? Date.parse(state.lastFailedAttemptAt) : 0;
  const cleanPeriodElapsed =
    state.lockLevel > 0 && (!lastFailMs || now - lastFailMs >= LOCKOUT_CLEAN_RESET_MS);
  const nextLockLevel = cleanPeriodElapsed ? 0 : state.lockLevel;

  const clearedState: LockoutState = {
    ...state,
    userId: user.id,
    failedAttempts: 0,
    lockLevel: nextLockLevel,
    lockedUntil: null,
    accountBlocked: false,
    lastSuccessfulLoginAt: nowIso,
    cleanSince: state.cleanSince ?? nowIso,
    updatedAt: nowIso,
  };
  await putRecord(COLLECTION_LOCKOUTS, lockoutKey, clearedState, nowIso, user.id);

  const pub = publicUser(user);
  if (input.expectedRole && pub.role !== input.expectedRole) {
    return {
      ok: false,
      status: 403,
      error:
        pub.role === "manager"
          ? "Questo account è un account Manager: accedi da Ok Client Manager."
          : "Questo account è un account Cliente: accedi da Ok Client Chat.",
      attemptsRemaining: LOCKOUT_MAX_ATTEMPTS,
      lockedUntil: null,
      lockSecondsRemaining: 0,
      lockLevel: nextLockLevel,
      accountBlocked: false,
    };
  }

  return {
    ok: true,
    status: 200,
    user: pub,
  };
}

export async function createSession(
  userId: string,
  app: "manager" | "chat" = "manager"
): Promise<string> {
  const token = randomHex(32);
  const now = Date.now();
  const session: SessionRecord = {
    id: token,
    user_id: userId,
    app,
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + SESSION_TTL_MS).toISOString(),
  };
  await putRecord(COLLECTION_SESSIONS, token, session, session.created_at, userId);
  return token;
}

export async function getRawUserFromSession(
  token?: string | null
): Promise<OnlineUser | null> {
  if (!token) return null;
  await ensureAccountsMigrated();
  const session = await getRecord<SessionRecord>(COLLECTION_SESSIONS, token);
  if (!session || Date.parse(session.expires_at) < Date.now()) return null;
  let user = await getRecord<OnlineUser>(COLLECTION_USERS, session.user_id);
  if (!user) return null;
  if (needsMigration(user)) {
    await ensureAccountsMigrated(true);
    user = await getRecord<OnlineUser>(COLLECTION_USERS, session.user_id);
  }
  if (!user || user.accountBlocked) return null;
  return user;
}

export async function userFromSession(token?: string | null): Promise<PublicUser | null> {
  const user = await getRawUserFromSession(token);
  return user ? publicUser(user) : null;
}

export async function deleteSession(token?: string | null): Promise<void> {
  if (token) await deleteRecord(COLLECTION_SESSIONS, token);
}

export async function revokeOtherSessions(
  userId: string,
  keepToken?: string | null
): Promise<number> {
  const sessions = await listRecordsWithIds<SessionRecord>(COLLECTION_SESSIONS);
  let revoked = 0;
  for (const row of sessions) {
    if (row.data.user_id === userId && row.id !== keepToken) {
      await deleteRecord(COLLECTION_SESSIONS, row.id);
      revoked += 1;
    }
  }
  return revoked;
}

export async function createBiometricToken(
  userId: string,
  app: "manager" | "chat",
  deviceLabel = "Android Biometric"
): Promise<{ token: string; expiresAt: string }> {
  const rawToken = randomHex(32);
  const tokenHash = await sha256Hex(rawToken);
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const expiresAt = new Date(now + BIOMETRIC_TOKEN_TTL_MS).toISOString();
  const cleanLabel =
    typeof deviceLabel === "string" && deviceLabel.trim()
      ? deviceLabel.trim().slice(0, 80)
      : "Android Biometric";
  const record: BiometricTokenRecord = {
    id: tokenHash,
    user_id: userId,
    app,
    device_label: cleanLabel,
    created_at: nowIso,
    last_used_at: nowIso,
    expires_at: expiresAt,
  };
  await putRecord(COLLECTION_BIOMETRIC_TOKENS, tokenHash, record, nowIso, userId);
  return { token: rawToken, expiresAt };
}

export async function authenticateBiometricToken(input: {
  token: string;
  app: "manager" | "chat";
}): Promise<{
  ok: boolean;
  status: number;
  user?: PublicUser;
  error?: string;
  revoked?: boolean;
  accountBlocked?: boolean;
}> {
  await ensureAccountsMigrated();

  const rawToken = typeof input.token === "string" ? input.token.trim() : "";
  if (rawToken.length < 32 || !/^[0-9a-fA-F]+$/.test(rawToken)) {
    return {
      ok: false,
      status: 401,
      revoked: true,
      error: "Sessione biometrica non valida. Accedi con le tue credenziali.",
    };
  }

  const tokenHash = await sha256Hex(rawToken);
  const record = await getRecord<BiometricTokenRecord>(
    COLLECTION_BIOMETRIC_TOKENS,
    tokenHash
  );
  if (!record || record.app !== input.app) {
    return {
      ok: false,
      status: 401,
      revoked: true,
      error: "Sessione biometrica scaduta o revocata. Accedi con le tue credenziali.",
    };
  }

  const now = Date.now();
  if (Date.parse(record.expires_at) < now) {
    await deleteRecord(COLLECTION_BIOMETRIC_TOKENS, tokenHash);
    return {
      ok: false,
      status: 401,
      revoked: true,
      error: "Sessione biometrica scaduta. Accedi con le tue credenziali.",
    };
  }

  let user = await getRecord<OnlineUser>(COLLECTION_USERS, record.user_id);
  if (user && needsMigration(user)) {
    await ensureAccountsMigrated(true);
    user = await getRecord<OnlineUser>(COLLECTION_USERS, record.user_id);
  }
  if (!user) {
    await deleteRecord(COLLECTION_BIOMETRIC_TOKENS, tokenHash);
    return {
      ok: false,
      status: 401,
      revoked: true,
      error: "Account non trovato. Accedi con le tue credenziali.",
    };
  }

  const lockoutState = await getRecord<LockoutState>(
    COLLECTION_LOCKOUTS,
    `user:${user.id}`
  );
  const lockedUntilMs = lockoutState?.lockedUntil
    ? Date.parse(lockoutState.lockedUntil)
    : 0;
  if (user.accountBlocked || lockoutState?.accountBlocked) {
    return {
      ok: false,
      status: 423,
      accountBlocked: true,
      error:
        "Account bloccato per sicurezza. Completa il recupero password per sbloccarlo.",
    };
  }
  if (lockedUntilMs > now) {
    return {
      ok: false,
      status: 429,
      error: "Account temporaneamente bloccato per troppi tentativi falliti.",
    };
  }

  const pub = publicUser(user);
  const expectedRole: AccountRole = input.app === "chat" ? "client" : "manager";
  if (pub.role !== expectedRole) {
    return {
      ok: false,
      status: 403,
      revoked: true,
      error:
        pub.role === "manager"
          ? "Questo account è un account Manager: accedi da Ok Client Manager."
          : "Questo account è un account Cliente: accedi da Ok Client Chat.",
    };
  }

  const nowIso = new Date(now).toISOString();
  const refreshed: BiometricTokenRecord = {
    ...record,
    last_used_at: nowIso,
    expires_at: new Date(now + BIOMETRIC_TOKEN_TTL_MS).toISOString(),
  };
  await putRecord(
    COLLECTION_BIOMETRIC_TOKENS,
    tokenHash,
    refreshed,
    record.created_at,
    user.id
  );

  return { ok: true, status: 200, user: pub };
}

export async function revokeBiometricToken(rawToken?: string | null): Promise<void> {
  const clean = typeof rawToken === "string" ? rawToken.trim() : "";
  if (clean.length < 32) return;
  const tokenHash = await sha256Hex(clean);
  await deleteRecord(COLLECTION_BIOMETRIC_TOKENS, tokenHash);
}

export async function revokeUserBiometricTokens(
  userId: string,
  app?: "manager" | "chat"
): Promise<number> {
  const rows = await listRecordsWithIds<BiometricTokenRecord>(
    COLLECTION_BIOMETRIC_TOKENS
  );
  let revoked = 0;
  for (const row of rows) {
    if (row.data.user_id === userId && (!app || row.data.app === app)) {
      await deleteRecord(COLLECTION_BIOMETRIC_TOKENS, row.id);
      revoked += 1;
    }
  }
  return revoked;
}

export async function changeAuthenticatedCredentials(
  sessionToken: string,
  input: {
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
    email?: string;
    username?: string;
    phone?: string;
    fullName?: string;
    preferredLanguage?: "it" | "en";
  }
): Promise<{ user: PublicUser; sessionsRevoked: number }> {
  const user = await getRawUserFromSession(sessionToken);
  if (!user) {
    throw new AuthError("Non autenticato.", 401);
  }

  const users = await listAllUsersMigrated();
  const sharedAccounts = await listRecords<UnifiedSharedAccount>(COLLECTION_SHARED_ACCOUNTS);

  const wantsPasswordChange =
    input.newPassword !== undefined || input.confirmPassword !== undefined;
  let nextPasswordHash = user.passwordHash;
  let nextSalt = user.salt;
  let nextIterations = user.passwordIterations ?? PBKDF2_ITERATIONS;
  let nextHasPassword = Boolean(user.hasPassword ?? (user.passwordHash && user.salt));

  if (wantsPasswordChange) {
    const newPassword = input.newPassword ?? "";
    const confirmPassword = input.confirmPassword ?? "";
    validatePasswordStrength(newPassword);
    if (newPassword !== confirmPassword) {
      throw new AuthError("La nuova password e la conferma non coincidono.", 400);
    }
    if (nextHasPassword) {
      const currentPassword = input.currentPassword ?? "";
      if (!currentPassword) {
        throw new AuthError("Inserisci la password attuale per continuare.", 400);
      }
      const currentHash = await hashPassword(
        currentPassword,
        user.salt,
        user.passwordIterations ?? PBKDF2_ITERATIONS
      );
      if (!constantTimeEqualHex(currentHash, user.passwordHash)) {
        throw new AuthError("La password attuale non è corretta.", 400);
      }
      if (currentPassword === newPassword) {
        throw new AuthError(
          "La nuova password deve essere diversa da quella attuale.",
          400
        );
      }
    }
    nextSalt = randomHex(16);
    nextIterations = PBKDF2_ITERATIONS;
    nextPasswordHash = await hashPassword(newPassword, nextSalt, nextIterations);
    nextHasPassword = true;
  }

  const oldEmail = user.email ? normalizeEmail(user.email) : "";
  const oldUsername = (user.username ?? "").toLowerCase();
  const oldPhone = user.phone ? normalizePhoneE164(user.phone) : "";

  const nextEmail = input.email !== undefined ? validateEmail(input.email) : oldEmail;
  const nextUsername =
    input.username !== undefined ? validateUsername(input.username) : oldUsername;
  const nextPhone = input.phone !== undefined ? validatePhone(input.phone) : oldPhone;

  const emailChanged = nextEmail !== oldEmail;
  const usernameChanged = nextUsername !== oldUsername;
  const phoneChanged = nextPhone !== oldPhone;

  if (emailChanged) {
    if (users.some((u) => u.id !== user.id && u.email && normalizeEmail(u.email) === nextEmail)) {
      throw new AuthError("Questa email è già associata a un altro account.", 409);
    }
  }
  if (usernameChanged) {
    if (users.some((u) => u.id !== user.id && (u.username ?? "").toLowerCase() === nextUsername)) {
      throw new AuthError("Questo username è già in uso da un altro account.", 409);
    }
  }
  if (phoneChanged) {
    const usedInUsers = users.some((u) => {
      if (u.id === user.id) return false;
      const p = u.phone || u.user_metadata?.phone || "";
      return p ? phonesMatch(p, nextPhone) : false;
    });
    const usedInShared = sharedAccounts.some(
      (s) =>
        s.authUserId !== user.id &&
        s.id !== user.id &&
        s.phone &&
        phonesMatch(s.phone, nextPhone)
    );
    if (usedInUsers || usedInShared) {
      throw new AuthError(
        "Questo numero di telefono è già associato a un altro account.",
        409
      );
    }
  }

  const newlyClaimed: Array<{ collection: string; key: string }> = [];
  try {
    if (emailChanged && nextEmail) {
      const claim = await claimUniqueKey(COLLECTION_UNIQUE_EMAIL, nextEmail, user.id);
      if (!claim.ok) {
        throw new AuthError("Questa email è già associata a un altro account.", 409);
      }
      newlyClaimed.push({ collection: COLLECTION_UNIQUE_EMAIL, key: nextEmail });
    }
    if (usernameChanged && nextUsername) {
      const claim = await claimUniqueKey(COLLECTION_UNIQUE_USERNAME, nextUsername, user.id);
      if (!claim.ok) {
        throw new AuthError("Questo username è già in uso da un altro account.", 409);
      }
      newlyClaimed.push({ collection: COLLECTION_UNIQUE_USERNAME, key: nextUsername });
    }
    if (phoneChanged && nextPhone) {
      const claim = await claimUniqueKey(COLLECTION_UNIQUE_PHONE, nextPhone, user.id);
      if (!claim.ok) {
        throw new AuthError(
          "Questo numero di telefono è già associato a un altro account.",
          409
        );
      }
      newlyClaimed.push({ collection: COLLECTION_UNIQUE_PHONE, key: nextPhone });
    }

    const nowIso = new Date().toISOString();
    const nextPhoneVerified = phoneChanged ? false : Boolean(user.phoneVerified);
    const nextPhoneVerifiedAt = phoneChanged ? undefined : user.phoneVerifiedAt;
    const nextFullName =
      input.fullName !== undefined && input.fullName.trim()
        ? input.fullName.trim()
        : user.user_metadata?.full_name || nextUsername;
    const nextLanguage =
      input.preferredLanguage === "en" || input.preferredLanguage === "it"
        ? input.preferredLanguage
        : user.user_metadata?.preferred_language || "it";

    const updatedUser: OnlineUser = {
      ...user,
      email: nextEmail,
      username: nextUsername,
      phone: nextPhone || undefined,
      rawPhone: input.phone !== undefined ? input.phone.trim() : user.rawPhone,
      phoneVerified: nextPhoneVerified,
      phoneVerifiedAt: nextPhoneVerifiedAt,
      passwordHash: nextPasswordHash,
      salt: nextSalt,
      passwordIterations: nextIterations,
      hasPassword: nextHasPassword,
      user_metadata: {
        ...user.user_metadata,
        full_name: nextFullName,
        username: nextUsername,
        preferred_language: nextLanguage,
        phone: nextPhone || undefined,
        phone_verified: nextPhoneVerified,
      },
      updated_at: nowIso,
    };

    await putRecord(COLLECTION_USERS, updatedUser.id, updatedUser, updatedUser.created_at, updatedUser.id);
    await syncUserToSharedAndProfile(updatedUser);

    if (emailChanged && oldEmail) {
      await deleteUniqueKeyIfOwned(COLLECTION_UNIQUE_EMAIL, oldEmail, user.id);
    }
    if (usernameChanged && oldUsername) {
      await deleteUniqueKeyIfOwned(COLLECTION_UNIQUE_USERNAME, oldUsername, user.id);
    }
    if (phoneChanged && oldPhone) {
      await deleteUniqueKeyIfOwned(COLLECTION_UNIQUE_PHONE, oldPhone, user.id);
    }

    let sessionsRevoked = 0;
    if (wantsPasswordChange) {
      sessionsRevoked = await revokeOtherSessions(updatedUser.id, sessionToken);
      await revokeUserBiometricTokens(updatedUser.id);
    }

    return { user: publicUser(updatedUser), sessionsRevoked };
  } catch (err) {
    await Promise.all(
      newlyClaimed.map((c) => deleteUniqueKeyIfOwned(c.collection, c.key, user.id))
    );
    throw err;
  }
}

/**
 * Allows an existing legacy passwordless client account (e.g. migrated Chat accounts
 * created before email/username/password existed) to set credentials in-place without
 * losing their account ID, phone number, or conversation history.
 * Never permitted on manager accounts, blocked accounts, or accounts that already have a password.
 */
export async function upgradeLegacyPasswordlessClient(input: {
  phone: string;
  email: string;
  username: string;
  newPassword: string;
  confirmPassword: string;
  fullName?: string;
  clientIp?: string;
  nowMs?: number;
}): Promise<{ user: PublicUser }> {
  await ensureAccountsMigrated();

  const now = input.nowMs ?? Date.now();
  const normalizedPhone = validatePhone(input.phone ?? "");
  const email = validateEmail(input.email ?? "");
  const username = validateUsername(input.username ?? "");
  const newPassword = input.newPassword ?? "";
  const confirmPassword = input.confirmPassword ?? "";
  validatePasswordStrength(newPassword);
  if (newPassword !== confirmPassword) {
    throw new AuthError("La nuova password e la conferma non coincidono.", 400);
  }

  const rlSubject = `${normalizedPhone}|${input.clientIp ?? "unknown"}`;
  const rl = await checkRateLimit("legacy_upgrade", rlSubject, {
    maxRequests: 5,
    windowMs: 15 * 60 * 1000,
    nowMs: now,
  });
  if (!rl.allowed) {
    throw new AuthError(
      "Troppi tentativi di configurazione account. Riprova più tardi.",
      429,
      { retryAfterSeconds: rl.retryAfterSeconds }
    );
  }

  let users = await listAllUsersMigrated();
  let target = users.find((u) => {
    const p = u.phone || u.user_metadata?.phone || "";
    return p ? phonesMatch(p, normalizedPhone) : false;
  });

  if (!target) {
    const sharedAccounts = await listRecords<UnifiedSharedAccount>(COLLECTION_SHARED_ACCOUNTS);
    if (sharedAccounts.some((s) => s.phone && phonesMatch(s.phone, normalizedPhone))) {
      await ensureAccountsMigrated(true);
      users = await listRecords<OnlineUser>(COLLECTION_USERS);
      target = users.find((u) => {
        const p = u.phone || u.user_metadata?.phone || "";
        return p ? phonesMatch(p, normalizedPhone) : false;
      });
    }
  }

  if (!target) {
    throw new AuthError(
      "Nessun account precedente trovato con questo numero di telefono. Usa Registrati per creare un nuovo account.",
      404
    );
  }

  if (target.role === "manager") {
    throw new AuthError(
      "Questo numero di telefono è associato a un account Manager.",
      403
    );
  }
  if (target.accountBlocked) {
    throw new AuthError(
      "Account bloccato per sicurezza. Usa il recupero password per sbloccarlo.",
      423
    );
  }
  if (target.hasPassword || (target.passwordHash && target.salt)) {
    throw new AuthError(
      "Questo account ha già una password impostata. Accedi oppure usa Recupera password.",
      409
    );
  }

  const oldEmail = target.email ? normalizeEmail(target.email) : "";
  const oldUsername = (target.username ?? "").toLowerCase();
  const emailChanged = email !== oldEmail;
  const usernameChanged = username !== oldUsername;

  if (emailChanged) {
    if (users.some((u) => u.id !== target!.id && u.email && normalizeEmail(u.email) === email)) {
      throw new AuthError("Questa email è già associata a un altro account.", 409);
    }
  }
  if (usernameChanged) {
    if (users.some((u) => u.id !== target!.id && (u.username ?? "").toLowerCase() === username)) {
      throw new AuthError("Questo username è già in uso da un altro account.", 409);
    }
  }

  const newlyClaimed: Array<{ collection: string; key: string }> = [];
  try {
    if (emailChanged) {
      const claim = await claimUniqueKey(COLLECTION_UNIQUE_EMAIL, email, target.id);
      if (!claim.ok) {
        throw new AuthError("Questa email è già associata a un altro account.", 409);
      }
      newlyClaimed.push({ collection: COLLECTION_UNIQUE_EMAIL, key: email });
    }
    if (usernameChanged) {
      const claim = await claimUniqueKey(COLLECTION_UNIQUE_USERNAME, username, target.id);
      if (!claim.ok) {
        throw new AuthError("Questo username è già in uso da un altro account.", 409);
      }
      newlyClaimed.push({ collection: COLLECTION_UNIQUE_USERNAME, key: username });
    }

    const salt = randomHex(16);
    const passwordHash = await hashPassword(newPassword, salt, PBKDF2_ITERATIONS);
    const nowIso = new Date(now).toISOString();
    const displayName =
      input.fullName?.trim() || target.user_metadata?.full_name?.trim() || username;

    const updatedUser: OnlineUser = {
      ...target,
      role: "client",
      email,
      username,
      phone: target.phone || normalizedPhone,
      rawPhone: target.rawPhone || input.phone.trim() || normalizedPhone,
      passwordHash,
      salt,
      passwordIterations: PBKDF2_ITERATIONS,
      hasPassword: true,
      user_metadata: {
        ...target.user_metadata,
        full_name: displayName,
        username,
        role: "client",
        phone: target.phone || normalizedPhone,
        phone_verified: Boolean(target.phoneVerified),
      },
      updated_at: nowIso,
    };

    await putRecord(
      COLLECTION_USERS,
      updatedUser.id,
      updatedUser,
      updatedUser.created_at,
      updatedUser.id
    );
    await syncUserToSharedAndProfile(updatedUser);

    if (emailChanged && oldEmail) {
      await deleteUniqueKeyIfOwned(COLLECTION_UNIQUE_EMAIL, oldEmail, target.id);
    }
    if (usernameChanged && oldUsername) {
      await deleteUniqueKeyIfOwned(COLLECTION_UNIQUE_USERNAME, oldUsername, target.id);
    }

    return { user: publicUser(updatedUser) };
  } catch (err) {
    await Promise.all(
      newlyClaimed.map((c) => deleteUniqueKeyIfOwned(c.collection, c.key, target!.id))
    );
    throw err;
  }
}

export async function requestPasswordRecovery(input: {
  identifier: string;
  clientIp?: string;
  appUrl?: string;
  nowMs?: number;
}): Promise<{
  ok: true;
  message: string;
  deliveryChannel: EmailDeliveryChannel;
  provider: EmailProviderName;
  from: string;
  emailProviderConfigured: boolean;
}> {
  await ensureAccountsMigrated();

  const now = input.nowMs ?? Date.now();
  const identifier = (input.identifier ?? "").trim();
  if (!identifier) {
    throw new AuthError("Inserisci email o username.", 400);
  }

  const rlSubject = `${identifier.toLowerCase()}|${input.clientIp ?? "unknown"}`;
  const rl = await checkRateLimit("recover_password_req", rlSubject, {
    maxRequests: 3,
    windowMs: 15 * 60 * 1000,
    nowMs: now,
  });
  if (!rl.allowed) {
    throw new AuthError(
      "Troppi tentativi di recupero password. Riprova più tardi.",
      429,
      { retryAfterSeconds: rl.retryAfterSeconds }
    );
  }

  const providerStatus = await getEmailProviderStatus();
  const emailProviderConfigured = providerStatus.configured;
  const deliveryChannel: EmailDeliveryChannel = providerStatus.channel;

  const user = await findUserByIdentifier(identifier);
  if (user) {
    const pub = publicUser(user);
    const code = generateRecoveryCode(8);
    const salt = randomHex(16);
    const codeHash = await hashSecretCode(code, salt);
    const nowIso = new Date(now).toISOString();
    const expiresAt = new Date(now + RECOVERY_TOKEN_TTL_MS).toISOString();

    const tokenRecord: StoredTokenRecord = {
      id: user.id,
      userId: user.id,
      purpose: "password_reset",
      codeHash,
      salt,
      attempts: 0,
      maxAttempts: RECOVERY_TOKEN_MAX_ATTEMPTS,
      createdAt: nowIso,
      expiresAt,
      usedAt: null,
    };
    await putRecord(COLLECTION_RECOVERY_TOKENS, user.id, tokenRecord, nowIso, user.id);

    if (pub.email) {
      const baseUrl = await resolveAppBaseUrl(pub.role, input.appUrl);
      const resetUrl =
        pub.role === "client"
          ? `${baseUrl}/?recover=password&identifier=${encodeURIComponent(
              pub.username || pub.email
            )}&code=${encodeURIComponent(code)}`
          : `${baseUrl}/recover?mode=password&identifier=${encodeURIComponent(
              pub.username || pub.email
            )}&code=${encodeURIComponent(code)}`;

      const template = buildPasswordResetEmailTemplate({
        fullName: pub.user_metadata.full_name || pub.username,
        username: pub.username,
        code,
        expiresMinutes: Math.round(RECOVERY_TOKEN_TTL_MS / 60_000),
        resetUrl,
      });

      const sendRes = await sendTransactionalEmail({
        to: pub.email,
        toName: pub.user_metadata.full_name || pub.username,
        subject: template.subject,
        html: template.html,
        text: template.text,
      });
      await recordOutbox(
        {
          kind: "password_reset",
          userId: pub.id,
          from: sendRes.from,
          replyTo: sendRes.replyTo,
          targetEmail: pub.email,
          subject: template.subject,
          status: sendRes.sent
            ? "sent"
            : sendRes.configured
              ? "failed"
              : "queued_no_provider",
          provider: sendRes.provider,
          channel: sendRes.channel,
          retryable: false,
          messageId: sendRes.messageId,
          reason: sendRes.sent
            ? `Email recupero password inviata da ${sendRes.from} via ${providerLabel(sendRes.provider)}`
            : sendRes.configured
              ? sendRes.error || `Invio recupero password fallito via ${providerLabel(sendRes.provider)}`
              : "Nessun provider email configurato (BREVO_API_KEY / GMAIL_SMTP_APP_PASSWORD): nessun invio email reale effettuato",
        },
        now
      );
    } else {
      await recordOutbox(
        {
          kind: "password_reset",
          userId: pub.id,
          from: providerStatus.sender.from,
          replyTo: providerStatus.sender.replyTo,
          targetPhone: pub.phone,
          subject: "[OkClient] Codice monouso di recupero password",
          status: "queued_no_provider",
          provider: "none",
          channel: "outbox_pending",
          retryable: false,
          reason: "Account senza indirizzo email associato",
        },
        now
      );
    }
  }

  return {
    ok: true,
    message:
      "Se l'account esiste ed è idoneo al recupero, la richiesta è stata presa in carico.",
    deliveryChannel,
    provider: providerStatus.provider,
    from: providerStatus.sender.from,
    emailProviderConfigured,
  };
}

export async function confirmPasswordRecovery(input: {
  identifier: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
  clientIp?: string;
  nowMs?: number;
}): Promise<{ ok: true; message: string }> {
  await ensureAccountsMigrated();

  const now = input.nowMs ?? Date.now();
  const identifier = (input.identifier ?? "").trim();
  const code = (input.code ?? "").trim().toUpperCase();
  const newPassword = input.newPassword ?? "";
  const confirmPassword = input.confirmPassword ?? "";

  if (!identifier || !code) {
    throw new AuthError("Inserisci identificativo e codice di recupero.", 400);
  }
  validatePasswordStrength(newPassword);
  if (newPassword !== confirmPassword) {
    throw new AuthError("La nuova password e la conferma non coincidono.", 400);
  }

  const rlSubject = `${identifier.toLowerCase()}|${input.clientIp ?? "unknown"}`;
  const rl = await checkRateLimit("recover_password_confirm", rlSubject, {
    maxRequests: 10,
    windowMs: 15 * 60 * 1000,
    nowMs: now,
  });
  if (!rl.allowed) {
    throw new AuthError(
      "Troppi tentativi di conferma recupero. Riprova più tardi.",
      429,
      { retryAfterSeconds: rl.retryAfterSeconds }
    );
  }

  const user = await findUserByIdentifier(identifier);
  if (!user) {
    throw new AuthError("Codice di recupero non valido o scaduto.", 400);
  }

  const token = await getRecord<StoredTokenRecord>(COLLECTION_RECOVERY_TOKENS, user.id);
  if (
    !token ||
    token.purpose !== "password_reset" ||
    token.usedAt ||
    Date.parse(token.expiresAt) < now ||
    token.attempts >= token.maxAttempts
  ) {
    throw new AuthError("Codice di recupero non valido o scaduto.", 400);
  }

  const candidateHash = await hashSecretCode(code, token.salt);
  if (!constantTimeEqualHex(candidateHash, token.codeHash)) {
    const nextAttempts = token.attempts + 1;
    await putRecord(
      COLLECTION_RECOVERY_TOKENS,
      user.id,
      { ...token, attempts: nextAttempts },
      token.createdAt,
      user.id
    );
    throw new AuthError("Codice di recupero non valido o scaduto.", 400);
  }

  const nowIso = new Date(now).toISOString();
  await putRecord(
    COLLECTION_RECOVERY_TOKENS,
    user.id,
    { ...token, usedAt: nowIso },
    token.createdAt,
    user.id
  );

  const salt = randomHex(16);
  const passwordHash = await hashPassword(newPassword, salt, PBKDF2_ITERATIONS);
  const updatedUser: OnlineUser = {
    ...user,
    passwordHash,
    salt,
    passwordIterations: PBKDF2_ITERATIONS,
    hasPassword: true,
    accountBlocked: false,
    accountBlockedAt: undefined,
    accountBlockedReason: undefined,
    updated_at: nowIso,
  };
  await putRecord(
    COLLECTION_USERS,
    updatedUser.id,
    updatedUser,
    updatedUser.created_at,
    updatedUser.id
  );

  // Password recovery unlocks account and resets lockout escalation completely
  const lockoutKey = `user:${user.id}`;
  await putRecord(
    COLLECTION_LOCKOUTS,
    lockoutKey,
    {
      key: lockoutKey,
      userId: user.id,
      failedAttempts: 0,
      lockLevel: 0,
      lockedUntil: null,
      accountBlocked: false,
      lastFailedAttemptAt: null,
      lastSuccessfulLoginAt: null,
      cleanSince: nowIso,
      updatedAt: nowIso,
    } satisfies LockoutState,
    nowIso,
    user.id
  );

  await revokeOtherSessions(user.id);
  await revokeUserBiometricTokens(user.id);

  return {
    ok: true,
    message: "Password aggiornata e account sbloccato. Effettua il login.",
  };
}

export async function requestUsernameRecovery(input: {
  contact: string;
  clientIp?: string;
  appUrl?: string;
  nowMs?: number;
}): Promise<{
  ok: true;
  message: string;
  deliveryChannel: EmailDeliveryChannel;
  provider: EmailProviderName;
  from: string;
  emailProviderConfigured: boolean;
}> {
  await ensureAccountsMigrated();

  const now = input.nowMs ?? Date.now();
  const contact = (input.contact ?? "").trim();
  if (!contact) {
    throw new AuthError("Inserisci email o numero di telefono.", 400);
  }

  const rlSubject = `${contact.toLowerCase()}|${input.clientIp ?? "unknown"}`;
  const rl = await checkRateLimit("recover_username", rlSubject, {
    maxRequests: 3,
    windowMs: 15 * 60 * 1000,
    nowMs: now,
  });
  if (!rl.allowed) {
    throw new AuthError("Troppi tentativi di recupero. Riprova più tardi.", 429, {
      retryAfterSeconds: rl.retryAfterSeconds,
    });
  }

  const providerStatus = await getEmailProviderStatus();
  const emailProviderConfigured = providerStatus.configured;
  const deliveryChannel: EmailDeliveryChannel = providerStatus.channel;

  const user = await findUserByEmailOrPhone(contact);
  if (user) {
    const pub = publicUser(user);
    if (pub.email) {
      const baseUrl = await resolveAppBaseUrl(pub.role, input.appUrl);
      const loginUrl = pub.role === "manager" ? `${baseUrl}/login` : baseUrl;
      const template = buildUsernameRecoveryEmailTemplate({
        fullName: pub.user_metadata.full_name || pub.username,
        username: pub.username,
        email: pub.email,
        role: pub.role,
        loginUrl,
      });

      const sendRes = await sendTransactionalEmail({
        to: pub.email,
        toName: pub.user_metadata.full_name || pub.username,
        subject: template.subject,
        html: template.html,
        text: template.text,
      });
      await recordOutbox(
        {
          kind: "username_recovery",
          userId: pub.id,
          from: sendRes.from,
          replyTo: sendRes.replyTo,
          targetEmail: pub.email,
          targetPhone: pub.phone,
          subject: template.subject,
          status: sendRes.sent
            ? "sent"
            : sendRes.configured
              ? "failed"
              : "queued_no_provider",
          provider: sendRes.provider,
          channel: sendRes.channel,
          retryable: !sendRes.sent,
          messageId: sendRes.messageId,
          retryPayload: !sendRes.sent
            ? {
                role: pub.role,
                fullName: pub.user_metadata.full_name || pub.username,
                username: pub.username,
                email: pub.email,
                appUrl: baseUrl,
              }
            : undefined,
          reason: sendRes.sent
            ? `Promemoria username inviato da ${sendRes.from} via ${providerLabel(sendRes.provider)}`
            : sendRes.configured
              ? sendRes.error || `Invio promemoria fallito via ${providerLabel(sendRes.provider)}`
              : "Nessun provider email configurato (BREVO_API_KEY / GMAIL_SMTP_APP_PASSWORD): nessun invio email reale effettuato",
        },
        now
      );
    } else {
      await recordOutbox(
        {
          kind: "username_recovery",
          userId: pub.id,
          from: providerStatus.sender.from,
          replyTo: providerStatus.sender.replyTo,
          targetPhone: pub.phone,
          subject: "[OkClient] Promemoria username del tuo account",
          status: "queued_no_provider",
          provider: "none",
          channel: "outbox_pending",
          retryable: false,
          reason: "Account senza email registrata e nessun provider SMS configurato",
        },
        now
      );
    }
  }

  return {
    ok: true,
    message:
      "Se esiste un account associato ai dati inseriti, la richiesta di recupero è stata presa in carico.",
    deliveryChannel,
    provider: providerStatus.provider,
    from: providerStatus.sender.from,
    emailProviderConfigured,
  };
}

export async function requestPhoneVerification(
  sessionToken: string,
  input?: { phone?: string; nowMs?: number }
): Promise<{
  ok: true;
  phone: string;
  phoneVerified: boolean;
  alreadyVerified?: boolean;
  expiresAt?: string;
  maxAttempts?: number;
  deliveryChannel?: "email" | "outbox_pending";
  provider?: EmailProviderName;
  from?: string;
  smsSent: false;
  emailProviderConfigured: boolean;
  message: string;
}> {
  const user = await getRawUserFromSession(sessionToken);
  if (!user) {
    throw new AuthError("Non autenticato.", 401);
  }

  const now = input?.nowMs ?? Date.now();
  const targetPhone = input?.phone
    ? validatePhone(input.phone)
    : user.phone
      ? normalizePhoneE164(user.phone)
      : "";

  if (!targetPhone || !isValidPhoneE164(targetPhone)) {
    throw new AuthError("Nessun numero di telefono valido associato all'account.", 400);
  }
  if (user.phone && !phonesMatch(user.phone, targetPhone)) {
    throw new AuthError(
      "Aggiorna prima il numero di telefono nelle credenziali dell'account.",
      400
    );
  }

  const providerStatus = await getEmailProviderStatus();
  const emailProviderConfigured = providerStatus.configured;
  if (user.phoneVerified && user.phone && phonesMatch(user.phone, targetPhone)) {
    return {
      ok: true,
      phone: targetPhone,
      phoneVerified: true,
      alreadyVerified: true,
      provider: providerStatus.provider,
      from: providerStatus.sender.from,
      smsSent: false,
      emailProviderConfigured,
      message: "Numero di telefono già verificato.",
    };
  }

  const rl = await checkRateLimit("phone_verify_req", user.id, {
    maxRequests: 3,
    windowMs: 15 * 60 * 1000,
    cooldownMs: 60 * 1000,
    nowMs: now,
  });
  if (!rl.allowed) {
    throw new AuthError(
      "Hai richiesto troppi codici di verifica. Attendi prima di riprovare.",
      429,
      { retryAfterSeconds: rl.retryAfterSeconds }
    );
  }

  const code = generateNumericCode(6);
  const salt = randomHex(16);
  const codeHash = await hashSecretCode(code, salt);
  const nowIso = new Date(now).toISOString();
  const expiresAt = new Date(now + PHONE_CODE_TTL_MS).toISOString();

  const record: StoredTokenRecord = {
    id: user.id,
    userId: user.id,
    purpose: "phone_verification",
    phone: targetPhone,
    codeHash,
    salt,
    attempts: 0,
    maxAttempts: PHONE_CODE_MAX_ATTEMPTS,
    createdAt: nowIso,
    expiresAt,
    usedAt: null,
  };
  await putRecord(COLLECTION_PHONE_VERIFICATIONS, user.id, record, nowIso, user.id);

  let deliveryChannel: "email" | "outbox_pending" = "outbox_pending";
  const pub = publicUser(user);
  const template = buildPhoneVerificationEmailTemplate({
    fullName: pub.user_metadata.full_name || pub.username,
    phone: targetPhone,
    code,
    expiresMinutes: Math.round(PHONE_CODE_TTL_MS / 60_000),
  });

  if (pub.email && emailProviderConfigured) {
    const sendRes = await sendTransactionalEmail({
      to: pub.email,
      toName: pub.user_metadata.full_name || pub.username,
      subject: template.subject,
      html: template.html,
      text: template.text,
    });
    if (sendRes.sent) {
      deliveryChannel = "email";
    }
    await recordOutbox(
      {
        kind: "phone_verification",
        userId: pub.id,
        from: sendRes.from,
        replyTo: sendRes.replyTo,
        targetEmail: pub.email,
        targetPhone,
        subject: template.subject,
        status: sendRes.sent ? "sent" : "failed",
        provider: sendRes.provider,
        channel: sendRes.channel,
        retryable: false,
        messageId: sendRes.messageId,
        reason: sendRes.sent
          ? `Codice verifica telefono inviato via email da ${sendRes.from} (${providerLabel(sendRes.provider)}, nessun provider SMS configurato)`
          : sendRes.error || `Invio codice verifica fallito via ${providerLabel(sendRes.provider)}`,
      },
      now
    );
  } else {
    await recordOutbox(
      {
        kind: "phone_verification",
        userId: pub.id,
        from: providerStatus.sender.from,
        replyTo: providerStatus.sender.replyTo,
        targetEmail: pub.email || undefined,
        targetPhone,
        subject: template.subject,
        status: "queued_no_provider",
        provider: "none",
        channel: "outbox_pending",
        retryable: false,
        reason:
          "Nessun provider SMS configurato e nessun provider email configurato (BREVO_API_KEY / GMAIL_SMTP_APP_PASSWORD)",
      },
      now
    );
  }

  return {
    ok: true,
    phone: targetPhone,
    phoneVerified: false,
    expiresAt,
    maxAttempts: PHONE_CODE_MAX_ATTEMPTS,
    deliveryChannel,
    provider: providerStatus.provider,
    from: providerStatus.sender.from,
    smsSent: false,
    emailProviderConfigured,
    message:
      deliveryChannel === "email"
        ? `Codice di verifica a 6 cifre inviato da ${providerStatus.sender.from} all'email del tuo account (nessun provider SMS configurato).`
        : "Richiesta registrata in outbox D1: nessun provider SMS o email configurato sul server.",
  };
}

export async function confirmPhoneVerification(
  sessionToken: string,
  input: { code: string; nowMs?: number }
): Promise<{
  ok: true;
  phoneVerified: true;
  phoneVerifiedAt: string;
  user: PublicUser;
}> {
  const user = await getRawUserFromSession(sessionToken);
  if (!user) {
    throw new AuthError("Non autenticato.", 401);
  }

  const now = input.nowMs ?? Date.now();
  const code = (input.code ?? "").trim();
  if (!/^\d{6}$/.test(code)) {
    throw new AuthError("Inserisci un codice di verifica valido a 6 cifre.", 400);
  }

  const rl = await checkRateLimit("phone_verify_confirm", user.id, {
    maxRequests: 10,
    windowMs: 15 * 60 * 1000,
    nowMs: now,
  });
  if (!rl.allowed) {
    throw new AuthError(
      "Troppi tentativi di conferma codice. Riprova più tardi.",
      429,
      { retryAfterSeconds: rl.retryAfterSeconds }
    );
  }

  const record = await getRecord<StoredTokenRecord>(
    COLLECTION_PHONE_VERIFICATIONS,
    user.id
  );
  if (
    !record ||
    record.purpose !== "phone_verification" ||
    record.usedAt ||
    Date.parse(record.expiresAt) < now
  ) {
    throw new AuthError("Codice di verifica scaduto o non richiesto.", 400);
  }
  if (!user.phone || !record.phone || !phonesMatch(user.phone, record.phone)) {
    throw new AuthError(
      "Il numero di telefono è cambiato: richiedi un nuovo codice di verifica.",
      400
    );
  }
  if (record.attempts >= record.maxAttempts) {
    throw new AuthError(
      "Numero massimo di tentativi raggiunto. Richiedi un nuovo codice.",
      429,
      { attemptsRemaining: 0 }
    );
  }

  const candidateHash = await hashSecretCode(code, record.salt);
  if (!constantTimeEqualHex(candidateHash, record.codeHash)) {
    const nextAttempts = record.attempts + 1;
    await putRecord(
      COLLECTION_PHONE_VERIFICATIONS,
      user.id,
      { ...record, attempts: nextAttempts },
      record.createdAt,
      user.id
    );
    throw new AuthError("Codice di verifica non valido.", 400, {
      attemptsRemaining: Math.max(0, record.maxAttempts - nextAttempts),
    });
  }

  const nowIso = new Date(now).toISOString();
  await putRecord(
    COLLECTION_PHONE_VERIFICATIONS,
    user.id,
    { ...record, usedAt: nowIso },
    record.createdAt,
    user.id
  );

  const updatedUser: OnlineUser = {
    ...user,
    phoneVerified: true,
    phoneVerifiedAt: nowIso,
    user_metadata: {
      ...user.user_metadata,
      phone_verified: true,
    },
    updated_at: nowIso,
  };
  await putRecord(
    COLLECTION_USERS,
    updatedUser.id,
    updatedUser,
    updatedUser.created_at,
    updatedUser.id
  );
  await syncUserToSharedAndProfile(updatedUser);

  return {
    ok: true,
    phoneVerified: true,
    phoneVerifiedAt: nowIso,
    user: publicUser(updatedUser),
  };
}

export async function createManagerPostReviewNotification(input: {
  ownerUserId: string;
  clientId: string;
  clientName: string;
  postId: string;
  socialPostId?: string;
  postTitle: string;
  platform: string;
  reviewStatus: "approved" | "rejected" | "changes_requested";
  feedback?: string | null;
  recipientPhoneFallback?: string;
}): Promise<ManagerPostReviewNotification | null> {
  if (!input.ownerUserId && !input.recipientPhoneFallback) return null;

  const ownerUser = input.ownerUserId
    ? await getRecord<OnlineUser>(COLLECTION_USERS, input.ownerUserId)
    : null;
  const ownerProfile =
    input.ownerUserId && !ownerUser
      ? await getRecord<{ email?: string; phone?: string }>(
          COLLECTION_PROFILES,
          input.ownerUserId
        )
      : null;

  const recipientEmail =
    ownerUser?.email?.trim() || ownerProfile?.email?.trim() || "";
  const recipientPhone =
    ownerUser?.phone?.trim() ||
    ownerUser?.user_metadata?.phone?.trim() ||
    ownerProfile?.phone?.trim() ||
    input.recipientPhoneFallback?.trim() ||
    "";

  const nowIso = new Date().toISOString();
  const notification: ManagerPostReviewNotification = {
    id: `rev-${crypto.randomUUID()}`,
    type: "post_review",
    recipientUserId: input.ownerUserId,
    recipientEmail,
    recipientPhone,
    clientId: input.clientId,
    clientName: input.clientName.trim() || "Cliente",
    postId: input.postId,
    socialPostId: input.socialPostId,
    postTitle: input.postTitle.trim() || "Post social",
    platform: input.platform || "instagram",
    reviewStatus: input.reviewStatus,
    feedback: input.feedback?.trim() || null,
    read: false,
    createdAt: nowIso,
  };

  await putRecord(
    COLLECTION_MANAGER_NOTIFICATIONS,
    notification.id,
    notification,
    nowIso,
    input.ownerUserId || null
  );

  return notification;
}

export async function listManagerSecurityNotifications(
  sessionToken: string
): Promise<{ notifications: ManagerNotification[]; unreadCount: number }> {
  const user = await getRawUserFromSession(sessionToken);
  if (!user) {
    throw new AuthError("Non autenticato.", 401);
  }
  const pub = publicUser(user);
  if (pub.role !== "manager") {
    throw new AuthError("Accesso riservato ai gestori.", 403);
  }

  const all = await listRecords<ManagerNotification>(
    COLLECTION_MANAGER_NOTIFICATIONS
  );
  const mine = all
    .filter((n) => {
      if (n.type === "post_review") {
        return (
          n.recipientUserId === pub.id ||
          (!n.recipientUserId &&
            Boolean(
              pub.phone &&
                n.recipientPhone &&
                phonesMatch(n.recipientPhone, pub.phone)
            ))
        );
      }
      return (
        n.recipientUserId === pub.id ||
        (pub.email &&
          n.recipientEmail &&
          normalizeEmail(n.recipientEmail) === normalizeEmail(pub.email)) ||
        (pub.phone &&
          n.recipientPhone &&
          phonesMatch(n.recipientPhone, pub.phone))
      );
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    notifications: mine,
    unreadCount: mine.filter((n) => !n.read).length,
  };
}

export async function markManagerSecurityNotificationsRead(
  sessionToken: string,
  input: { id?: string; markAllRead?: boolean }
): Promise<{ ok: true; updated: number }> {
  const user = await getRawUserFromSession(sessionToken);
  if (!user) {
    throw new AuthError("Non autenticato.", 401);
  }
  const pub = publicUser(user);
  if (pub.role !== "manager") {
    throw new AuthError("Accesso riservato ai gestori.", 403);
  }

  const { notifications } = await listManagerSecurityNotifications(sessionToken);
  const nowIso = new Date().toISOString();
  let updated = 0;

  for (const n of notifications) {
    if (n.read) continue;
    if (input.markAllRead || (input.id && n.id === input.id)) {
      await putRecord(
        COLLECTION_MANAGER_NOTIFICATIONS,
        n.id,
        { ...n, read: true, readAt: nowIso },
        n.createdAt,
        n.recipientUserId ?? PRIMARY_MANAGER_EMAIL
      );
      updated += 1;
    }
  }

  return { ok: true, updated };
}

/**
 * Retrocompatible & uniqueness-safe handler for POST /api/messaging/accounts.
 * Enforces cross-role phone uniqueness (409), prevents hijacking password-protected accounts
 * without a valid session, avoids duplicate shared_accounts, and keeps legacy Chat clients working.
 */
export async function upsertMessagingAccount(
  input: {
    id?: string;
    role?: AccountRole;
    name?: string;
    email?: string;
    phone?: string;
    avatarUrl?: string;
    removeAvatar?: boolean;
  },
  sessionUser?: PublicUser | null
): Promise<{ account: UnifiedSharedAccount; created: boolean }> {
  await ensureAccountsMigrated();

  const rawPhone = (input.phone ?? "").trim();
  const normalizedPhone = normalizePhoneE164(rawPhone);
  const name = (input.name ?? "").trim();
  const role: AccountRole = input.role === "manager" ? "manager" : "client";

  if (!normalizedPhone || !name) {
    throw new AuthError("Nome e numero di telefono sono obbligatori.", 400);
  }

  const [users, sharedAccounts] = await Promise.all([
    listAllUsersMigrated(),
    listRecords<UnifiedSharedAccount>(COLLECTION_SHARED_ACCOUNTS),
  ]);

  const phoneOwnerUser = users.find((u) => {
    const p = u.phone || u.user_metadata?.phone || "";
    return p ? phonesMatch(p, normalizedPhone) : false;
  });
  const phoneOwnerShared = sharedAccounts.find(
    (s) => s.phone && phonesMatch(s.phone, normalizedPhone)
  );

  const requestedAvatar =
    typeof input.avatarUrl === "string" && input.avatarUrl.trim()
      ? input.avatarUrl.trim()
      : undefined;
  const nowIso = new Date().toISOString();

  // Case 1: Authenticated session updating own messaging account
  if (sessionUser) {
    const rawUser = await getRecord<OnlineUser>(COLLECTION_USERS, sessionUser.id);
    if (!rawUser) {
      throw new AuthError("Account non trovato.", 404);
    }

    // Check if phone belongs to a DIFFERENT account (manager or client)
    if (phoneOwnerUser && phoneOwnerUser.id !== rawUser.id) {
      throw new AuthError(
        "Questo numero di telefono è già associato a un altro account.",
        409
      );
    }
    if (
      phoneOwnerShared &&
      phoneOwnerShared.authUserId &&
      phoneOwnerShared.authUserId !== rawUser.id
    ) {
      throw new AuthError(
        "Questo numero di telefono è già associato a un altro account.",
        409
      );
    }
    if (
      phoneOwnerShared &&
      !phoneOwnerShared.authUserId &&
      phoneOwnerShared.id !== rawUser.id
    ) {
      throw new AuthError(
        "Questo numero di telefono è già associato a un altro account.",
        409
      );
    }

    const oldPhone = rawUser.phone ? normalizePhoneE164(rawUser.phone) : "";
    const phoneChanged = oldPhone !== normalizedPhone;

    if (phoneChanged) {
      const claim = await claimUniqueKey(
        COLLECTION_UNIQUE_PHONE,
        normalizedPhone,
        rawUser.id
      );
      if (!claim.ok) {
        throw new AuthError(
          "Questo numero di telefono è già associato a un altro account.",
          409
        );
      }
    }

    const nextAvatar = input.removeAvatar
      ? undefined
      : requestedAvatar ?? rawUser.user_metadata?.avatar_url;
    const updatedUser: OnlineUser = {
      ...rawUser,
      phone: normalizedPhone,
      rawPhone,
      phoneVerified: phoneChanged ? false : Boolean(rawUser.phoneVerified),
      phoneVerifiedAt: phoneChanged ? undefined : rawUser.phoneVerifiedAt,
      user_metadata: {
        ...rawUser.user_metadata,
        full_name: name,
        phone: normalizedPhone,
        phone_verified: phoneChanged ? false : Boolean(rawUser.phoneVerified),
        avatar_url: nextAvatar,
      },
      updated_at: nowIso,
    };

    await putRecord(
      COLLECTION_USERS,
      updatedUser.id,
      updatedUser,
      updatedUser.created_at,
      updatedUser.id
    );

    if (phoneChanged && oldPhone) {
      await deleteUniqueKeyIfOwned(COLLECTION_UNIQUE_PHONE, oldPhone, rawUser.id);
    }

    const existingShared =
      sharedAccounts.find((s) => s.authUserId === rawUser.id || s.id === rawUser.id) ??
      phoneOwnerShared;

    const updatedShared: UnifiedSharedAccount = existingShared
      ? {
          ...existingShared,
          authUserId: rawUser.id,
          role: updatedUser.role === "client" ? "client" : "manager",
          name,
          username: updatedUser.username,
          email: updatedUser.email || existingShared.email,
          phone: normalizedPhone,
          rawPhone,
          phoneVerified: Boolean(updatedUser.phoneVerified),
          avatarUrl: input.removeAvatar
            ? undefined
            : requestedAvatar ?? existingShared.avatarUrl,
          lastSeenAt: nowIso,
        }
      : {
          id: rawUser.id,
          authUserId: rawUser.id,
          role: updatedUser.role === "client" ? "client" : "manager",
          name,
          username: updatedUser.username,
          email: updatedUser.email || undefined,
          phone: normalizedPhone,
          rawPhone,
          phoneVerified: Boolean(updatedUser.phoneVerified),
          avatarUrl: input.removeAvatar ? undefined : requestedAvatar,
          createdAt: nowIso,
          lastSeenAt: nowIso,
        };

    await putRecord(
      COLLECTION_SHARED_ACCOUNTS,
      updatedShared.id,
      updatedShared,
      updatedShared.createdAt,
      rawUser.id
    );

    return { account: updatedShared, created: !existingShared };
  }

  // Case 2: Unauthenticated call (e.g. legacy Chat client without credentials yet)
  if (phoneOwnerUser || phoneOwnerShared) {
    const ownerRole: AccountRole =
      (phoneOwnerUser?.role ?? phoneOwnerShared?.role) === "manager"
        ? "manager"
        : "client";
    const ownerId = phoneOwnerUser?.id ?? phoneOwnerShared!.id;

    // Cross-role collision -> 409 Conflict
    if (ownerRole !== role) {
      throw new AuthError(
        "Questo numero di telefono è già associato a un altro account.",
        409
      );
    }

    // Different explicit account id trying to take an already-owned phone -> 409 Conflict
    if (
      input.id &&
      input.id !== ownerId &&
      input.id !== phoneOwnerShared?.id
    ) {
      throw new AuthError(
        "Questo numero di telefono è già associato a un altro account.",
        409
      );
    }

    // Password-protected account cannot be mutated without an authenticated session
    if (phoneOwnerUser && (phoneOwnerUser.hasPassword || (phoneOwnerUser.passwordHash && phoneOwnerUser.salt))) {
      throw new AuthError(
        "Questo account è protetto da password. Accedi con email o username e password.",
        401
      );
    }

    // Legacy passwordless client account (e.g. Muse): update in place, never duplicate
    const existingShared = phoneOwnerShared;
    const updatedShared: UnifiedSharedAccount = existingShared
      ? {
          ...existingShared,
          authUserId: ownerId,
          name,
          username: phoneOwnerUser?.username ?? existingShared.username,
          email: input.email?.trim().toLowerCase() || existingShared.email,
          phone: normalizedPhone,
          rawPhone,
          phoneVerified: Boolean(phoneOwnerUser?.phoneVerified),
          avatarUrl: input.removeAvatar
            ? undefined
            : requestedAvatar ?? existingShared.avatarUrl,
          lastSeenAt: nowIso,
        }
      : {
          id: ownerId,
          authUserId: ownerId,
          role,
          name,
          username: phoneOwnerUser?.username,
          email: input.email?.trim().toLowerCase() || undefined,
          phone: normalizedPhone,
          rawPhone,
          phoneVerified: Boolean(phoneOwnerUser?.phoneVerified),
          avatarUrl: input.removeAvatar ? undefined : requestedAvatar,
          createdAt: phoneOwnerUser?.created_at ?? nowIso,
          lastSeenAt: nowIso,
        };

    await putRecord(
      COLLECTION_SHARED_ACCOUNTS,
      updatedShared.id,
      updatedShared,
      updatedShared.createdAt,
      ownerId
    );

    if (phoneOwnerUser) {
      const syncedUser: OnlineUser = {
        ...phoneOwnerUser,
        phone: normalizedPhone,
        rawPhone,
        user_metadata: {
          ...phoneOwnerUser.user_metadata,
          full_name: name,
          phone: normalizedPhone,
          avatar_url: updatedShared.avatarUrl,
        },
        updated_at: nowIso,
      };
      await putRecord(
        COLLECTION_USERS,
        syncedUser.id,
        syncedUser,
        syncedUser.created_at,
        syncedUser.id
      );
    }

    return { account: updatedShared, created: false };
  }

  // Case 3: Brand new legacy client entry via /api/messaging/accounts (enforce atomic phone uniqueness!)
  if (role === "manager") {
    throw new AuthError(
      "Per creare un account manager è richiesta l'autenticazione.",
      401
    );
  }

  const newId = input.id?.trim() || `${role}-${Date.now()}-${randomHex(4)}`;
  const takenUsernames = new Set(
    users.map((u) => (u.username ?? "").toLowerCase()).filter(Boolean)
  );
  const username = deriveDeterministicUsername(
    { name, email: input.email, phone: normalizedPhone, id: newId },
    takenUsernames
  );

  const phoneClaim = await claimUniqueKey(
    COLLECTION_UNIQUE_PHONE,
    normalizedPhone,
    newId
  );
  if (!phoneClaim.ok) {
    throw new AuthError(
      "Questo numero di telefono è già associato a un altro account.",
      409
    );
  }

  const usernameClaim = await claimUniqueKey(
    COLLECTION_UNIQUE_USERNAME,
    username,
    newId
  );
  if (!usernameClaim.ok) {
    await deleteUniqueKeyIfOwned(COLLECTION_UNIQUE_PHONE, normalizedPhone, newId);
    throw new AuthError("Conflitto durante la creazione dell'account. Riprova.", 409);
  }

  const createdUser: OnlineUser = {
    id: newId,
    role: "client",
    email: input.email?.trim().toLowerCase() || "",
    username,
    phone: normalizedPhone,
    rawPhone,
    phoneVerified: false,
    passwordHash: "",
    salt: "",
    hasPassword: false,
    accountBlocked: false,
    user_metadata: {
      full_name: name,
      username,
      role: "client",
      preferred_language: "it",
      phone: normalizedPhone,
      phone_verified: false,
      avatar_url: input.removeAvatar ? undefined : requestedAvatar,
    },
    created_at: nowIso,
    updated_at: nowIso,
  };

  const createdShared: UnifiedSharedAccount = {
    id: newId,
    authUserId: newId,
    role: "client",
    name,
    username,
    email: createdUser.email || undefined,
    phone: normalizedPhone,
    rawPhone,
    phoneVerified: false,
    avatarUrl: input.removeAvatar ? undefined : requestedAvatar,
    createdAt: nowIso,
    lastSeenAt: nowIso,
  };

  await putRecord(COLLECTION_USERS, createdUser.id, createdUser, createdUser.created_at, createdUser.id);
  await putRecord(
    COLLECTION_SHARED_ACCOUNTS,
    createdShared.id,
    createdShared,
    createdShared.createdAt,
    createdUser.id
  );

  return { account: createdShared, created: true };
}
