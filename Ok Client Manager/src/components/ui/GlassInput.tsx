import type { InputHTMLAttributes } from "react";

interface GlassInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export function GlassInput({
  label,
  helperText,
  error,
  id,
  className = "",
  ...props
}: GlassInputProps) {
  const inputId = id ?? props.name;

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-white/95"
        >
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        className={`w-full rounded-2xl border border-white/55 bg-white/16 px-4 py-2.5 text-sm text-white placeholder:text-white/70 backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_6px_18px_-6px_rgba(15,23,42,0.16)] focus:outline-none focus:ring-2 focus:ring-white/60 focus:bg-white/24 transition-all ${className}`}
        {...props}
      />
      {error ? (
        <p className="text-xs font-medium text-rose-200">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-white/75">{helperText}</p>
      ) : null}
    </div>
  );
}
