import {
  batchDeleteRecords,
  buildDeleteStatement,
  buildPutStatement,
  deleteRecord,
  getCollectionsSummary,
  getDb,
  getRecord,
  listRecords,
  listRecordsWithIds,
  putRecord,
  replaceRecords,
  runBatchStatements,
  type D1Statement,
} from "./cloudDb";
import {
  ensureAccountsMigrated,
  normalizePhoneE164,
  phonesMatch as phonesMatchUnified,
} from "./accountSecurity";

export interface SharedAccount {
  id: string;
  authUserId?: string;
  role: "manager" | "client";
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

export interface SharedAttachment {
  id?: string;
  name: string;
  mimeType: string;
  size: number;
  url?: string;
  dataUrl?: string;
}

export interface SharedReplyRef {
  messageId: string;
  senderName: string;
  fromPhone: string;
  preview: string;
}

export type SocialPlatform =
  | "instagram"
  | "tiktok"
  | "linkedin"
  | "facebook"
  | "x";

export type PostAspectRatio = "1:1" | "4:5" | "9:16" | "16:9";

export type PostStatus = "bozza" | "pronto" | "inviato";

export type PostReviewStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "changes_requested";

export interface PostApprovalComment {
  id: string;
  fromPhone: string;
  senderName: string;
  role: "manager" | "client";
  text: string;
  createdAt: string;
}

export interface SharedPostApproval {
  enabled: boolean;
  managerPhone: string;
  clientPhone: string;
  status: PostReviewStatus;
  comments: PostApprovalComment[];
  decidedAt?: string;
}

export interface SharedPostPreview {
  id: string;
  title: string;
  caption: string;
  tags: string[];
  platform: SocialPlatform;
  aspectRatio: PostAspectRatio;
  imageUrl?: string;
  imageName?: string;
  imageMimeType?: string;
  imageSize?: number;
  cta?: string;
  link?: string;
  location?: string;
  scheduledAt?: string;
  notes?: string;
  status?: PostStatus;
  approval?: SharedPostApproval;
}

export interface SharedMessage {
  id: string;
  fromPhone: string;
  toPhone: string;
  senderRole: "manager" | "client";
  senderName: string;
  text: string;
  attachment?: SharedAttachment;
  attachments?: SharedAttachment[];
  postPreview?: SharedPostPreview;
  replyTo?: SharedReplyRef;
  createdAt: string;
  timeLabel: string;
  editedAt?: string;
  pinned?: boolean;
  pinnedAt?: string;
  readAt?: string;
  deletedForPhones?: string[];
}

export interface SharedContactAlias {
  ownerPhone: string;
  contactPhone: string;
  customName: string;
}

export interface SharedReadCursor {
  ownerPhone: string;
  peerPhone: string;
  lastReadAt: string;
}

export type LiveActivityKind = "typing" | "recording";

export interface SharedLiveActivity {
  fromPhone: string;
  toPhone: string;
  kind: LiveActivityKind;
  updatedAt: string;
}

export interface SharedDb {
  accounts: SharedAccount[];
  messages: SharedMessage[];
  aliases: SharedContactAlias[];
  readCursors: SharedReadCursor[];
}

const ACTIVITY_TTL_MS = 8000;
const SYNC_META_COLLECTION = "sync_meta";
const MESSAGING_REV_ID = "messaging_rev";
const MESSAGING_STAMP_COLLECTIONS = [
  "shared_accounts",
  "shared_messages",
  "shared_aliases",
  "shared_read_cursors",
  "shared_live_activity",
  SYNC_META_COLLECTION,
];

export const UPLOADS_DIR = "";
export function ensureUploadsDir(): void {}

export function normalizePhone(raw: string): string {
  return normalizePhoneE164(raw);
}

export function phonesMatch(a: string, b: string): boolean {
  return phonesMatchUnified(a, b);
}

function buildBumpMessagingRevStatement(
  db: Awaited<ReturnType<typeof getDb>>
): D1Statement {
  const rev = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return buildPutStatement(db, {
    collection: SYNC_META_COLLECTION,
    id: MESSAGING_REV_ID,
    data: { rev },
    sortKey: MESSAGING_REV_ID,
  });
}

export async function getMessagingSyncStamp(): Promise<{
  etag: string | null;
  hasLiveActivity: boolean;
}> {
  await ensureAccountsMigrated();
  const rows = await getCollectionsSummary(MESSAGING_STAMP_COLLECTIONS);
  let hasLiveActivity = false;
  const parts: string[] = [];
  for (const row of rows) {
    if (row.collection === "shared_live_activity" && Number(row.cnt) > 0) {
      hasLiveActivity = true;
    }
    parts.push(`${row.collection}:${row.cnt}:${row.max_upd ?? ""}:${row.total_len}`);
  }
  if (hasLiveActivity) {
    return { etag: null, hasLiveActivity: true };
  }
  const stamp = parts.join("|") || "empty";
  // Compact deterministic FNV-1a + length hash for concise HTTP ETag
  let h1 = 2166136261;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < stamp.length; i += 1) {
    const c = stamp.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 16777619);
    h2 ^= c + i;
    h2 = Math.imul(h2, 16777619);
  }
  const etag = `W/"m-${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}-${stamp.length}"`;
  return { etag, hasLiveActivity: false };
}

async function enrichAccountsWithUsernames(
  accounts: SharedAccount[]
): Promise<SharedAccount[]> {
  if (!accounts.some((acc) => !acc.username || !acc.username.trim())) {
    return accounts;
  }
  const authUsers = await listRecords<{
    id: string;
    username?: string;
    role?: "manager" | "client";
    phone?: string;
    user_metadata?: {
      username?: string;
      role?: "manager" | "client";
      phone?: string;
    };
  }>("auth_users");

  return accounts.map((acc) => {
    if (acc.username && acc.username.trim()) return acc;
    const matched = authUsers.find(
      (u) =>
        (acc.authUserId && u.id === acc.authUserId) ||
        u.id === acc.id ||
        ((u.phone || u.user_metadata?.phone) &&
          phonesMatch(u.phone || u.user_metadata?.phone || "", acc.phone))
    );
    const resolvedUsername =
      matched?.username?.trim().toLowerCase() ||
      matched?.user_metadata?.username?.trim().toLowerCase() ||
      undefined;
    const resolvedRole =
      acc.role || matched?.role || matched?.user_metadata?.role || "client";
    if (!resolvedUsername && resolvedRole === acc.role) return acc;
    return {
      ...acc,
      username: resolvedUsername ?? acc.username,
      role: resolvedRole,
    };
  });
}

export async function readSharedAccounts(): Promise<SharedAccount[]> {
  await ensureAccountsMigrated();
  const accounts = await listRecords<SharedAccount>("shared_accounts");
  return enrichAccountsWithUsernames(accounts);
}

export async function readSharedMessages(): Promise<SharedMessage[]> {
  return listRecords<SharedMessage>("shared_messages");
}

export async function getSharedMessageById(
  id: string
): Promise<SharedMessage | null> {
  return getRecord<SharedMessage>("shared_messages", id);
}

export async function getSharedMessagesByIds(
  ids: string[]
): Promise<SharedMessage[]> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return [];
  const results = await Promise.all(
    unique.map((id) => getRecord<SharedMessage>("shared_messages", id))
  );
  return results.filter((m): m is SharedMessage => m !== null);
}

export async function readSharedDb(): Promise<SharedDb> {
  await ensureAccountsMigrated();
  const [rawAccounts, messages, aliases, readCursors] = await Promise.all([
    listRecords<SharedAccount>("shared_accounts"),
    listRecords<SharedMessage>("shared_messages"),
    listRecords<SharedContactAlias>("shared_aliases"),
    listRecords<SharedReadCursor>("shared_read_cursors"),
  ]);
  const accounts = await enrichAccountsWithUsernames(rawAccounts);
  return { accounts, messages, aliases, readCursors };
}

export async function writeSharedDb(db: SharedDb): Promise<void> {
  await Promise.all([
    replaceRecords("shared_accounts", db.accounts, (r) => r.id, (r) => r.createdAt),
    replaceRecords("shared_messages", db.messages, (r) => r.id, (r) => r.createdAt),
    replaceRecords("shared_aliases", db.aliases, (r) => `${r.ownerPhone}|${r.contactPhone}`),
    replaceRecords("shared_read_cursors", db.readCursors, (r) => `${r.ownerPhone}|${r.peerPhone}`),
  ]);
  const d1 = await getDb();
  await buildBumpMessagingRevStatement(d1).run();
}

export async function insertSharedMessageAndTouchPresence(
  msg: SharedMessage
): Promise<void> {
  await ensureAccountsMigrated();
  const [d1, accounts] = await Promise.all([
    getDb(),
    listRecords<SharedAccount>("shared_accounts"),
  ]);

  const statements: D1Statement[] = [
    buildPutStatement(d1, {
      collection: "shared_messages",
      id: msg.id,
      data: msg,
      sortKey: msg.createdAt,
    }),
    buildDeleteStatement(
      d1,
      "shared_live_activity",
      `${msg.fromPhone}|${msg.toPhone}`
    ),
  ];

  for (const acc of accounts) {
    if (phonesMatch(acc.phone, msg.fromPhone) && acc.role === msg.senderRole) {
      const updatedAcc: SharedAccount = { ...acc, lastSeenAt: msg.createdAt };
      statements.push(
        buildPutStatement(d1, {
          collection: "shared_accounts",
          id: updatedAcc.id,
          data: updatedAcc,
          sortKey: updatedAcc.createdAt,
          owner: updatedAcc.authUserId ?? null,
        })
      );
    }
  }

  statements.push(buildBumpMessagingRevStatement(d1));
  await runBatchStatements(d1, statements);
}

export async function upsertSharedMessages(
  messages: SharedMessage[]
): Promise<void> {
  if (messages.length === 0) return;
  const d1 = await getDb();
  const statements: D1Statement[] = messages.map((m) =>
    buildPutStatement(d1, {
      collection: "shared_messages",
      id: m.id,
      data: m,
      sortKey: m.createdAt,
    })
  );
  statements.push(buildBumpMessagingRevStatement(d1));
  await runBatchStatements(d1, statements);
}

export async function deleteSharedMessagesByIds(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const d1 = await getDb();
  const statements: D1Statement[] = ids.map((id) =>
    buildDeleteStatement(d1, "shared_messages", id)
  );
  statements.push(buildBumpMessagingRevStatement(d1));
  await runBatchStatements(d1, statements);
}

export async function touchAccountPresence(
  phone: string,
  role: "manager" | "client" | undefined,
  lastSeenAt: string
): Promise<boolean> {
  await ensureAccountsMigrated();
  const [d1, accounts] = await Promise.all([
    getDb(),
    listRecords<SharedAccount>("shared_accounts"),
  ]);
  const statements: D1Statement[] = [];
  for (const acc of accounts) {
    const roleMatch = !role || acc.role === role;
    if (phonesMatch(acc.phone, phone) && roleMatch) {
      const updatedAcc: SharedAccount = { ...acc, lastSeenAt };
      statements.push(
        buildPutStatement(d1, {
          collection: "shared_accounts",
          id: updatedAcc.id,
          data: updatedAcc,
          sortKey: updatedAcc.createdAt,
          owner: updatedAcc.authUserId ?? null,
        })
      );
    }
  }
  if (statements.length === 0) return false;
  statements.push(buildBumpMessagingRevStatement(d1));
  await runBatchStatements(d1, statements);
  return true;
}

export async function upsertSharedAlias(
  ownerPhone: string,
  contactPhone: string,
  customName: string
): Promise<SharedContactAlias> {
  const [d1, existingRows] = await Promise.all([
    getDb(),
    listRecordsWithIds<SharedContactAlias>("shared_aliases"),
  ]);
  const canonicalId = `${ownerPhone}|${contactPhone}`;
  const alias: SharedContactAlias = { ownerPhone, contactPhone, customName };
  const statements: D1Statement[] = [];

  for (const row of existingRows) {
    if (
      row.id !== canonicalId &&
      phonesMatch(row.data.ownerPhone, ownerPhone) &&
      phonesMatch(row.data.contactPhone, contactPhone)
    ) {
      statements.push(buildDeleteStatement(d1, "shared_aliases", row.id));
    }
  }
  statements.push(
    buildPutStatement(d1, {
      collection: "shared_aliases",
      id: canonicalId,
      data: alias,
      sortKey: canonicalId,
    })
  );
  statements.push(buildBumpMessagingRevStatement(d1));
  await runBatchStatements(d1, statements);
  return alias;
}

export async function deleteSharedAlias(
  ownerPhone: string,
  contactPhone: string
): Promise<boolean> {
  const [d1, existingRows] = await Promise.all([
    getDb(),
    listRecordsWithIds<SharedContactAlias>("shared_aliases"),
  ]);
  const toDelete = existingRows.filter(
    (row) =>
      phonesMatch(row.data.ownerPhone, ownerPhone) &&
      phonesMatch(row.data.contactPhone, contactPhone)
  );
  if (toDelete.length === 0) return false;
  const statements: D1Statement[] = toDelete.map((row) =>
    buildDeleteStatement(d1, "shared_aliases", row.id)
  );
  statements.push(buildBumpMessagingRevStatement(d1));
  await runBatchStatements(d1, statements);
  return true;
}

export async function markConversationRead(
  ownerPhone: string,
  peerPhone: string,
  nowIso: string
): Promise<void> {
  const [d1, cursorRows, messages] = await Promise.all([
    getDb(),
    listRecordsWithIds<SharedReadCursor>("shared_read_cursors"),
    listRecords<SharedMessage>("shared_messages"),
  ]);
  const canonicalId = `${ownerPhone}|${peerPhone}`;
  const statements: D1Statement[] = [];

  for (const row of cursorRows) {
    if (
      row.id !== canonicalId &&
      phonesMatch(row.data.ownerPhone, ownerPhone) &&
      phonesMatch(row.data.peerPhone, peerPhone)
    ) {
      statements.push(buildDeleteStatement(d1, "shared_read_cursors", row.id));
    }
  }

  statements.push(
    buildPutStatement(d1, {
      collection: "shared_read_cursors",
      id: canonicalId,
      data: { ownerPhone, peerPhone, lastReadAt: nowIso },
      sortKey: canonicalId,
    })
  );

  for (const m of messages) {
    if (
      !m.readAt &&
      phonesMatch(m.fromPhone, peerPhone) &&
      phonesMatch(m.toPhone, ownerPhone)
    ) {
      const updatedMsg: SharedMessage = { ...m, readAt: nowIso };
      statements.push(
        buildPutStatement(d1, {
          collection: "shared_messages",
          id: updatedMsg.id,
          data: updatedMsg,
          sortKey: updatedMsg.createdAt,
        })
      );
    }
  }

  statements.push(buildBumpMessagingRevStatement(d1));
  await runBatchStatements(d1, statements);
}

export function formatTimeLabel(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export async function readLiveActivities(): Promise<SharedLiveActivity[]> {
  const rows = await listRecordsWithIds<SharedLiveActivity>("shared_live_activity");
  const now = Date.now();
  const active: SharedLiveActivity[] = [];
  const expired: Array<{ collection: string; id: string }> = [];

  for (const row of rows) {
    const ts = Date.parse(row.data.updatedAt);
    if (Number.isFinite(ts) && now - ts < ACTIVITY_TTL_MS) {
      active.push(row.data);
    } else {
      expired.push({ collection: "shared_live_activity", id: row.id });
    }
  }

  if (expired.length > 0) {
    await batchDeleteRecords(expired).catch(() => {});
  }

  return active;
}

export async function setLiveActivity(
  rawFromPhone: string,
  rawToPhone: string,
  kind: LiveActivityKind | null
): Promise<void> {
  const fromPhone = normalizePhone(rawFromPhone);
  const toPhone = normalizePhone(rawToPhone);
  if (!fromPhone || !toPhone) return;
  const key = `${fromPhone}|${toPhone}`;
  if (kind === "typing" || kind === "recording") {
    const updatedAt = new Date().toISOString();
    await putRecord(
      "shared_live_activity",
      key,
      { fromPhone, toPhone, kind, updatedAt },
      updatedAt
    );
  } else {
    await deleteRecord("shared_live_activity", key);
  }
}
