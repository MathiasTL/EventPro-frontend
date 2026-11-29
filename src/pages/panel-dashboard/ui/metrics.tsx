import { Banknote, CircleDollarSign, ReceiptText, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import { formatSoles } from "@/shared/lib/format";
import { Badge, Panel } from "@/shared/ui";
import type { Period } from "../period";
import type { usePeriodMetrics } from "../queries";
import { SectionContent, type SectionQuery } from "./feedback";

const numberFormat = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 1 });
const deltaFormat = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 1, signDisplay: "exceptZero" });
const percentFormat = new Intl.NumberFormat("es-PE", { style: "percent", maximumFractionDigits: 1 });

function conversionRate(total?: number, converted?: number) {
  if (total === undefined || converted === undefined) return undefined;
  return total === 0 ? 0 : converted / total;
}

type Metric = {
  label: string;
  icon: LucideIcon;
  value?: number;
  previous?: number;
  format: (value: number) => string;
  query: SectionQuery;
  description?: string;
  breakdown?: { label: string; value: string }[];
  lowerIsBetter?: boolean;
};

export function DashboardMetrics({ metrics, period }: { metrics: ReturnType<typeof usePeriodMetrics>; period: Period }) {
  const { pnl, previousPnl, collections, previousCollections, quotes, previousQuotes, converted, previousConverted } = metrics;
  const profit = pnl.data;
  const lastProfit = previousPnl.data;
  const collected = collections.data?.collected;
  const cards: Metric[] = [
    {
      label: "Ingresos cobrados", icon: Wallet, value: collected?.total,
      previous: previousCollections.data?.collected.total, query: collections, format: formatSoles,
      description: "Pagos verificados",
      breakdown: collected ? [
        { label: "Adelantos", value: formatSoles(collected.advance) },
        { label: "Saldos", value: formatSoles(collected.balance) },
        { label: "Horas extra", value: formatSoles(collected.extension) },
      ] : [],
    },
    {
      label: "Utilidad neta", icon: TrendingUp, value: profit?.net_profit,
      previous: lastProfit?.net_profit, query: pnl, format: formatSoles,
      description: "Ingresos brutos menos costos directos",
      breakdown: profit ? [
        { label: "Ingresos brutos", value: formatSoles(profit.gross_revenue) },
        { label: "Costos directos", value: formatSoles(profit.direct_costs.total_costs) },
        { label: "Margen de utilidad", value: percentFormat.format(profit.profit_margin_percentage / 100) },
      ] : [],
    },
    { label: "Cotizaciones del período", icon: ReceiptText, value: quotes.data, previous: previousQuotes.data, query: quotes, format: numberFormat.format, description: "Por fecha del evento" },
    {
      label: "Tasa de conversión", icon: TrendingUp,
      value: conversionRate(quotes.data, converted.data),
      previous: conversionRate(previousQuotes.data, previousConverted.data),
      query: {
        isPending: quotes.isPending || converted.isPending,
        error: quotes.error ?? converted.error,
        refetch: () => Promise.allSettled([quotes.refetch(), converted.refetch()]),
      },
      format: percentFormat.format,
      description: "Convertidas del total de cotizaciones",
    },
    { label: "Ingresos brutos", icon: Banknote, value: profit?.gross_revenue, previous: lastProfit?.gross_revenue, query: pnl, format: formatSoles },
    { label: "Costos directos", icon: CircleDollarSign, value: profit?.direct_costs.total_costs, previous: lastProfit?.direct_costs.total_costs, query: pnl, format: formatSoles, lowerIsBetter: true },
  ];

  return (
    <section aria-label="Indicadores del período" className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {cards.map(({ icon: Icon, ...metric }) => {
        const { value, previous, description, label, breakdown, lowerIsBetter } = metric;
        const hero = breakdown !== undefined;
        const delta = previous && value !== undefined ? (value - previous) / Math.abs(previous) * 100 : undefined;
        const roundedDelta = delta === undefined ? undefined : Math.round(delta * 10) / 10;
        const direction = (roundedDelta ?? 0) * (lowerIsBetter ? -1 : 1);
        return (
          <Panel key={label} className={`flex min-w-0 flex-col p-4! ${hero ? "xl:row-span-2 xl:p-6!" : ""}`}>
            <div className="mb-3 flex items-center gap-2.5">
              <span className={`grid shrink-0 place-items-center rounded-lg ${hero ? "size-10 bg-ep-progress-field text-ep-progress" : "size-8 bg-ep-neutral-field text-ep-body"}`}>
                <Icon aria-hidden size={hero ? 21 : 17} strokeWidth={1.75} />
              </span>
              <h2 className="text-sm font-semibold text-ep-body">{label}</h2>
            </div>
            <SectionContent query={metric.query} skeletonClass={hero ? "h-24" : "h-14"}>
              <div>
                <p className={`font-bold break-words tabular-nums text-ep-ink ${hero ? "text-3xl 2xl:text-4xl" : "text-2xl"}`}>
                  {value === undefined ? "—" : metric.format(value)}
                </p>
                {description && <p className="mt-1 text-xs text-ep-mute">{description}</p>}
              </div>
              <div className="mt-2">
                <Badge tone={direction === 0 ? "neutral" : direction > 0 ? "success" : "danger"}>
                  {roundedDelta === undefined
                    ? <span aria-label="Comparación no disponible">—</span>
                    : `${deltaFormat.format(roundedDelta)}% vs ${period.kind === "month" ? "mes anterior" : "semana anterior"}`}
                </Badge>
              </div>
              {breakdown && breakdown.length > 0 && (
                <div className="mt-auto pt-4">
                  <dl className="space-y-2 border-t border-ep-line pt-3 text-xs">
                    {breakdown.map(item => (
                      <div key={item.label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <dt className="text-ep-body">{item.label}</dt>
                        <dd className="font-semibold tabular-nums text-ep-ink">{item.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </SectionContent>
          </Panel>
        );
      })}
    </section>
  );
}
