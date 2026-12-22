"use client";

import { useTranslations } from "next-intl";

export type PostStatus = "pending" | "approved" | "rejected" | "changes_requested";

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
      "bg-sky-400/22 border-sky-200/60 text-sky-50 shadow-[0_4px_14px_-4px_rgba(56,189,248,0.28)]",
    dot: "bg-sky-300",
  },
  approved: {
    container:
      "bg-emerald-400/24 border-emerald-200/60 text-emerald-50 shadow-[0_4px_14px_-4px_rgba(16,185,129,0.28)]",
    dot: "bg-emerald-300",
  },
  rejected: {
    container:
      "bg-rose-500/28 border-rose-200/65 text-rose-50 shadow-[0_4px_14px_-4px_rgba(244,63,94,0.3)]",
    dot: "bg-rose-300",
  },
  changes_requested: {
    container:
      "bg-amber-400/24 border-amber-200/60 text-amber-50 shadow-[0_4px_14px_-4px_rgba(245,158,11,0.28)]",
    dot: "bg-amber-300",
  },
};

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const t = useTranslations("status");
  const styles = statusStyles[status] ?? statusStyles.pending;

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-md ${styles.container} ${className}`}
    >
      <span className={`h-2 w-2 rounded-full ${styles.dot}`} aria-hidden="true" />
      <span>{t(status)}</span>
    </span>
  );
}
