import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { FinancialCollectionsSummary } from "@/widgets/financial-collections-summary";
import { FinancialKpiSummary } from "@/widgets/financial-kpi-summary/FinancialKpiSummary";
import { formatSoles } from "@/shared/lib/format";
import { Panel, Table } from "@/shared/ui";
import type { usePeriodMetrics } from "../queries";
import { SectionContent } from "./feedback";

export function FinancialDetail({ metrics }: { metrics: ReturnType<typeof usePeriodMetrics> }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <section className="overflow-hidden rounded-lg border border-ep-line bg-ep-pass">
      <h2>
        <button id={`${id}-trigger`} type="button" aria-expanded={open} aria-controls={id}
          onClick={() => setOpen(value => !value)}
          className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left text-base font-bold text-ep-ink hover:bg-ep-wash focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ep-magenta sm:px-6">
          {open ? "Ocultar detalle financiero" : "Ver detalle financiero"}
          <ChevronDown aria-hidden size={20} className={`shrink-0 motion-safe:transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </h2>
      <div id={id} role="region" aria-labelledby={`${id}-trigger`} hidden={!open}>
        {open && <FinancialDetailContent metrics={metrics} />}
      </div>
    </section>
  );
}

function FinancialDetailContent({ metrics }: { metrics: ReturnType<typeof usePeriodMetrics> }) {
  const { pnl: pnlQuery, collections } = metrics;
  const pnl = pnlQuery.data;
  return (
    <div className="space-y-4 border-t border-ep-line p-4 sm:p-6">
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
    </div>
  );
}
