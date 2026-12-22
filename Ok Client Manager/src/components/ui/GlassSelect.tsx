"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface GlassSelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  badge?: string;
  badgeClassName?: string;
  dotClassName?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

interface GlassSelectProps<T extends string = string> {
  id?: string;
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<GlassSelectOption<T>>;
  placeholder?: string;
  ariaLabel?: string;
  sheetTitle?: string;
  className?: string;
  triggerClassName?: string;
  size?: "sm" | "md";
  variant?: "dark-glass" | "light-glass";
  disabled?: boolean;
  /** Display fallback if the current value is a legacy archived value not present in selectable options */
  fallbackOption?: {
    label: string;
    badge?: string;
    badgeClassName?: string;
    dotClassName?: string;
  };
}

export function GlassSelect<T extends string = string>({
  id,
  value,
  onChange,
  options,
  placeholder = "Seleziona...",
  ariaLabel,
  sheetTitle = "Seleziona",
  className = "",
  triggerClassName = "",
  size = "sm",
  variant = "dark-glass",
  disabled = false,
  fallbackOption,
}: GlassSelectProps<T>) {
  const generatedId = useId();
  const listboxId = `${generatedId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(() =>
    Math.max(
      0,
      options.findIndex((o) => o.value === value && !o.disabled)
    )
  );

  const selectedOption = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const idx = options.findIndex((o) => o.value === value && !o.disabled);
    setHighlightedIndex(idx >= 0 ? idx : options.findIndex((o) => !o.disabled));
  }, [open, options, value]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function findNextEnabled(start: number, delta: 1 | -1): number {
    if (options.length === 0) return -1;
    let idx = start;
    for (let i = 0; i < options.length; i += 1) {
      idx = (idx + delta + options.length) % options.length;
      if (!options[idx]?.disabled) return idx;
    }
    return -1;
  }

  function handleSelect(opt: GlassSelectOption<T>) {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleTriggerKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;

    if (!open) {
      if (
        e.key === "Enter" ||
        e.key === " " ||
        e.key === "ArrowDown" ||
        e.key === "ArrowUp"
      ) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => findNextEnabled(prev, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => findNextEnabled(prev, -1));
    } else if (e.key === "Home") {
      e.preventDefault();
      const first = options.findIndex((o) => !o.disabled);
      if (first >= 0) setHighlightedIndex(first);
    } else if (e.key === "End") {
      e.preventDefault();
      for (let i = options.length - 1; i >= 0; i -= 1) {
        if (!options[i]?.disabled) {
          setHighlightedIndex(i);
          break;
        }
      }
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const targetOpt = options[highlightedIndex];
      if (targetOpt && !targetOpt.disabled) {
        handleSelect(targetOpt);
      }
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  const displayLabel =
    selectedOption?.label ?? fallbackOption?.label ?? placeholder;
  const displayDot =
    selectedOption?.dotClassName ?? fallbackOption?.dotClassName;

  const isLight = variant === "light-glass";

  const sizeClasses =
    size === "md"
      ? "min-h-[42px] px-3.5 py-2.5 text-sm"
      : "min-h-[38px] px-3.5 py-2 text-xs";

  const triggerThemeClasses = isLight
    ? "border-white/75 bg-white/70 text-slate-900 hover:bg-white/85 focus-visible:ring-sky-400/55 shadow-[0_8px_22px_-10px_rgba(15,23,42,0.18)]"
    : "border-white/55 bg-white/16 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_6px_18px_-6px_rgba(15,23,42,0.16)] hover:bg-white/24 focus-visible:ring-white/60";

  const modalContent =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            data-glass-select-portal="modal"
            className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/35 p-3 md:p-4"
            onClick={() => {
              setOpen(false);
              triggerRef.current?.focus();
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[300px] max-h-[82dvh] flex flex-col rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-4 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_24px_60px_-12px_rgba(15,23,42,0.3),inset_0_1px_1px_rgba(255,255,255,0.8)]"
            >
              <div className="mb-3 flex items-center justify-between border-b border-white/25 pb-2.5">
                <span className="truncate text-xs font-semibold uppercase tracking-wider text-white/90">
                  {sheetTitle}
                </span>
              </div>

              <div
                role="listbox"
                id={listboxId}
                aria-label={ariaLabel || sheetTitle}
                className="liquid-glass-scroll space-y-1.5 overflow-y-auto pr-0.5"
              >
                {options.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <button
                      key={opt.value}
                      id={`${listboxId}-opt-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(opt)}
                      className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        isSelected
                          ? "border-white/85 bg-white/32 font-semibold text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.85)]"
                          : isHighlighted
                            ? "border-white/40 bg-white/20 text-white"
                            : "border-white/20 bg-white/8 text-white/95 hover:bg-white/20 hover:border-white/40"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0 flex-1">
                        {opt.icon ? (
                          <span className="shrink-0 text-white/95">
                            {opt.icon}
                          </span>
                        ) : opt.dotClassName ? (
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/35 ${opt.dotClassName}`}
                          />
                        ) : null}
                        <span className="truncate">{opt.label}</span>
                      </span>
                      {isSelected && (
                        <Check className="h-4 w-4 shrink-0 text-white" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex justify-end border-t border-white/25 pt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className="text-xs font-medium text-white/85 hover:text-white cursor-pointer"
                >
                  Chiudi
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={
          open && highlightedIndex >= 0
            ? `${listboxId}-opt-${highlightedIndex}`
            : undefined
        }
        aria-label={ariaLabel}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`flex w-full items-center justify-between gap-2 rounded-2xl border transition-all focus:outline-none focus-visible:ring-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeClasses} ${triggerThemeClasses} ${
          open
            ? isLight
              ? "ring-2 ring-sky-400/50 border-sky-300"
              : "ring-2 ring-white/60 border-white/80 bg-white/24"
            : ""
        } ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {selectedOption?.icon ? (
            <span className="shrink-0">{selectedOption.icon}</span>
          ) : displayDot ? (
            <span
              className={`h-2 w-2 shrink-0 rounded-full ring-2 ring-white/30 ${displayDot}`}
            />
          ) : null}
          <span className="truncate font-medium">{displayLabel}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
            isLight ? "text-slate-600" : "text-white/85"
          } ${open ? "rotate-180" : ""}`}
        />
      </button>

      {modalContent}
    </div>
  );
}
