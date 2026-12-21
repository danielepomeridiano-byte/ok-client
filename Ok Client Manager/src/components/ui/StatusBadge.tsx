"use client";

import { useTranslations } from "next-intl";

export type PostStatus = "pending" | "approved" | "changes_requested";

interface StatusBadgeProps {
  status: PostStatus;
  className?: string;
}

const statusStyles: Record<
  PostStatus,
  { container: string; dot: string }
> = {
  pending: {
    container:
      "bg-amber-400/20 border-amber-300/60 text-amber-950 shadow-[0_4px_14px_-4px_rgba(245,158,11,0.25)]",
    dot: "bg-amber-500",
  },
  approved: {
    container:
      "bg-emerald-400/20 border-emerald-300/60 text-emerald-950 shadow-[0_4px_14px_-4px_rgba(16,185,129,0.25)]",
    dot: "bg-emerald-500",
  },
  changes_requested: {
    container:
      "bg-rose-400/20 border-rose-300/60 text-rose-950 shadow-[0_4px_14px_-4px_rgba(244,63,94,0.25)]",
    dot: "bg-rose-500",
  },
};

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const t = useTranslations("status");
  const styles = statusStyles[status];

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-md ${styles.container} ${className}`}
    >
      <span className={`h-2 w-2 rounded-full ${styles.dot}`} aria-hidden="true" />
      <span>{t(status)}</span>
    </span>
  );
}
