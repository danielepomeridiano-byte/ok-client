import type { HTMLAttributes, ReactNode } from "react";

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  intensity?: "soft" | "medium" | "strong";
}

const intensityClasses: Record<NonNullable<GlassCardProps["intensity"]>, string> = {
  soft: "bg-white/14 backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.94] border-white/50",
  medium: "bg-white/16 backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.94] border-white/60",
  strong: "bg-white/18 backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.94] border-white/60",
};

export function GlassCard({
  children,
  className = "",
  intensity = "medium",
  ...props
}: GlassCardProps) {
  return (
    <div
      className={`rounded-3xl border text-white shadow-[0_12px_32px_-10px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-[background-color,border-color,box-shadow,transform] duration-200 ${intensityClasses[intensity]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
