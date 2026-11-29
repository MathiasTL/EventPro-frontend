"use client";

import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatSoles } from "@/shared/lib/format";
import { Table } from "@/shared/ui";

export type ChartDatum = { label: string; value: number; shortLabel?: string };
const axisStyle = { fill: "var(--ep-body)", fontSize: 11 };
const shortMoney = new Intl.NumberFormat("es-PE", { notation: "compact", maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat("es-PE");

export default function DashboardBarChart({ title, data, color, monetary = false }: {
  title: string;
  data: ChartDatum[];
  color: string;
  monetary?: boolean;
}) {
  const chartData = data.map((row, index) => ({ ...row, index }));
  const formatValue = monetary ? formatSoles : integer.format;
  const categoryTick = (index: number) => {
    const label = data[index]?.shortLabel ?? data[index]?.label ?? "";
    return label.length > 16 ? `${label.slice(0, 15)}…` : label;
  };

  return (
    <div role="group" aria-label={title}>
      <div aria-hidden="true" className="max-h-72 overflow-y-auto">
        <ResponsiveContainer width="100%" height={monetary ? 232 : Math.max(144, 30 + data.length * 38)} initialDimension={{ width: 300, height: 170 }}>
          <BarChart
            data={chartData}
            layout={monetary ? "horizontal" : "vertical"}
            margin={{ top: 8, right: monetary ? 8 : 44, bottom: 0, left: 0 }}
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={!monetary} horizontal={monetary} stroke="var(--ep-line)" />
            {monetary ? (
              <>
                <XAxis dataKey="index" tickFormatter={categoryTick} type="category" tick={axisStyle} tickLine={false} />
                <YAxis width={62} tick={axisStyle} tickLine={false} tickFormatter={value => `S/ ${shortMoney.format(value)}`} />
              </>
            ) : (
              <>
                <XAxis type="number" allowDecimals={false} tick={axisStyle} tickLine={false} />
                <YAxis dataKey="index" tickFormatter={categoryTick} type="category" tick={axisStyle} width={102} tickLine={false} />
              </>
            )}
            <Tooltip
              cursor={{ fill: "var(--ep-wash)" }}
              contentStyle={{ background: "var(--ep-pass)", borderColor: "var(--ep-line)", color: "var(--ep-ink)" }}
              labelFormatter={index => data[Number(index)]?.label ?? ""}
              formatter={value => [formatValue(Number(value)), monetary ? "Utilidad neta" : "Total"]}
            />
            <Bar dataKey="value" fill={color} maxBarSize={monetary ? 55 : 20} isAnimationActive={false}>
              {!monetary && <LabelList dataKey="value" position="right" fill="var(--ep-body)" fontSize={11} />}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="sr-only">
        <Table head={["Categoría", monetary ? "Utilidad neta" : "Total"]}>
          {data.map((row, index) => (
            <tr key={index}><td>{row.label}</td><td>{formatValue(row.value)}</td></tr>
          ))}
        </Table>
      </div>
    </div>
  );
}
