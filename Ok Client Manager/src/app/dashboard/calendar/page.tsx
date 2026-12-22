"use client";

import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Calendar as CalendarIcon,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Plus,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { GlassInput } from "@/components/ui/GlassInput";

interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  clientName?: string;
  notes?: string;
  category: "call" | "scadenza" | "personale";
}

const STORAGE_KEY = "okclient_calendar_events";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
const MONTHS_IT = [
  "Gennaio",
  "Febbraio",
  "Marzo",
  "Aprile",
  "Maggio",
  "Giugno",
  "Luglio",
  "Agosto",
  "Settembre",
  "Ottobre",
  "Novembre",
  "Dicembre",
];

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

const CATEGORY_STYLES: Record<CalendarEvent["category"], string> = {
  call: "bg-sky-400/22 text-white border-sky-200/45",
  scadenza: "bg-amber-400/22 text-white border-amber-200/45",
  personale: "bg-emerald-400/22 text-white border-emerald-200/45",
};

const CATEGORY_LABELS: Record<CalendarEvent["category"], string> = {
  call: "Call Cliente",
  scadenza: "Scadenza",
  personale: "Personale",
};

function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildMonthCells(monthDate: Date): Array<{ date: Date; inMonth: boolean }> {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);

  const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const totalDays = lastDayOfMonth.getDate();

  const cells: Array<{ date: Date; inMonth: boolean }> = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    cells.push({
      date: new Date(year, month, -i),
      inMonth: false,
    });
  }

  for (let d = 1; d <= totalDays; d++) {
    cells.push({
      date: new Date(year, month, d),
      inMonth: true,
    });
  }

  while (cells.length % 7 !== 0) {
    const nextDay = cells.length - (startOffset + totalDays) + 1;
    cells.push({
      date: new Date(year, month + 1, nextDay),
      inMonth: false,
    });
  }

  return cells;
}

function toIcsTimestamp(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split("-");
  const [hh, mm] = timeStr.split(":");
  return `${y}${m}${d}T${hh}${mm}00`;
}

function downloadIcsEvent(ev: CalendarEvent) {
  const dtStart = toIcsTimestamp(ev.date, ev.startTime);
  const dtEnd = toIcsTimestamp(ev.date, ev.endTime);
  const description = [
    ev.clientName ? `Cliente: ${ev.clientName}` : "",
    ev.notes ?? "",
  ]
    .filter(Boolean)
    .join("\\n");

  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//OK Client//Calendario//IT",
    "BEGIN:VEVENT",
    `UID:${ev.id}@okclient.local`,
    `DTSTAMP:${dtStart}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${ev.title}`,
    description ? `DESCRIPTION:${description}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");

  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${ev.title.replace(/[^a-zA-Z0-9_-]/g, "_")}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function getGoogleCalendarUrl(ev: CalendarEvent): string {
  const start = toIcsTimestamp(ev.date, ev.startTime);
  const end = toIcsTimestamp(ev.date, ev.endTime);
  const details = [
    ev.clientName ? `Cliente: ${ev.clientName}` : "",
    ev.notes ?? "",
  ]
    .filter(Boolean)
    .join("\n");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.title,
    dates: `${start}/${end}`,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function CalendarPageContent() {
  const today = useMemo(() => new Date(), []);
  const [currentMonth, setCurrentMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(() => formatDateKey(today));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [activePicker, setActivePicker] = useState<"date" | "startTime" | "endTime" | null>(null);
  const [pickerMonth, setPickerMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );

  // Form state
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => formatDateKey(today));
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [clientName, setClientName] = useState("");
  const [notes, setNotes] = useState("");
  const [category, setCategory] = useState<CalendarEvent["category"]>("call");

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as CalendarEvent[];
        const cleaned = Array.isArray(parsed)
          ? parsed.filter((ev) => !ev.id.startsWith("demo-"))
          : [];
        setEvents(cleaned);
        if (cleaned.length !== parsed.length) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
        }
        return;
      } catch {
        // ignore
      }
    }
    setEvents([]);
  }, []);

  function saveEvents(next: CalendarEvent[]) {
    setEvents(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function openNewEventModal(forDate?: string) {
    const targetDate = forDate ?? selectedDate;
    const [y, m] = targetDate.split("-").map(Number);
    setTitle("");
    setDate(targetDate);
    setPickerMonth(new Date(y, (m || 1) - 1, 1));
    setActivePicker(null);
    setStartTime("10:00");
    setEndTime("11:00");
    setClientName("");
    setNotes("");
    setCategory("call");
    setShowModal(true);
  }

  function handleCreateEvent(e: FormEvent, alsoDownloadIcs = false) {
    e.preventDefault();
    if (!title.trim()) return;

    const newEvent: CalendarEvent = {
      id: `ev-${Date.now()}`,
      title: title.trim(),
      date,
      startTime,
      endTime,
      clientName: clientName.trim() || undefined,
      notes: notes.trim() || undefined,
      category,
    };

    const next = [...events, newEvent];
    saveEvents(next);
    setSelectedDate(date);
    setShowModal(false);

    if (alsoDownloadIcs) {
      downloadIcsEvent(newEvent);
    }
  }

  function handleDeleteEvent(id: string) {
    saveEvents(events.filter((ev) => ev.id !== id));
  }

  // Build calendar grid (Monday-first)
  const calendarDays = useMemo(() => buildMonthCells(currentMonth), [currentMonth]);
  const pickerDays = useMemo(() => buildMonthCells(pickerMonth), [pickerMonth]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    for (const ev of events) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [events]);

  const selectedDayEvents = eventsByDate[selectedDate] ?? [];
  const todayKey = formatDateKey(today);

  return (
    <DashboardShell>
      <div className="w-full max-w-[1440px] mx-auto mt-0 md:-mt-3 lg:-mt-4">
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 md:gap-6">
          {/* Monthly Grid */}
          <GlassCard intensity="strong" className="xl:col-span-2 p-3.5 md:p-6 space-y-3 md:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base md:text-lg font-semibold text-white">
                {MONTHS_IT[currentMonth.getMonth()]} {currentMonth.getFullYear()}
              </h2>
              <div className="flex items-center gap-1.5 md:gap-2">
                <button
                  type="button"
                  onClick={() => openNewEventModal()}
                  className="rounded-xl border border-white/60 bg-white/16 p-2 text-white hover:bg-white/28 backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] transition-colors cursor-pointer"
                  aria-label="Nuovo evento"
                  title="Nuovo evento"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCurrentMonth(
                      new Date(
                        currentMonth.getFullYear(),
                        currentMonth.getMonth() - 1,
                        1
                      )
                    )
                  }
                  className="rounded-xl border border-white/60 bg-white/16 p-2 text-white hover:bg-white/28 backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]"
                  aria-label="Mese precedente"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentMonth(
                      new Date(today.getFullYear(), today.getMonth(), 1)
                    );
                    setSelectedDate(todayKey);
                  }}
                  className="rounded-xl border border-white/60 bg-white/16 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/28 backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]"
                >
                  Oggi
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCurrentMonth(
                      new Date(
                        currentMonth.getFullYear(),
                        currentMonth.getMonth() + 1,
                        1
                      )
                    )
                  }
                  className="rounded-xl border border-white/60 bg-white/16 p-2 text-white hover:bg-white/28 backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]"
                  aria-label="Mese successivo"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] md:text-xs font-semibold text-white/80 pb-1">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 md:gap-1.5">
              {calendarDays.map(({ date: cellDate, inMonth }) => {
                const key = formatDateKey(cellDate);
                const dayEvents = eventsByDate[key] ?? [];
                const isSelected = key === selectedDate;
                const isToday = key === todayKey;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDate(key)}
                    className={`min-h-[54px] md:min-h-[82px] rounded-lg md:rounded-xl border p-1 md:p-1.5 text-left transition-all flex flex-col justify-between backdrop-blur-md backdrop-saturate-150 backdrop-brightness-[0.86] ${
                      isSelected
                        ? "border-white/85 bg-white/28 ring-1 ring-white/60 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]"
                        : "border-white/45 bg-white/14 hover:bg-white/24 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]"
                    } ${!inMonth ? "opacity-45" : ""}`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`inline-flex h-5 w-5 md:h-6 md:w-6 items-center justify-center rounded-full text-[11px] md:text-xs font-semibold ${
                          isToday
                            ? "bg-white/35 border border-white text-white font-bold"
                            : "text-white"
                        }`}
                      >
                        {cellDate.getDate()}
                      </span>
                      {dayEvents.length > 0 && (
                        <span className="text-[10px] font-medium text-white/75">
                          {dayEvents.length}
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 md:space-y-1 w-full mt-1">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          className={`truncate rounded border font-medium max-md:h-1.5 max-md:px-0 max-md:py-0 max-md:text-[0px] max-md:leading-none max-md:overflow-hidden md:px-1.5 md:py-0.5 md:text-[10px] ${
                            CATEGORY_STYLES[ev.category]
                          }`}
                        >
                          {ev.startTime} {ev.title}
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <div className="hidden md:block text-[10px] text-white/75 pl-1">
                          +{dayEvents.length - 2} altri
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </GlassCard>

          {/* Selected Day Agenda */}
          <GlassCard intensity="strong" className="p-3.5 md:p-6 space-y-4 h-fit">
            <div className="flex items-center justify-between border-b border-white/30 pb-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-white/75">
                  Agenda del giorno
                </p>
                <h3 className="text-lg font-bold text-white">
                  {selectedDate.split("-").reverse().join("/")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => openNewEventModal(selectedDate)}
                className="rounded-xl border border-white/55 bg-white/20 p-2 text-white hover:bg-white/35 transition-colors"
                title="Aggiungi evento in questa data"
              >
                <CalendarPlus className="h-4 w-4" />
              </button>
            </div>

            {selectedDayEvents.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm text-white/75">
                  Nessun evento per questa giornata.
                </p>
                <button
                  type="button"
                  onClick={() => openNewEventModal(selectedDate)}
                  className="text-xs font-semibold text-white underline underline-offset-4"
                >
                  Crea il primo evento
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-2xl border border-white/55 bg-white/16 p-3.5 space-y-2.5 backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_8px_22px_-6px_rgba(15,23,42,0.18),inset_0_1px_1px_rgba(255,255,255,0.75)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold mb-1 ${
                            CATEGORY_STYLES[ev.category]
                          }`}
                        >
                          {CATEGORY_LABELS[ev.category]}
                        </span>
                        <h4 className="font-semibold text-white text-sm">
                          {ev.title}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(ev.id)}
                        className="text-white/60 hover:text-rose-200 p-1"
                        title="Elimina evento"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-white/85">
                      <Clock className="h-3.5 w-3.5" />
                      <span>
                        {ev.startTime} – {ev.endTime}
                      </span>
                      {ev.clientName && (
                        <span className="text-white/70">• {ev.clientName}</span>
                      )}
                    </div>

                    {ev.notes && (
                      <p className="text-xs text-white/85 bg-white/12 rounded-lg p-2">
                        {ev.notes}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => downloadIcsEvent(ev)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/45 bg-white/18 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/30 backdrop-blur-md"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Calendario di sistema (.ics)
                      </button>
                      <a
                        href={getGoogleCalendarUrl(ev)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-white/40 bg-white/12 px-3 py-1.5 text-xs font-medium text-white/90 hover:bg-white/25 backdrop-blur-md"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Google
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      </div>

      {/* Create Event Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-3 md:p-4">
          <GlassCard
            intensity="medium"
            className={`liquid-glass-scroll w-full max-w-lg max-h-[90dvh] overflow-y-auto md:max-h-none md:overflow-visible p-4 md:p-6 space-y-4 md:space-y-5 transition-none ${
              activePicker ? "opacity-60 pointer-events-none" : ""
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Nuovo evento</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-sm text-white/80 hover:text-white"
              >
                Chiudi
              </button>
            </div>

            <form
              onSubmit={(e) => handleCreateEvent(e, false)}
              className="space-y-4"
            >
              <GlassInput
                label="Titolo evento"
                required
                placeholder="Es. Call allineamento cliente"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-white/95">
                    Data
                  </label>
                  <button
                    type="button"
                    onClick={() => setActivePicker("date")}
                    className="flex w-full items-center justify-between rounded-2xl border border-white/55 bg-white/16 px-4 py-2.5 text-sm text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_6px_18px_-6px_rgba(15,23,42,0.16)] hover:bg-white/24 focus:outline-none focus:ring-2 focus:ring-white/60 transition-all cursor-pointer"
                  >
                    <span>{date.split("-").reverse().join("/")}</span>
                    <CalendarIcon className="h-4 w-4 text-white/85" />
                  </button>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-white/95">
                    Inizio
                  </label>
                  <button
                    type="button"
                    onClick={() => setActivePicker("startTime")}
                    className="flex w-full items-center justify-between rounded-2xl border border-white/55 bg-white/16 px-4 py-2.5 text-sm text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_6px_18px_-6px_rgba(15,23,42,0.16)] hover:bg-white/24 focus:outline-none focus:ring-2 focus:ring-white/60 transition-all cursor-pointer"
                  >
                    <span>{startTime}</span>
                    <Clock className="h-4 w-4 text-white/85" />
                  </button>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-white/95">
                    Fine
                  </label>
                  <button
                    type="button"
                    onClick={() => setActivePicker("endTime")}
                    className="flex w-full items-center justify-between rounded-2xl border border-white/55 bg-white/16 px-4 py-2.5 text-sm text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_6px_18px_-6px_rgba(15,23,42,0.16)] hover:bg-white/24 focus:outline-none focus:ring-2 focus:ring-white/60 transition-all cursor-pointer"
                  >
                    <span>{endTime}</span>
                    <Clock className="h-4 w-4 text-white/85" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <GlassInput
                  label="Cliente (opzionale)"
                  placeholder="Nome cliente"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                />
                  <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-white/95">
                    Categoria
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as CalendarEvent["category"])
                    }
                    className="w-full rounded-2xl border border-white/55 bg-white/16 px-3.5 py-2.5 text-sm text-white focus:border-white/75 focus:outline-none backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86]"
                  >
                    <option value="call" className="text-slate-900">Call Cliente</option>
                    <option value="scadenza" className="text-slate-900">Scadenza</option>
                    <option value="personale" className="text-slate-900">Personale</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-white/95">
                  Note (opzionale)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Dettagli o link della riunione..."
                  className="w-full rounded-2xl border border-white/55 bg-white/16 px-3.5 py-2 text-sm text-white placeholder:text-white/65 focus:border-white/75 focus:outline-none backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86]"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <GlassButton type="submit" className="flex-1">
                  Salva nel calendario
                </GlassButton>
                <button
                  type="button"
                  onClick={(e) => handleCreateEvent(e, true)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/55 bg-white/18 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/30 backdrop-blur-md"
                >
                  <Download className="h-4 w-4" />
                  Salva + Sistema (.ics)
                </button>
              </div>
            </form>
          </GlassCard>

          {activePicker && (
            <div
              className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/35 p-3 md:p-4"
              onClick={() => setActivePicker(null)}
            >
              {activePicker === "date" ? (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[320px] max-h-[85dvh] overflow-y-auto md:w-80 md:max-h-none md:overflow-visible rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-4 md:p-5 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_24px_60px_-12px_rgba(15,23,42,0.3),inset_0_1px_1px_rgba(255,255,255,0.8)]"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() =>
                        setPickerMonth(
                          new Date(
                            pickerMonth.getFullYear(),
                            pickerMonth.getMonth() - 1,
                            1
                          )
                        )
                      }
                      className="rounded-xl border border-white/45 bg-white/14 p-2 text-white hover:bg-white/28 cursor-pointer"
                      aria-label="Mese precedente"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="text-sm font-semibold tracking-wide text-white">
                      {MONTHS_IT[pickerMonth.getMonth()]} {pickerMonth.getFullYear()}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPickerMonth(
                          new Date(
                            pickerMonth.getFullYear(),
                            pickerMonth.getMonth() + 1,
                            1
                          )
                        )
                      }
                      className="rounded-xl border border-white/45 bg-white/14 p-2 text-white hover:bg-white/28 cursor-pointer"
                      aria-label="Mese successivo"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-white/75">
                    {WEEKDAYS.map((d) => (
                      <div key={d}>{d.slice(0, 2)}</div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {pickerDays.map(({ date: cellDate, inMonth }) => {
                      const key = formatDateKey(cellDate);
                      const isPicked = key === date;
                      const isNow = key === todayKey;

                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setDate(key);
                            setActivePicker(null);
                          }}
                          className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-medium transition-all cursor-pointer ${
                            isPicked
                              ? "border border-white/85 bg-white/35 font-bold text-white shadow-sm"
                              : isNow
                                ? "border border-white/60 bg-white/16 text-white"
                                : "text-white hover:bg-white/24"
                          } ${!inMonth ? "opacity-40" : ""}`}
                        >
                          {cellDate.getDate()}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-white/25 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setDate(todayKey);
                        setPickerMonth(
                          new Date(today.getFullYear(), today.getMonth(), 1)
                        );
                        setActivePicker(null);
                      }}
                      className="rounded-full border border-white/45 bg-white/16 px-3 py-1 text-xs font-medium text-white hover:bg-white/30 cursor-pointer"
                    >
                      Oggi
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePicker(null)}
                      className="text-xs font-medium text-white/80 hover:text-white cursor-pointer"
                    >
                      Chiudi
                    </button>
                  </div>
                </div>
              ) : (
                (() => {
                  const isStart = activePicker === "startTime";
                  const currentVal = isStart ? startTime : endTime;
                  const [selectedHour, selectedMinute] = currentVal.split(":");
                  const setTime = isStart ? setStartTime : setEndTime;

                  return (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="w-full max-w-[288px] max-h-[85dvh] overflow-y-auto md:w-72 md:max-h-none md:overflow-visible rounded-2xl md:rounded-3xl border border-white/60 bg-white/16 p-4 md:p-5 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_24px_60px_-12px_rgba(15,23,42,0.3),inset_0_1px_1px_rgba(255,255,255,0.8)]"
                    >
                      <div className="mb-4 flex items-center justify-between border-b border-white/25 pb-3">
                        <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
                          {isStart ? "Ora inizio" : "Ora fine"}
                        </span>
                        <span className="rounded-full border border-white/50 bg-white/20 px-3 py-1 text-sm font-bold text-white">
                          {currentVal}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-white/75">
                            Ore
                          </p>
                          <div className="liquid-glass-scroll max-h-52 space-y-1 overflow-y-auto pr-1.5">
                            {HOURS.map((h) => (
                              <button
                                key={h}
                                type="button"
                                onClick={() => setTime(`${h}:${selectedMinute}`)}
                                className={`w-full rounded-xl py-1.5 text-sm font-medium transition-all cursor-pointer ${
                                  h === selectedHour
                                    ? "border border-white/85 bg-white/35 font-bold text-white shadow-sm"
                                    : "border border-transparent text-white/90 hover:bg-white/20"
                                }`}
                              >
                                {h}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-white/75">
                            Minuti
                          </p>
                          <div className="liquid-glass-scroll max-h-52 space-y-1 overflow-y-auto pr-1.5">
                            {MINUTES.map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setTime(`${selectedHour}:${m}`)}
                                className={`w-full rounded-xl py-1.5 text-sm font-medium transition-all cursor-pointer ${
                                  m === selectedMinute
                                    ? "border border-white/85 bg-white/35 font-bold text-white shadow-sm"
                                    : "border border-transparent text-white/90 hover:bg-white/20"
                                }`}
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex justify-end border-t border-white/25 pt-3">
                        <button
                          type="button"
                          onClick={() => setActivePicker(null)}
                          className="rounded-full border border-white/55 bg-white/24 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/38 cursor-pointer"
                        >
                          Conferma
                        </button>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}

export default function CalendarPage() {
  return (
    <Suspense fallback={null}>
      <CalendarPageContent />
    </Suspense>
  );
}
