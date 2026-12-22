export type SelectableSocialPlatform =
  | "instagram"
  | "facebook"
  | "tiktok"
  | "linkedin";

export type SocialPlatform = SelectableSocialPlatform | "x";

export const SELECTABLE_PLATFORMS: readonly SelectableSocialPlatform[] = [
  "instagram",
  "facebook",
  "tiktok",
  "linkedin",
];

export function isSelectablePlatform(
  value: unknown
): value is SelectableSocialPlatform {
  return (
    value === "instagram" ||
    value === "facebook" ||
    value === "tiktok" ||
    value === "linkedin"
  );
}

export type PostAspectRatio = "1:1" | "4:5" | "9:16" | "16:9";

export type PostStatus = "bozza" | "pronto" | "inviato";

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

export const PLATFORM_META: Record<
  SocialPlatform,
  {
    label: string;
    shortLabel: string;
    maxChars: number;
    badgeClass: string;
    dotClass: string;
    description: string;
  }
> = {
  instagram: {
    label: "Instagram",
    shortLabel: "IG",
    maxChars: 2200,
    badgeClass: "border-pink-200/55 bg-pink-400/22 text-pink-50",
    dotClass: "bg-pink-400",
    description: "Feed, caroselli e contenuti visivi",
  },
  facebook: {
    label: "Facebook",
    shortLabel: "FB",
    maxChars: 63206,
    badgeClass: "border-blue-200/55 bg-blue-400/22 text-blue-50",
    dotClass: "bg-blue-400",
    description: "Post pagina e community",
  },
  tiktok: {
    label: "TikTok",
    shortLabel: "TT",
    maxChars: 2200,
    badgeClass: "border-cyan-200/55 bg-cyan-400/22 text-cyan-50",
    dotClass: "bg-cyan-400",
    description: "Formato verticale 9:16 a schermo intero",
  },
  linkedin: {
    label: "LinkedIn",
    shortLabel: "IN",
    maxChars: 3000,
    badgeClass: "border-sky-200/55 bg-sky-400/22 text-sky-50",
    dotClass: "bg-sky-400",
    description: "Contenuti editoriali e B2B",
  },
  x: {
    label: "X",
    shortLabel: "X",
    maxChars: 280,
    badgeClass: "border-white/55 bg-white/18 text-white",
    dotClass: "bg-slate-300",
    description: "Storico (non più selezionabile)",
  },
};

export const STATUS_META: Record<
  PostStatus,
  {
    label: string;
    editorLabel: string;
    description: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  bozza: {
    label: "Bozza",
    editorLabel: "Bozza",
    description: "In lavorazione, modificabile",
    badgeClass: "border-amber-200/55 bg-amber-400/20 text-amber-50",
    dotClass: "bg-amber-400",
  },
  pronto: {
    label: "Pronto",
    editorLabel: "Pronto per invio",
    description: "Completo e pronto da condividere",
    badgeClass: "border-emerald-200/55 bg-emerald-400/22 text-emerald-50",
    dotClass: "bg-emerald-400",
  },
  inviato: {
    label: "Inviato",
    editorLabel: "Inviato",
    description: "Già condiviso con il cliente",
    badgeClass: "border-sky-200/55 bg-sky-400/22 text-sky-50",
    dotClass: "bg-sky-400",
  },
};

export const ASPECT_RATIO_META: Record<
  PostAspectRatio,
  { label: string; shortLabel: string; description: string }
> = {
  "4:5": {
    label: "4:5 — Feed verticale",
    shortLabel: "4:5",
    description: "Ideale per Instagram e Facebook",
  },
  "1:1": {
    label: "1:1 — Quadrato",
    shortLabel: "1:1",
    description: "Formato classico quadrato",
  },
  "9:16": {
    label: "9:16 — Story / Reel",
    shortLabel: "9:16",
    description: "Verticale full-screen per TikTok e Reel",
  },
  "16:9": {
    label: "16:9 — Landscape",
    shortLabel: "16:9",
    description: "Orizzontale panoramico",
  },
};

export const ASPECT_RATIO_ORDER: readonly PostAspectRatio[] = [
  "4:5",
  "1:1",
  "9:16",
  "16:9",
];

export const STATUS_ORDER: readonly PostStatus[] = ["bozza", "pronto", "inviato"];

export const REVIEW_STATUS_META: Record<
  PostReviewStatus,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  pending: {
    label: "In attesa revisione",
    badgeClass: "border-sky-200/55 bg-sky-400/20 text-sky-50",
    dotClass: "bg-sky-300",
  },
  approved: {
    label: "Approvato",
    badgeClass: "border-emerald-200/60 bg-emerald-400/24 text-emerald-50",
    dotClass: "bg-emerald-300",
  },
  rejected: {
    label: "Rifiutato",
    badgeClass: "border-rose-200/60 bg-rose-500/28 text-rose-50",
    dotClass: "bg-rose-400",
  },
  changes_requested: {
    label: "Modifiche richieste",
    badgeClass: "border-amber-200/60 bg-amber-400/24 text-amber-50",
    dotClass: "bg-amber-300",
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
  const platformMeta = PLATFORM_META[post.platform] ?? PLATFORM_META.instagram;
  parts.push(`📌 ${heading} (${platformMeta.label})`);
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
