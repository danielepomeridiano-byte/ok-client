"use client";
export interface ShareApprovalToggleProps { enabled: boolean; onChange: (next: boolean) => void; mode: "chat" | "whatsapp"; }
export function ShareApprovalToggle({ enabled, onChange, mode }: ShareApprovalToggleProps) {
  return (
    <div data-testid="share-approval-toggle-card" className={`shrink-0 flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 backdrop-blur-xl transition-all ${enabled ? "border-emerald-200/70 bg-emerald-400/16" : "border-white/40 bg-white/10"}`}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-bold leading-tight text-white">Pulsanti approvazione cliente
          <span data-testid="share-approval-status-badge" className={`ml-1.5 rounded-full border px-1.5 py-px text-[9px] font-bold uppercase ${enabled ? "border-emerald-200/80 bg-emerald-400/30 text-emerald-50" : "border-white/40 bg-white/14 text-white/80"}`}>{enabled ? "Attivi" : "Off"}</span>
        </p>
        <p className="truncate text-[10px] leading-tight text-white/75">Accetto · Rifiuto · Chiedi modifica{mode === "whatsapp" ? " nella revisione" : " in chat"}</p>
      </div>
      <button type="button" role="switch" aria-checked={enabled} aria-label="Pulsanti Accetto / Rifiuto / Chiedi modifica" data-testid="share-approval-toggle" onClick={() => onChange(!enabled)} className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/70 ${enabled ? "border-emerald-200/90 bg-emerald-400/70" : "border-white/50 bg-white/20"}`}>
        <span className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform ${enabled ? "translate-x-5" : "translate-x-0.5"}`} />
      </button>
    </div>
  );
}
