"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";

interface GlassModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidthClass?: string;
  panelClassName?: string;
  bodyClassName?: string;
  subtitleClassName?: string;
}

export function GlassModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = "max-w-lg",
  panelClassName = "max-h-[90dvh] md:max-h-[90vh] overflow-y-auto",
  bodyClassName = "pt-4 md:pt-5",
  subtitleClassName = "",
}: GlassModalProps) {
  if (!open) return null;

  return (
    <div
      data-glass-modal-backdrop="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-4 bg-slate-950/35"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        data-glass-modal-panel="true"
        className={`liquid-glass-scroll w-full ${maxWidthClass} ${panelClassName} rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-4 md:p-6 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.92] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.28),inset_0_1px_1px_rgba(255,255,255,0.8)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-start justify-between gap-3 md:gap-4 pb-3 md:pb-4 border-b border-white/30">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base md:text-lg font-semibold text-white">
              {title}
            </h2>
            {subtitle ? (
              <p
                className={`mt-1 text-xs md:text-sm text-white/80 ${subtitleClassName}`}
              >
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-xl p-1.5 text-white/80 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
            aria-label="Chiudi"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className={bodyClassName}>{children}</div>
      </div>
    </div>
  );
}
