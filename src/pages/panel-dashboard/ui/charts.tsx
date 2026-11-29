import { useQueries } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { EmptyState, Panel } from "@/shared/ui";
import { periodLabel, type Period } from "../period";
import { quoteCountOptions, useExecutiveReport, type usePeriodMetrics } from "../queries";
import type { ChartDatum } from "./bar-chart";
import { DashboardSkeleton, SectionContent, type SectionQuery } from "./feedback";

const DashboardBarChart = dynamic(() => import("./bar-chart"), {
  ssr: false,
  loading: () => <DashboardSkeleton className="h-44" />,
});

const noSettled = "Aún no hay eventos liquidados en este período. Los eventos se liquidan desde la agenda del operador.";
const funnelStatuses = ["PAYMENT_STARTED", "EXPIRED", "CANCELLED"] as const;
const shortMonth = new Intl.DateTimeFormat("es-PE", { month: "short", timeZone: "UTC" });
const countFormat = new Intl.NumberFormat("es-PE");
const percentFormat = new Intl.NumberFormat("es-PE", { style: "percent", maximumFractionDigits: 1 });

function ChartPanel({ title, description, query, rows, color, monetary, emptyMessage = noSettled }: {
  title: string;
  description?: string;
  query: SectionQuery;
  rows: ChartDatum[];
  color: string;
  monetary?: boolean;
  emptyMessage?: string;
}) {
  return (
    <Panel aria-label={title} className="min-w-0 space-y-3">
      <div>
        <h3 className="text-base font-bold text-ep-ink">{title}</h3>
        {description && <p className="mt-1 text-xs text-ep-mute">{description}</p>}
      </div>
      <SectionContent query={query} skeletonClass="h-44">
        {rows.length
          ? <DashboardBarChart title={title} data={rows} color={color} monetary={monetary} />
          : <EmptyState message={emptyMessage} />}
      </SectionContent>
    </Panel>
  );
}

type QuoteCounts = Pick<ReturnType<typeof usePeriodMetrics>, "quotes" | "converted">;

function QuoteFunnel({ period, quoteCounts }: { period: Period; quoteCounts: QuoteCounts }) {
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
    { label: "Enviadas", value: total, previous: total, basis: "del total" },
    { label: "Pago iniciado", value: paymentStartedCount, previous: total, basis: "de enviadas" },
    { label: "Convertidas", value: convertedCount, previous: paymentStartedCount, basis: "de los pagos iniciados" },
  ];

  return (
    <Panel aria-labelledby="quote-funnel" className="min-w-0 space-y-4">
      <div>
        <h3 id="quote-funnel" className="text-base font-bold text-ep-ink">Embudo de cotizaciones</h3>
        <p className="mt-1 text-xs text-ep-mute">Etapas acumuladas por fecha del evento. Cada porcentaje se calcula sobre la etapa anterior.</p>
      </div>
      <SectionContent query={query} skeletonClass="h-44">
        {total > 0 ? (
          <>
            <ol className="space-y-3">
              {steps.map(({ label, value, previous, basis }) => (
                <li key={label}>
                  <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 tabular-nums">
                    <span className="text-sm font-semibold text-ep-body">{label}</span>
                    <span className="text-xs text-ep-mute">
                      <strong className="text-sm text-ep-ink">{countFormat.format(value)}</strong>
                      {" · "}{percentFormat.format(previous === 0 ? 0 : value / previous)} {basis}
                    </span>
                  </div>
                  <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-sm bg-ep-neutral-field">
                    <div className="h-full rounded-sm bg-ep-progress" style={{ width: `${Math.min(value / total, 1) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ol>
            <p className="border-t border-ep-line pt-3 text-xs text-ep-mute">
              <strong className="tabular-nums text-ep-body">Perdidas: {countFormat.format(lost)}</strong>
              {" · Vencidas y canceladas"}
            </p>
          </>
        ) : <EmptyState message="No hay cotizaciones con fecha de evento en este período." />}
      </SectionContent>
    </Panel>
  );
}

export function DashboardCharts({ period, quoteCounts }: { period: Period; quoteCounts: QuoteCounts }) {
  const report = useExecutiveReport(period);
  const data = report.data;
  const reportMonth = data ? periodLabel({ kind: "month", start: `${data.period}-01` }) : undefined;
  const hasSettled = Boolean(data?.events_by_package.length);
  const profitRows = hasSettled || data?.net_profit_by_month.some(row => row.net_profit !== 0)
    ? data?.net_profit_by_month.map(row => ({
        label: periodLabel({ kind: "month", start: `${row.period}-01` }),
        shortLabel: shortMonth.format(new Date(`${row.period}-01`)),
        value: row.net_profit,
      })) ?? []
    : [];

  return (
    <section aria-labelledby="dashboard-charts" className="space-y-3">
      <h2 id="dashboard-charts" className="text-lg font-bold text-ep-ink">Reportes del período</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <ChartPanel title="Utilidad neta por mes" description={reportMonth && `Hasta ${reportMonth}`} query={report} rows={profitRows} color="var(--ep-chart-1)" monetary />
        <QuoteFunnel period={period} quoteCounts={quoteCounts} />
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <ChartPanel title="Eventos por paquete" description={reportMonth} query={report} rows={data?.events_by_package.map(row => ({ label: row.name, value: row.events })) ?? []} color="var(--ep-chart-3)" />
        <ChartPanel title="Extras más vendidos" description={reportMonth} query={report} rows={data?.top_extras.map(row => ({ label: row.name, value: row.times_hired })) ?? []} color="var(--ep-chart-4)" emptyMessage={hasSettled ? "No se vendieron extras en los eventos liquidados de este período." : noSettled} />
        <ChartPanel title="Eventos por distrito" description={reportMonth} query={report} rows={data?.events_by_district.map(row => ({ label: row.district, value: row.events })) ?? []} color="var(--ep-chart-2)" />
      </div>
    </section>
  );
}
