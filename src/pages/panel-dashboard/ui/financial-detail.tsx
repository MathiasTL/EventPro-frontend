import { FinancialCollectionsSummary } from "@/widgets/financial-collections-summary";
import { FinancialKpiSummary } from "@/widgets/financial-kpi-summary/FinancialKpiSummary";
import { formatSoles } from "@/shared/lib/format";
import { Panel, Table } from "@/shared/ui";
import type { usePeriodMetrics } from "../queries";
import { SectionContent } from "./feedback";

export function FinancialDetail({ metrics }: { metrics: ReturnType<typeof usePeriodMetrics> }) {
  const { pnl: pnlQuery, collections } = metrics;
  const pnl = pnlQuery.data;
  return (
    <section aria-labelledby="dashboard-finance" className="space-y-3">
      <h2 id="dashboard-finance" className="text-lg font-bold text-ep-ink">Detalle financiero</h2>
      <SectionContent query={pnlQuery}>
        {pnl && <>
          <FinancialKpiSummary pnl={pnl} />
          <Panel>
            <h3 className="mb-1 text-lg font-semibold text-ep-ink">Detalle de costos directos</h3>
            <p className="mb-4 text-sm text-ep-body">Período consultado · {pnl.period}</p>
            <Table head={["Concepto", "Importe"]}>
              <tr>
                <td className="px-4 py-3">Paquetes (costo fijo)</td>
                <td className="px-4 py-3">{formatSoles(pnl.direct_costs.fixed_packages_cost)}</td>
              </tr>
              <tr>
                <td className="px-4 py-3">Extras (costo fijo)</td>
                <td className="px-4 py-3">{formatSoles(pnl.direct_costs.fixed_extras_cost)}</td>
              </tr>
              <tr>
                <td className="px-4 py-3">Movilidad operativa</td>
                <td className="px-4 py-3">{formatSoles(pnl.direct_costs.mobility_operational_cost)}</td>
              </tr>
              <tr className="font-semibold">
                <td className="px-4 py-3">Total costos directos</td>
                <td className="px-4 py-3">{formatSoles(pnl.direct_costs.total_costs)}</td>
              </tr>
            </Table>
          </Panel>
        </>}
      </SectionContent>
      <SectionContent query={collections}>
        {collections.data && <FinancialCollectionsSummary collections={collections.data} loading={false} error={null} />}
      </SectionContent>
    </section>
  );
}
