import type { ButtonHTMLAttributes, ReactNode } from "react";

interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: "primary" | "secondary" | "success" | "danger";
  size?: "sm" | "md" | "lg";
}

const variantClasses: Record<NonNullable<GlassButtonProps["variant"]>, string> = {
  primary:
    "bg-white/20 backdrop-saturate-150 backdrop-brightness-[0.86] text-white border-white/60 hover:bg-white/32 shadow-[0_10px_28px_-8px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)]",
  secondary:
    "bg-white/14 backdrop-saturate-150 backdrop-brightness-[0.86] text-white/95 border-white/55 hover:bg-white/26 shadow-[0_8px_22px_-8px_rgba(15,23,42,0.18),inset_0_1px_1px_rgba(255,255,255,0.75)]",
  success:
    "bg-emerald-400/24 backdrop-saturate-150 backdrop-brightness-[0.86] text-white border-emerald-200/55 hover:bg-emerald-400/36",
  danger:
    "bg-rose-400/24 backdrop-saturate-150 backdrop-brightness-[0.86] text-white border-rose-200/55 hover:bg-rose-400/36",
};

const sizeClasses: Record<NonNullable<GlassButtonProps["size"]>, string> = {
  sm: "px-3.5 py-2 text-xs rounded-xl",
  md: "px-5 py-2.5 text-sm rounded-2xl",
  lg: "px-6 py-3 text-base rounded-2xl",
};

export function GlassButton({
  children,
  className = "",
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: GlassButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 font-medium border backdrop-blur-xl transition-all duration-200 cursor-pointer active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
