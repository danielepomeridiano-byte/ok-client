export type SelectableSocialPlatform =
  | "instagram"
  | "facebook"
  | "tiktok"
  | "linkedin";

export type SocialPlatform = SelectableSocialPlatform | "x";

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
