import type { FinancialPnlQuery } from "@/entities/financial/api";
import { addDays, startOfWeek } from "@/shared/lib/date";

export type Period = { kind: "month" | "week"; start: string };

const monthFormatter = new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric", timeZone: "UTC" });

export function monthStart(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

export function monthPeriod(day: string): Period {
  return { kind: "month", start: monthStart(day) };
}

function isoWeek(start: string) {
  const year = Number(addDays(start, 3).slice(0, 4));
  const first = startOfWeek(`${year}-01-04`);
  const days = (Date.parse(start) - Date.parse(first)) / 86_400_000;
  return { year, week: days / 7 + 1 };
}

export function periodFromParams(params: Pick<URLSearchParams, "get">, today: string): Period {
  const year = Number(params.get("y"));
  if (!Number.isInteger(year) || year < 2000 || year > 9998) return monthPeriod(today);

  if (params.get("period") === "week") {
    const week = Number(params.get("w"));
    if (Number.isInteger(week) && week >= 1 && week <= 53) {
      const start = addDays(startOfWeek(`${year}-01-04`), (week - 1) * 7);
      if (isoWeek(start).year === year) return { kind: "week", start };
    }
  }
  if (params.get("period") === "month") {
    const month = Number(params.get("m"));
    if (Number.isInteger(month) && month >= 1 && month <= 12) {
      return { kind: "month", start: `${year}-${String(month).padStart(2, "0")}-01` };
    }
  }
  return monthPeriod(today);
}

export function monthParts(start: string) {
  const [year, month] = start.split("-").map(Number);
  return { year, month };
}

export function financialPeriod(period: Period): FinancialPnlQuery {
  if (period.kind === "week") return { period_type: "WEEKLY", ...isoWeek(period.start) };
  return { period_type: "MONTHLY", ...monthParts(period.start) };
}

export function previousPeriod(period: Period): Period {
  return period.kind === "week"
    ? { kind: "week", start: addDays(period.start, -7) }
    : monthPeriod(addDays(period.start, -1));
}

export function periodDates(period: Period) {
  const { year, month } = monthParts(period.start);
  const monthEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return { from_date: period.start, to_date: period.kind === "week" ? addDays(period.start, 6) : monthEnd };
}

export function periodParams(period: Period): string {
  if (period.kind === "week") {
    const { year, week } = isoWeek(period.start);
    return `period=week&y=${year}&w=${week}`;
  }
  const { year, month } = monthParts(period.start);
  return `period=month&y=${year}&m=${month}`;
}

export function periodLabel(period: Period): string {
  if (period.kind === "week") {
    const { year, week } = isoWeek(period.start);
    return `Semana ${week} · ${year}`;
  }
  const [month, year] = monthFormatter.formatToParts(new Date(period.start))
    .filter(part => part.type === "month" || part.type === "year")
    .map(part => part.value);
  return `${month[0].toUpperCase()}${month.slice(1)} ${year}`;
}
