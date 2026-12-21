export type SocialPlatform =
  | "instagram"
  | "tiktok"
  | "linkedin"
  | "facebook"
  | "x";

export type PostAspectRatio = "1:1" | "4:5" | "9:16" | "16:9";

export type PostStatus = "bozza" | "pronto" | "inviato";

export interface PostShareRecord {
  clientName: string;
  clientPhone: string;
  sharedAt: string;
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

export const PLATFORM_META: Record<
  SocialPlatform,
  { label: string; shortLabel: string; maxChars: number; badgeClass: string }
> = {
  instagram: {
    label: "Instagram",
    shortLabel: "IG",
    maxChars: 2200,
    badgeClass: "border-pink-200/55 bg-pink-400/22 text-pink-50",
  },
  tiktok: {
    label: "TikTok",
    shortLabel: "TT",
    maxChars: 2200,
    badgeClass: "border-cyan-200/55 bg-cyan-400/22 text-cyan-50",
  },
  linkedin: {
    label: "LinkedIn",
    shortLabel: "IN",
    maxChars: 3000,
    badgeClass: "border-sky-200/55 bg-sky-400/22 text-sky-50",
  },
  facebook: {
    label: "Facebook",
    shortLabel: "FB",
    maxChars: 63206,
    badgeClass: "border-blue-200/55 bg-blue-400/22 text-blue-50",
  },
  x: {
    label: "X",
    shortLabel: "X",
    maxChars: 280,
    badgeClass: "border-white/55 bg-white/18 text-white",
  },
};

export const STATUS_META: Record<
  PostStatus,
  { label: string; badgeClass: string }
> = {
  bozza: {
    label: "Bozza",
    badgeClass: "border-amber-200/55 bg-amber-400/20 text-amber-50",
  },
  pronto: {
    label: "Pronto",
    badgeClass: "border-emerald-200/55 bg-emerald-400/22 text-emerald-50",
  },
  inviato: {
    label: "Inviato",
    badgeClass: "border-sky-200/55 bg-sky-400/22 text-sky-50",
  },
};

export const ASPECT_RATIO_CLASS: Record<PostAspectRatio, string> = {
  "1:1": "aspect-square",
  "4:5": "aspect-[4/5]",
  "9:16": "aspect-[9/16]",
  "16:9": "aspect-video",
};

export function toPostPreviewClient(post: SocialPost): SharedPostPreview {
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

export function formatPostShareTextClient(
  post: Pick<
    SocialPost,
    "title" | "caption" | "tags" | "platform" | "cta" | "link" | "location" | "scheduledAt"
  >,
  note?: string
): string {
  const parts: string[] = [];
  if (note?.trim()) {
    parts.push(note.trim());
    parts.push("");
  }
  const heading = post.title.trim() || "Bozza post social";
  parts.push(`📌 ${heading} (${PLATFORM_META[post.platform].label})`);
  if (post.caption.trim()) {
    parts.push("");
    parts.push(post.caption.trim());
  }
  if (post.tags.length > 0) {
    parts.push("");
    parts.push(post.tags.map((t) => `#${t}`).join(" "));
  }
  if (post.cta?.trim()) parts.push(`CTA: ${post.cta.trim()}`);
  if (post.link?.trim()) parts.push(`Link: ${post.link.trim()}`);
  if (post.location?.trim()) parts.push(`Luogo: ${post.location.trim()}`);
  if (post.scheduledAt?.trim()) {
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
  }
  return parts.join("\n").trim();
}
