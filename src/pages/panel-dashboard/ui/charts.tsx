import { useQueries } from "@tanstack/react-query";
import { Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { EmptyState, Panel } from "@/shared/ui";
import { periodLabel, type Period } from "../period";
import { quoteCountOptions, type useExecutiveReport, type usePeriodMetrics } from "../queries";
import { SectionContent } from "./feedback";

const noSettled = "Aún no hay eventos liquidados en este período. Los eventos se liquidan desde la agenda del operador.";
const funnelStatuses = ["PAYMENT_STARTED", "EXPIRED", "CANCELLED"] as const;
const countFormat = new Intl.NumberFormat("es-PE");
const percentFormat = new Intl.NumberFormat("es-PE", { style: "percent", maximumFractionDigits: 1 });
const packageColors = ["--ep-magenta", "--ep-cobalt", "--ep-signal", "--ep-violet", "--ep-progress", "--ep-mute"];

type QuoteCounts = Pick<ReturnType<typeof usePeriodMetrics>, "quotes" | "converted">;
type Report = ReturnType<typeof useExecutiveReport>;
type RankingRow = { id: string; label: string; value: number };

function reportPeriod(report: Report) {
  return report.data && periodLabel({ kind: "month", start: `${report.data.period}-01` });
}

export function QuoteFunnel({ period, quoteCounts }: { period: Period; quoteCounts: QuoteCounts }) {
  const [started, expired, cancelled] = useQueries({ queries: funnelStatuses.map(status => quoteCountOptions(period, status)) });
  const { quotes, converted } = quoteCounts;
  const queries = [quotes, started, converted, expired, cancelled];
  const query = {
    error: queries.find(query => query.error)?.error ?? null,
    isPending: queries.some(query => query.isPending),
    refetch: () => Promise.allSettled(queries.map(query => query.refetch())),
  };
  const total = quotes.data ?? 0;
  const convertedCount = converted.data ?? 0;
  const paymentStartedCount = (started.data ?? 0) + convertedCount;
  const lost = (expired.data ?? 0) + (cancelled.data ?? 0);
  const steps = [
    { label: "Enviadas", value: total, previous: total, basis: "del total", color: "bg-ep-magenta" },
    { label: "Pago iniciado", value: paymentStartedCount, previous: total, basis: "de enviadas", color: "bg-ep-violet" },
    { label: "Convertidas", value: convertedCount, previous: paymentStartedCount, basis: "de los pagos iniciados", color: "bg-ep-cobalt" },
  ];

  return (
    <Panel aria-labelledby="quote-funnel" className="min-w-0 space-y-4 p-4! sm:p-6!">
      <div>
        <h2 id="quote-funnel" className="text-lg font-bold text-ep-ink">Embudo de cotizaciones</h2>
        <p className="mt-1 text-xs text-ep-mute">Etapas acumuladas por fecha del evento.</p>
      </div>
      <SectionContent query={query} skeletonClass="h-52">
        {total > 0 ? (
          <>
            <ol className="space-y-3" aria-label="Etapas y porcentaje de avance">
              {steps.map(({ label, value, previous, basis, color }) => (
                <li key={label} className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 tabular-nums">
                    <span className="text-sm font-semibold text-ep-ink">{label}</span>
                    <span className="text-xs text-ep-mute">
                      <strong className="text-sm text-ep-ink">{countFormat.format(value)}</strong>
                      {" · "}{percentFormat.format(previous === 0 ? 0 : value / previous)} {basis}
                    </span>
                  </div>
                  <div aria-hidden="true" className={`mx-auto h-4 rounded-sm ${color}`}
                    style={{ width: `${Math.min(value / total, 1) * 100}%` }} />
                </li>
              ))}
            </ol>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-ep-line pt-4 text-xs text-ep-mute">
              <strong className="rounded-sm bg-ep-neutral-field px-2 py-1 tabular-nums text-ep-body">Perdidas {countFormat.format(lost)}</strong>
              Vencidas y canceladas
            </p>
          </>
        ) : <EmptyState message="No hay cotizaciones con fecha de evento en este período." />}
      </SectionContent>
    </Panel>
  );
}

export function PackageChart({ report }: { report: Report }) {
  const rows = [...(report.data?.events_by_package ?? [])].sort((a, b) => b.events - a.events).map((row, index) => ({
    id: row.package_id,
    name: row.name,
    value: row.events,
    fill: `var(${packageColors[index % packageColors.length]})`,
  }));
  const total = rows.reduce((sum, row) => sum + row.value, 0);

  return (
    <Panel aria-labelledby="package-chart" className="min-w-0 space-y-4 p-4! sm:p-6!">
      <div>
        <h2 id="package-chart" className="text-lg font-bold text-ep-ink">Paquetes más vendidos</h2>
        <p className="mt-1 text-xs text-ep-mute">Eventos liquidados{report.data && ` · ${reportPeriod(report)}`}</p>
      </div>
      <SectionContent query={report} skeletonClass="mx-auto size-44 rounded-full!">
        {total > 0 ? (
          <div role="group" aria-label={`Distribución por paquete. ${countFormat.format(total)} ${total === 1 ? "evento liquidado" : "eventos liquidados"}.`}
            className="grid min-w-0 items-center gap-2 sm:grid-cols-[9rem_minmax(0,1fr)] xl:grid-cols-[11rem_minmax(0,1fr)] xl:gap-4">
            <div aria-hidden="true" className="relative mx-auto aspect-square w-40 sm:w-full">
              <ResponsiveContainer initialDimension={{ width: 160, height: 160 }}>
                <PieChart accessibilityLayer={false}>
                  <Pie data={rows} dataKey="value" nameKey="name" innerRadius="67%" outerRadius="96%"
                    stroke="var(--ep-pass)" strokeWidth={2} isAnimationActive={false} />
                  <Tooltip formatter={value => [countFormat.format(Number(value)), "Eventos"]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid content-center justify-items-center">
                <strong className="ep-cond text-4xl leading-none tracking-normal tabular-nums text-ep-ink">{countFormat.format(total)}</strong>
                <span className="mt-1 text-xs text-ep-mute">{total === 1 ? "evento" : "eventos"}</span>
              </div>
            </div>
            <ul aria-label="Eventos por paquete" className="min-w-0 divide-y divide-ep-line">
              {rows.map(row => (
                <li key={row.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 py-2 text-sm">
                  <span aria-hidden className="size-2.5 rounded-xs" style={{ backgroundColor: row.fill }} />
                  <span className="wrap-anywhere text-ep-body">{row.name}</span>
                  <strong className="tabular-nums text-ep-ink">{countFormat.format(row.value)}</strong>
                </li>
              ))}
            </ul>
          </div>
        ) : <EmptyState message={noSettled} />}
      </SectionContent>
    </Panel>
  );
}

function RankedList({ id, title, rows, report, emptyMessage = noSettled, barColor }: {
  id: string;
  title: string;
  rows: RankingRow[];
  report: Report;
  emptyMessage?: string;
  barColor: string;
}) {
  const ranked = [...rows].sort((a, b) => b.value - a.value);
  const max = ranked[0]?.value || 1;

  return (
    <Panel aria-labelledby={id} className="min-w-0 space-y-4 p-4! sm:p-6!">
      <div>
        <h2 id={id} className="text-lg font-bold text-ep-ink">{title}</h2>
        {report.data && <p className="mt-1 text-xs text-ep-mute">{reportPeriod(report)}</p>}
      </div>
      <SectionContent query={report} skeletonClass="h-28">
        {ranked.length ? (
          <ol className="space-y-2">
            {ranked.map(({ id, label, value }, index) => (
              <li key={id} className="grid grid-cols-[1.5rem_minmax(0,2fr)_minmax(2.5rem,1fr)_auto] items-center gap-2 text-sm">
                <span aria-hidden className="text-xs font-semibold tabular-nums text-ep-mute">{index + 1}</span>
                <span className="wrap-anywhere font-medium text-ep-body">{label}</span>
                <span aria-hidden className="h-1.5 rounded-sm bg-ep-neutral-field">
                  <span className={`block h-full rounded-sm ${barColor}`} style={{ width: `${value / max * 100}%` }} />
                </span>
                <strong className="min-w-6 text-right tabular-nums text-ep-ink">{countFormat.format(value)}</strong>
              </li>
            ))}
          </ol>
        ) : <EmptyState message={emptyMessage} />}
      </SectionContent>
    </Panel>
  );
}

export function DashboardRankings({ report }: { report: Report }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <RankedList id="ranked-extras" title="Extras más vendidos" report={report} barColor="bg-ep-magenta"
        emptyMessage={report.data?.events_by_package.length ? "No se vendieron extras en los eventos liquidados de este período." : noSettled}
        rows={report.data?.top_extras.map(row => ({ id: row.extra_id, label: row.name, value: row.times_hired })) ?? []} />
      <RankedList id="ranked-districts" title="Eventos por distrito" report={report} barColor="bg-ep-cobalt"
        rows={report.data?.events_by_district.map(row => ({ id: row.district, label: row.district, value: row.events })) ?? []} />
    </div>
  );
}
