import type { Period } from "../period";
import type { usePeriodMetrics } from "../queries";
import { DashboardSkeleton, SectionContent, type SectionQuery } from "./feedback";

const percentFormat = new Intl.NumberFormat("es-PE", { style: "percent", maximumFractionDigits: 1 });
const deltaFormat = new Intl.NumberFormat("es-PE", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });
const moneyFormat = new Intl.NumberFormat("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function conversionRate(total?: number, converted?: number) {
  if (total === undefined || converted === undefined) return undefined;
  return total === 0 ? 0 : converted / total;
}

function quoteQuery(total: SectionQuery, converted: SectionQuery): SectionQuery {
  return {
    isPending: total.isPending || converted.isPending,
    error: total.error ?? converted.error,
    refetch: () => Promise.allSettled([total.refetch(), converted.refetch()]),
  };
}

type Metric = {
  label: string;
  value?: number;
  previous?: number;
  context?: string;
  currentQuery: SectionQuery;
  comparisonQuery: SectionQuery;
  unit: "money" | "percent";
};

function MetricDelta({ value, previous, comparisonQuery, period }: Metric & { period: Period }) {
  if (comparisonQuery.isPending) return <DashboardSkeleton dark className="h-6 w-36" />;
  if (comparisonQuery.error) {
    return (
      <button type="button" onClick={() => void comparisonQuery.refetch()}
        className="min-h-11 rounded-sm text-xs font-semibold text-ep-pass underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">
        Reintentar comparación
      </button>
    );
  }

  const delta = previous && value !== undefined ? (value - previous) / Math.abs(previous) : undefined;
  const rounded = delta === undefined ? undefined : Math.round(delta * 1000) / 1000;
  const tone = rounded === undefined || rounded === 0
    ? "bg-ep-ink-line text-ep-rail-text"
    : rounded > 0 ? "bg-ep-success-field text-ep-success" : "bg-ep-danger-field text-ep-danger";

  return (
    <p className={`w-fit rounded-sm px-2 py-1 text-xs font-semibold tabular-nums ${tone}`}>
      {rounded === undefined
        ? "Sin base de comparación"
        : `${deltaFormat.format(rounded)} vs. ${period.kind === "month" ? "mes anterior" : "semana anterior"}`}
    </p>
  );
}

export function DashboardMetrics({ metrics, period }: { metrics: ReturnType<typeof usePeriodMetrics>; period: Period }) {
  const { pnl, previousPnl, collections, previousCollections, quotes, previousQuotes, converted, previousConverted } = metrics;
  const collected = collections.data?.collected;
  const profit = pnl.data;
  const cards: Metric[] = [
    {
      label: "Cobrado", value: collected?.total, previous: previousCollections.data?.collected.total,
      context: collected && `${collected.payments_count} ${collected.payments_count === 1 ? "pago verificado" : "pagos verificados"}`,
      currentQuery: collections, comparisonQuery: previousCollections, unit: "money",
    },
    {
      label: "Utilidad neta", value: profit?.net_profit, previous: previousPnl.data?.net_profit,
      context: profit && `Margen ${percentFormat.format(profit.profit_margin_percentage / 100)}`,
      currentQuery: pnl, comparisonQuery: previousPnl, unit: "money",
    },
    {
      label: "Conversión", value: conversionRate(quotes.data, converted.data),
      previous: conversionRate(previousQuotes.data, previousConverted.data),
      context: quotes.data !== undefined && converted.data !== undefined
        ? `${converted.data} de ${quotes.data} ${quotes.data === 1 ? "cotización" : "cotizaciones"}` : undefined,
      currentQuery: quoteQuery(quotes, converted), comparisonQuery: quoteQuery(previousQuotes, previousConverted), unit: "percent",
    },
  ];

  return (
    <section aria-label="Indicadores del período"
      className="grid divide-y divide-ep-ink-line border-y border-ep-ink-line md:grid-cols-3 md:divide-x md:divide-y-0">
      {cards.map(metric => (
        <div key={metric.label} className="min-w-0 space-y-2 py-4 md:px-4 first:md:pl-0 last:md:pr-0 xl:py-6 xl:pl-6">
          <h2 className="text-sm font-semibold text-ep-rail-text">{metric.label}</h2>
          <SectionContent query={metric.currentQuery} dark skeletonClass="h-24 w-4/5">
            <p className="ep-cond break-words text-5xl leading-none tracking-normal tabular-nums text-ep-pass xl:text-6xl">
              {metric.value === undefined ? "—" : metric.unit === "money" ? (
                <><span className="mr-1.5 text-2xl text-ep-rail-text xl:text-3xl">S/</span>{moneyFormat.format(metric.value)}</>
              ) : percentFormat.format(metric.value)}
            </p>
            {metric.context && <p className="text-sm text-ep-rail-text">{metric.context}</p>}
            <MetricDelta {...metric} period={period} />
          </SectionContent>
        </div>
      ))}
    </section>
  );
}
