import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { startOfWeek } from "@/shared/lib/date";
import { monthParts, monthPeriod, periodFromParams, periodLabel, previousPeriod, type Period } from "../period";

const monthFormat = new Intl.DateTimeFormat("es-PE", { month: "long", timeZone: "UTC" });
const months = Array.from({ length: 12 }, (_, index) => monthFormat.format(new Date(Date.UTC(2000, index, 1))));
const darkControl = "min-h-11 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ep-pass";
const outline = "border border-ep-ink-mute bg-ep-ink-2 text-ep-pass hover:bg-ep-ink-line";

const relativeFormat = new Intl.RelativeTimeFormat("es-PE", { numeric: "auto" });

function freshnessLabel(updatedAt: number, now: number): string {
  if (!updatedAt) return "Cargando datos…";
  const minutes = Math.floor((now - updatedAt) / 60_000);
  return minutes < 1 ? "Actualizado hace un momento" : `Actualizado ${relativeFormat.format(-minutes, "minute")}`;
}

function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function DashboardFilters({ today, period, onPeriod, onRefresh, refreshing, updatedAt }: {
  today: string;
  period: Period;
  onPeriod: (period: Period) => void;
  onRefresh: () => void;
  refreshing: boolean;
  updatedAt: number;
}) {
  const now = useNow(30_000);
  const month = monthPeriod(today);
  const week: Period = { kind: "week", start: startOfWeek(today) };
  const selectedMonth = monthParts(period.kind === "month" ? period.start : today);
  const presets = [
    { label: "Este mes", period: month },
    { label: "Mes anterior", period: previousPeriod(month) },
    { label: "Esta semana", period: week },
    { label: "Semana anterior", period: previousPeriod(week) },
  ];

  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 id="dashboard-period" className="ep-cond text-4xl leading-none text-ep-pass sm:text-5xl">
          <span className="sr-only">Dashboard. </span>{periodLabel(period)}
        </h1>
        <div className="flex items-center gap-2 text-xs text-ep-rail-text">
          <span aria-live="polite">{refreshing ? "Actualizando…" : freshnessLabel(updatedAt, Math.max(now, updatedAt))}</span>
          <button type="button" aria-label="Actualizar ahora" title="Actualizar ahora" onClick={onRefresh} disabled={refreshing}
            className={`${darkControl} min-w-11 inline-flex items-center justify-center text-ep-pass hover:bg-ep-ink-line disabled:opacity-65`}>
            <RefreshCw size={16} aria-hidden className={refreshing ? "motion-safe:animate-spin" : undefined} />
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Período del dashboard">
        <div role="group" aria-label="Períodos rápidos" className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
          {presets.map(preset => {
            const active = preset.period.kind === period.kind && preset.period.start === period.start;
            return (
              <button key={preset.label} type="button" aria-pressed={active} onClick={() => onPeriod(preset.period)}
                className={`${darkControl} rounded-full! border px-3 text-xs font-semibold transition-colors ${active ? "border-ep-magenta bg-ep-magenta text-white hover:border-ep-pass" : outline}`}>
                {preset.label}
              </button>
            );
          })}
        </div>
        <form key={`${period.kind}-${selectedMonth.year}-${selectedMonth.month}`}
          className="grid w-full grid-cols-[minmax(0,1fr)_4.75rem_auto] items-center gap-2 sm:flex sm:w-auto"
          onSubmit={event => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const params = new URLSearchParams({ period: "month", y: String(fields.get("year")), m: String(fields.get("month")) });
            onPeriod(periodFromParams(params, today));
          }}>
          <select name="month" aria-label="Mes" defaultValue={selectedMonth.month}
            className={`${darkControl} ${outline} min-w-0 px-2 text-xs capitalize scheme-dark sm:w-32`}>
            {months.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
          </select>
          <input name="year" type="number" min={2000} max={9998} required aria-label="Año" defaultValue={selectedMonth.year}
            className={`${darkControl} ${outline} min-w-0 px-2 text-xs scheme-dark sm:w-[4.75rem]`} />
          <button type="submit" className={`${darkControl} ${outline} px-3 text-xs font-semibold`}>Ir al mes</button>
        </form>
      </div>
    </header>
  );
}
