import fs from "fs";
import path from "path";
import type {
  PostAspectRatio,
  PostStatus,
  SharedPostPreview,
  SocialPlatform,
} from "./sharedStore";

export interface PostShareRecord {
  clientName: string;
  clientPhone: string;
  sharedAt: string;
}

export interface SocialPost {
  id: string;
  title: string;
  caption: string;
  tags: string[];
  platform: SocialPlatform;
  aspectRatio: PostAspectRatio;
  imageUrl?: string;
  imageId?: string;
  imageName?: string;
  imageMimeType?: string;
  imageSize?: number;
  altText?: string;
  cta?: string;
  link?: string;
  location?: string;
  scheduledAt?: string;
  notes?: string;
  clientName?: string;
  clientPhone?: string;
  status: PostStatus;
  sharedWith: PostShareRecord[];
  createdAt: string;
  updatedAt: string;
}

const DATA_DIR =
  process.env.OKCLIENT_SHARED_DATA_DIR ||
  path.join("C:", "Users", "Danie", "Desktop", "OK Client", "Archivio Condiviso");

const POSTS_DB_PATH =
  process.env.OKCLIENT_POSTS_DB_PATH || path.join(DATA_DIR, "posts.json");

export function readPosts(): SocialPost[] {
  try {
    if (!fs.existsSync(POSTS_DB_PATH)) return [];
    const raw = fs.readFileSync(POSTS_DB_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as SocialPost[];
  } catch {
    return [];
  }
}

export function writePosts(posts: SocialPost[]): void {
  const dir = path.dirname(POSTS_DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(POSTS_DB_PATH, JSON.stringify(posts, null, 2), "utf-8");
}

export function sanitizePlatform(value: unknown): SocialPlatform {
  if (
    value === "instagram" ||
    value === "tiktok" ||
    value === "linkedin" ||
    value === "facebook" ||
    value === "x"
  ) {
    return value;
  }
  return "instagram";
}

export function sanitizeAspectRatio(value: unknown): PostAspectRatio {
  if (value === "1:1" || value === "4:5" || value === "9:16" || value === "16:9") {
    return value;
  }
  return "4:5";
}

export function sanitizeStatus(value: unknown): PostStatus {
  if (value === "bozza" || value === "pronto" || value === "inviato") {
    return value;
  }
  return "bozza";
}

export function normalizeTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") continue;
    const cleaned = item.trim().replace(/^#+/, "").replace(/\s+/g, "");
    if (!cleaned) continue;
    const lower = cleaned.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    result.push(cleaned);
  }
  return result.slice(0, 30);
}

export function toPostPreview(post: SocialPost): SharedPostPreview {
  return {
    id: post.id,
    title: post.title,
    caption: post.caption,
    tags: post.tags,
    platform: post.platform,
    aspectRatio: post.aspectRatio,
    imageUrl: post.imageUrl,
    imageName: post.imageName,
    imageMimeType: post.imageMimeType,
    imageSize: post.imageSize,
    cta: post.cta,
    link: post.link,
    location: post.location,
    scheduledAt: post.scheduledAt,
    notes: post.notes,
    status: post.status,
  };
}

export function formatPostShareText(
  post: Pick<
    SocialPost,
    "title" | "caption" | "tags" | "platform" | "cta" | "link" | "location" | "scheduledAt"
  >,
  note?: string
): string {
  const platformLabels: Record<SocialPlatform, string> = {
    instagram: "Instagram",
    tiktok: "TikTok",
    linkedin: "LinkedIn",
    facebook: "Facebook",
    x: "X",
  };
  const parts: string[] = [];
  if (note?.trim()) {
    parts.push(note.trim());
    parts.push("");
  }
  const heading = post.title.trim() || "Bozza post social";
  parts.push(`📌 ${heading} (${platformLabels[post.platform]})`);
  if (post.caption.trim()) {
    parts.push("");
    parts.push(post.caption.trim());
  }
  if (post.tags.length > 0) {
    parts.push("");
    parts.push(post.tags.map((t) => `#${t}`).join(" "));
  }
  if (post.cta?.trim()) {
    parts.push(`CTA: ${post.cta.trim()}`);
  }
  if (post.link?.trim()) {
    parts.push(`Link: ${post.link.trim()}`);
  }
  if (post.location?.trim()) {
    parts.push(`Luogo: ${post.location.trim()}`);
  }
  if (post.scheduledAt?.trim()) {
    try {
      const d = new Date(post.scheduledAt);
      if (!Number.isNaN(d.getTime())) {
        parts.push(
          `Pubblicazione prevista: ${d.toLocaleString("it-IT", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}`
        );
      }
    } catch {
      // ignore
    }
  }
  return parts.join("\n").trim();
}
