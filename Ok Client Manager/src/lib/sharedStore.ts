import fs from "fs";
import path from "path";

export interface SharedAccount {
  id: string;
  role: "manager" | "client";
  name: string;
  email?: string;
  phone: string;
  rawPhone: string;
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

const DATA_DIR =
  process.env.OKCLIENT_SHARED_DATA_DIR ||
  path.join("C:", "Users", "Danie", "Desktop", "OK Client", "Archivio Condiviso");

const DB_PATH = process.env.OKCLIENT_SHARED_DB_PATH || path.join(DATA_DIR, "shared-db.json");
const ACTIVITY_PATH = path.join(path.dirname(DB_PATH), "shared-activity.json");
const ACTIVITY_TTL_MS = 8000;
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

export function ensureUploadsDir(): void {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  let cleaned = trimmed.replace(/[^\d+]/g, "");
  if (cleaned.startsWith("00")) {
    cleaned = `+${cleaned.slice(2)}`;
  }
  const digits = cleaned.replace(/\D/g, "");
  if (!digits) return "";
  if (cleaned.startsWith("+")) {
    return `+${digits}`;
  }
  return digits;
}

export function phonesMatch(a: string, b: string): boolean {
  const na = normalizePhone(a).replace(/\D/g, "");
  const nb = normalizePhone(b).replace(/\D/g, "");
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 9 && nb.length >= 9) {
    return na.endsWith(nb) || nb.endsWith(na);
  }
  return false;
}

export function readSharedDb(): SharedDb {
  try {
    if (!fs.existsSync(DB_PATH)) {
      return { accounts: [], messages: [], aliases: [], readCursors: [] };
    }
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<SharedDb>;
    return {
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      aliases: Array.isArray(parsed.aliases) ? parsed.aliases : [],
      readCursors: Array.isArray(parsed.readCursors) ? parsed.readCursors : [],
    };
  } catch {
    return { accounts: [], messages: [], aliases: [], readCursors: [] };
  }
}

export function writeSharedDb(db: SharedDb): void {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf-8");
}

export function formatTimeLabel(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function readLiveActivities(): SharedLiveActivity[] {
  try {
    if (!fs.existsSync(ACTIVITY_PATH)) return [];
    const raw = fs.readFileSync(ACTIVITY_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter((item): item is SharedLiveActivity => {
      if (
        !item ||
        typeof item.fromPhone !== "string" ||
        typeof item.toPhone !== "string" ||
        (item.kind !== "typing" && item.kind !== "recording") ||
        typeof item.updatedAt !== "string"
      ) {
        return false;
      }
      const ts = Date.parse(item.updatedAt);
      return Number.isFinite(ts) && now - ts < ACTIVITY_TTL_MS;
    });
  } catch {
    return [];
  }
}

export function setLiveActivity(
  rawFromPhone: string,
  rawToPhone: string,
  kind: LiveActivityKind | null
): SharedLiveActivity[] {
  const fromPhone = normalizePhone(rawFromPhone);
  const toPhone = normalizePhone(rawToPhone);
  if (!fromPhone || !toPhone) return readLiveActivities();

  const current = readLiveActivities().filter(
    (a) =>
      !(
        phonesMatch(a.fromPhone, fromPhone) &&
        phonesMatch(a.toPhone, toPhone)
      )
  );

  if (kind === "typing" || kind === "recording") {
    current.push({
      fromPhone,
      toPhone,
      kind,
      updatedAt: new Date().toISOString(),
    });
  }

  try {
    const dir = path.dirname(ACTIVITY_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(ACTIVITY_PATH, JSON.stringify(current), "utf-8");
  } catch {
    // ignore transient write collision
  }

  return current;
}
