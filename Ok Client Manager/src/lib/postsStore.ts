import {
  deleteRecord,
  getRecord,
  listRecords,
  putRecord,
  replaceRecords,
} from "./cloudDb";
import type {
  PostAspectRatio,
  PostStatus,
  SharedPostPreview,
  SocialPlatform,
} from "./sharedStore";

export type PostReviewStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "changes_requested";

export interface PostShareRecord {
  clientName: string;
  clientPhone: string;
  sharedAt: string;
  channel?: "chat" | "whatsapp";
  clientId?: string;
  reviewUrl?: string;
  approvalEnabled?: boolean;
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
  ownerUserId?: string;
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  linkedReviewPostId?: string;
  reviewToken?: string;
  approvalEnabled?: boolean;
  reviewStatus?: PostReviewStatus;
  reviewFeedback?: string;
  reviewedAt?: string;
  status: PostStatus;
  sharedWith: PostShareRecord[];
  createdAt: string;
  updatedAt: string;
}

export async function readPosts(): Promise<SocialPost[]> {
  return listRecords<SocialPost>("social_posts");
}

export async function getPostById(id: string): Promise<SocialPost | null> {
  return getRecord<SocialPost>("social_posts", id);
}

export async function putPost(post: SocialPost): Promise<void> {
  await putRecord("social_posts", post.id, post, post.createdAt);
}

export async function deletePostById(id: string): Promise<void> {
  await deleteRecord("social_posts", id);
}

export async function writePosts(posts: SocialPost[]): Promise<void> {
  await replaceRecords("social_posts", posts, (r) => r.id, (r) => r.createdAt);
}

export function sanitizePlatform(
  value: unknown,
  options?: { allowLegacyX?: boolean }
): SocialPlatform {
  if (
    value === "instagram" ||
    value === "facebook" ||
    value === "tiktok" ||
    value === "linkedin"
  ) {
    return value;
  }
  if (options?.allowLegacyX && value === "x") {
    return "x";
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
