import { RefreshCw } from "lucide-react";
import { Button, FilterBar, Input, PageHeader, Select } from "@/shared/ui";
import { startOfWeek } from "@/shared/lib/date";
import { monthParts, monthPeriod, periodFromParams, periodLabel, previousPeriod, type Period } from "../period";

const months = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat("es-PE", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, index, 1))),
);

export function DashboardFilters({ today, period, onPeriod, onRefresh, refreshing }: {
  today: string;
  period: Period;
  onPeriod: (period: Period) => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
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
    <div className="sticky top-12 z-20 -mx-4 space-y-3 border-b border-ep-line bg-ep-wash px-4 pb-3 pt-2 lg:top-0 lg:-mx-7 lg:px-7 lg:pt-3">
      <PageHeader
        title="Dashboard"
        description={periodLabel(period)}
        actions={
          <Button type="button" variant="ghost" aria-label="Actualizar dashboard" onClick={onRefresh} disabled={refreshing}>
            <RefreshCw size={16} aria-hidden className={refreshing ? "motion-safe:animate-spin" : undefined} />
            <span className="ml-2">Actualizar</span>
          </Button>
        }
      />
      <FilterBar aria-label="Período del dashboard" className="p-2!">
        <div role="group" aria-label="Períodos rápidos" className="grid w-full grid-cols-2 gap-1 sm:flex sm:w-auto sm:flex-wrap">
          {presets.map(preset => {
            const active = preset.period.kind === period.kind && preset.period.start === period.start;
            return (
              <Button key={preset.label} type="button" variant={active ? "primary" : "ghost"} aria-pressed={active} onClick={() => onPeriod(preset.period)}>
                {preset.label}
              </Button>
            );
          })}
        </div>
        <form key={`${period.kind}-${selectedMonth.year}-${selectedMonth.month}`} className="grid w-full grid-cols-[minmax(0,1fr)_5.5rem_auto] items-center gap-2 sm:flex sm:w-auto" onSubmit={event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const params = new URLSearchParams({
            period: "month",
            y: String(fields.get("year")),
            m: String(fields.get("month")),
          });
          onPeriod(periodFromParams(params, today));
        }}>
          <Select name="month" aria-label="Mes" defaultValue={selectedMonth.month} className="min-w-0 capitalize sm:w-36!">
            {months.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
          </Select>
          <Input name="year" type="number" min={2000} max={9998} required aria-label="Año" defaultValue={selectedMonth.year} className="min-w-0 sm:w-[5.5rem]!" />
          <Button type="submit" variant="ghost" className="shrink-0">Ir al mes</Button>
        </form>
      </FilterBar>
    </div>
  );
}
