import { useId } from "react";
import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatSoles } from "@/shared/lib/format";
import { periodLabel, type Period } from "../period";
import { useMonthlyCollections, type useExecutiveReport } from "../queries";
import { DashboardError, SectionContent } from "./feedback";

const shortMonth = new Intl.DateTimeFormat("es-PE", { month: "short", timeZone: "UTC" });

export default function DashboardTrend({ period, report }: {
  period: Period;
  report: ReturnType<typeof useExecutiveReport>;
}) {
  const collections = useMonthlyCollections(period);
  const fillId = useId();
  const profitByMonth = new Map(report.data?.net_profit_by_month.map(row => [row.period, row.net_profit]));
  const rows = collections.months.map(row => ({
    ...row,
    label: periodLabel({ kind: "month", start: `${row.period}-01` }),
    shortLabel: shortMonth.format(new Date(`${row.period}-01`)),
    profit: profitByMonth.get(row.period) ?? null,
  }));
  const hasProfit = rows.some(row => row.profit !== null);

  return (
    <figure className="min-w-0 space-y-2" aria-labelledby="monthly-trend">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="monthly-trend" className="text-sm font-semibold text-ep-pass">Evolución de 6 meses</h2>
        <ul aria-label="Series" className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ep-rail-text">
          <li className="flex items-center gap-2"><span aria-hidden className="w-4 border-t-2 border-ep-magenta-bright" />Cobrado</li>
          {hasProfit && <li className="flex items-center gap-2"><span aria-hidden className="w-4 border-t-2 border-dashed border-ep-signal" />Utilidad neta</li>}
        </ul>
      </figcaption>
      <SectionContent query={collections} dark skeletonClass="h-40">
        <div role="group" aria-label="Gráfico de evolución mensual en soles"
          className="h-40 w-full min-w-0 overflow-x-clip rounded-sm focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-ep-pass md:h-44">
          <ResponsiveContainer initialDimension={{ width: 300, height: 160 }}>
            <ComposedChart data={rows} margin={{ top: 16, right: 16, left: 16, bottom: 0 }}
              title={hasProfit ? "Cobros y utilidad neta por mes" : "Cobros por mes"}>
              <defs>
                <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--ep-magenta)" stopOpacity={0.72} />
                  <stop offset="100%" stopColor="var(--ep-magenta)" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <XAxis dataKey="shortLabel" axisLine={false} tickLine={false} tickMargin={8} interval={0}
                tick={{ fill: "var(--ep-rail-text)", fontSize: 12 }} />
              <YAxis hide domain={["auto", "auto"]} />
              <Tooltip
                cursor={{ stroke: "var(--ep-ink-mute)", strokeDasharray: "3 3" }}
                contentStyle={{ background: "var(--ep-ink-2)", borderColor: "var(--ep-ink-mute)", borderRadius: 8 }}
                labelStyle={{ color: "var(--ep-pass)" }} itemStyle={{ color: "var(--ep-pass)" }}
                labelFormatter={(_label, payload) => payload[0]?.payload.label}
                formatter={(value, name) => [formatSoles(Number(value)), name]}
              />
              <Area type="monotone" dataKey="collected" name="Cobrado" stroke="var(--ep-magenta-bright)"
                strokeWidth={3} fill={`url(#${fillId})`} isAnimationActive={false} />
              {hasProfit && <Line type="monotone" dataKey="profit" name="Utilidad neta" stroke="var(--ep-signal)"
                strokeWidth={1.75} strokeDasharray="5 4" dot={false} isAnimationActive={false} />}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <ul aria-label="Valores de la evolución mensual" className="sr-only">
          {rows.map(row => (
            <li key={row.period}>
              {row.label}. Cobrado {formatSoles(row.collected)}.
              {row.profit !== null && ` Utilidad neta ${formatSoles(row.profit)}.`}
            </li>
          ))}
        </ul>
      </SectionContent>
      {report.error && (
        <DashboardError dark error={new Error("No se pudo cargar la utilidad neta mensual.")}
          retry={() => void report.refetch()} />
      )}
    </figure>
  );
}
