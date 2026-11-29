"use client";

import { useEffect, useState } from "react";
import { listResources } from "@/entities/catalog/api";
import type { Resource } from "@/entities/catalog/types";
import { apiFetch } from "@/shared/api/client";
import { apiErrorMessage } from "@/shared/api/error-message";
import { downloadBase64Pdf } from "@/shared/lib/download";
import { formatSoles } from "@/shared/lib/format";
import { notify } from "@/shared/lib/notify";
import { Badge, Button, EmptyState, ErrorBanner, Field, Input, LoadingState, Select, Textarea } from "@/shared/ui";
import { ManualBookingFlow, type BookingInput } from "./bookings";

type Budget = {
  budget_id: string;
  generated_at: string;
  package_name: string;
  theme_name: string | null;
  duration_minutes: number;
  lines: { name: string; amount: string }[];
  services_subtotal: string;
  mobility_amount: string;
  total_amount: string;
  advance_amount: string;
  pending_balance: string;
  availability_status: "AVAILABLE" | "CONFLICT" | "REQUIRES_MANUAL_APPROVAL";
  simultaneous_count: number;
  pdf_base64: string;
};

const checkClass = "h-[1.125rem] w-[1.125rem] shrink-0 accent-ep-magenta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ep-magenta";

const statuses = {
  AVAILABLE: "Disponible al consultar",
  CONFLICT: "Inventario insuficiente para esa fecha",
  REQUIRES_MANUAL_APPROVAL: "Requiere aprobación de sobrecupo",
};

export function BudgetProcess() {
  const [packages, setPackages] = useState<Resource[]>([]);
  const [extras, setExtras] = useState<Resource[]>([]);
  const [packageId, setPackageId] = useState("");
  const [themeId, setThemeId] = useState("");
  const [clientTransport, setClientTransport] = useState(true);
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [budget, setBudget] = useState<Budget | null>(null);
  const [preparedRequest, setPreparedRequest] = useState<BookingInput | null>(null);
  const selectedPackage = packages.find(item => item.id === packageId) ?? packages[0];

  useEffect(() => {
    let cancelled = false;
    Promise.all([listResources("packages"), listResources("extras")])
      .then(([p, e]) => { if (!cancelled) { setPackages(p.items.filter(item => item.is_active)); setExtras(e.items.filter(item => item.is_active)); } })
      .catch(caught => { if (!cancelled) setError(apiErrorMessage(caught, "No se pudo cargar el catálogo.")); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  async function prepare(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPackage) return;
    const data = new FormData(event.currentTarget);
    setBusy(true); setError(null); setBudget(null);
    try {
      const body = {
        client_name: String(data.get("client_name")).trim(),
        address: String(data.get("address")).trim(),
        event_date: String(data.get("event_date")),
        start_time: String(data.get("start_time")),
        package_id: selectedPackage.id,
        theme_id: themeId || null,
        extra_ids: selectedExtras,
        client_provides_transport: clientTransport,
        manual_mobility_amount: clientTransport ? "0.00" : Number(data.get("mobility_amount")).toFixed(2),
        mobility_override_reason: clientTransport ? null : String(data.get("mobility_reason")).trim(),
      };
      const result = await apiFetch<Budget>("/budgets/prepare", { method: "POST", body });
      setPreparedRequest({ ...body, phone: String(data.get("phone")).trim(), district: String(data.get("district")).trim() });
      setBudget(result);
      notify.success("Presupuesto generado", { description: `${result.package_name} · Total ${formatSoles(result.total_amount)}` });
    } catch (caught) { notify.error("No se pudo generar el presupuesto", { description: apiErrorMessage(caught) }); }
    finally { setBusy(false); }
  }

  function download() {
    if (!budget) return;
    downloadBase64Pdf(budget.pdf_base64, `EventPro-presupuesto-${budget.budget_id}.pdf`);
  }

  return <div className="space-y-6">
    <ol className="grid gap-3 text-sm sm:grid-cols-3" aria-label="Proceso de presupuesto">
      {["1. Solicitud y presupuesto", "2. Comprobante y validación", "3. Reserva y contrato PDF"].map((step, index) => <li key={step} className={`rounded-lg border px-4 py-3 ${index === 0 ? "border-ep-ink font-semibold text-ep-ink" : "border-ep-line text-ep-mute"}`}>{step}</li>)}
    </ol>
    <ErrorBanner message={error} />
    {loading ? <LoadingState label="Cargando catálogo…" /> : !packages.length ? <EmptyState message="No hay paquetes activos disponibles. Crea uno en Paquetes y vuelve a abrir este módulo." /> : <form onSubmit={prepare} onChange={() => setBudget(null)} className="space-y-5">
      <fieldset disabled={busy} className="grid gap-4 disabled:opacity-60 sm:grid-cols-2">
        <Field label="Nombre del cliente"><Input name="client_name" required minLength={2} maxLength={120} placeholder="Nombre y apellido" /></Field>
        <Field label="Teléfono del cliente"><Input name="phone" type="tel" required pattern="\+?[0-9]{9,15}" maxLength={16} placeholder="+519XXXXXXXX" /></Field>
        <Field label="Distrito"><Input name="district" required minLength={2} maxLength={80} placeholder="Distrito del evento" /></Field>
        <Field label="Dirección del evento"><Input name="address" required minLength={5} maxLength={250} placeholder="Dirección y distrito" /></Field>
        <Field label="Fecha del evento"><Input name="event_date" type="date" required /></Field>
        <Field label="Hora de inicio (Lima)"><Input name="start_time" type="time" required /></Field>
        <Field label="Paquete"><Select value={selectedPackage?.id ?? ""} onChange={event => { setPackageId(event.target.value); setThemeId(""); }}>{packages.map(item => <option key={item.id} value={item.id}>{item.name} · {formatSoles(item.base_price)}</option>)}</Select></Field>
        <Field label="Temática compatible"><Select value={themeId} onChange={event => setThemeId(event.target.value)}><option value="">Sin temática</option>{selectedPackage?.compatible_themes?.filter(item => item.is_active !== false).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>
      </fieldset>
      <fieldset disabled={busy}><legend className="mb-2 text-sm font-semibold text-ep-ink">Extras</legend><div className="grid gap-2 sm:grid-cols-2">{extras.map(item => <label key={item.id} className="flex min-h-10 items-center gap-2 rounded-lg border border-ep-line px-3 py-2 text-sm text-ep-body"><input type="checkbox" className={checkClass} checked={selectedExtras.includes(item.id)} onChange={event => setSelectedExtras(event.target.checked ? [...selectedExtras, item.id] : selectedExtras.filter(id => id !== item.id))} />{item.name} · {formatSoles(item.sale_price)}</label>)}</div></fieldset>
      <div className="space-y-4 rounded-lg border border-ep-line bg-ep-wash p-4">
        <label className="flex items-start gap-2 text-sm text-ep-body"><input className={`mt-1 ${checkClass}`} type="checkbox" checked={clientTransport} onChange={event => setClientTransport(event.target.checked)} disabled={busy} /><span>El cliente proporcionará transporte de ida y vuelta para personal y equipos. La movilidad se exonera (S/ 0). Si no lo marcas, indica el importe de movilidad y su motivo.</span></label>
        {!clientTransport && <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Movilidad (S/)"><Input name="mobility_amount" type="number" inputMode="decimal" min="0.01" max="99999999.99" step="0.01" required disabled={busy} /></Field>
          <Field label="Motivo del importe de movilidad"><Textarea name="mobility_reason" required minLength={10} maxLength={500} rows={2} disabled={busy} placeholder="Ej.: distancia al distrito y peajes" /></Field>
        </div>}
      </div>
      <Button type="submit" disabled={busy}>{busy ? "Consultando disponibilidad y generando PDF…" : "Generar presupuesto"}</Button>
    </form>}
    {budget && <section aria-live="polite" className="space-y-4 rounded-lg border border-ep-ink bg-ep-wash p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="ep-cond text-xl text-ep-ink">Presupuesto generado</h3><Badge tone={budget.availability_status === "AVAILABLE" ? "success" : "warning"}>{statuses[budget.availability_status]}</Badge></div>
      <p className="text-sm text-ep-body">{budget.package_name} · {budget.duration_minutes} minutos{budget.theme_name && ` · ${budget.theme_name}`}</p>
      <dl className="space-y-2 text-sm text-ep-body">{budget.lines.map((line, index) => <div key={index} className="flex justify-between gap-4"><dt>{line.name}</dt><dd className="tabular-nums">{formatSoles(line.amount)}</dd></div>)}{[["Subtotal servicios", budget.services_subtotal], [preparedRequest?.client_provides_transport === false ? "Movilidad (importe manual)" : "Movilidad (transporte del cliente)", budget.mobility_amount], ["Total", budget.total_amount], ["Adelanto requerido (10%)", budget.advance_amount], ["Saldo previsto", budget.pending_balance]].map(([label, amount]) => <div key={label} className="flex justify-between gap-4 border-t border-ep-line pt-2"><dt className="font-semibold text-ep-ink">{label}</dt><dd className="tabular-nums text-ep-ink">{formatSoles(amount)}</dd></div>)}</dl>
      <p className="text-sm text-ep-body">Este presupuesto no reserva la fecha ni acredita un pago. {budget.availability_status !== "AVAILABLE" ? "Resuelve el conflicto o el sobrecupo antes de confirmar el servicio." : "La disponibilidad se revalida al confirmar el adelanto."}</p>
      <Button onClick={download}>Descargar presupuesto PDF</Button>
      <p className="text-xs text-ep-mute">Referencia: {budget.budget_id}</p>
    </section>}
    <ManualBookingFlow key={budget?.budget_id ?? "recent"} request={budget ? preparedRequest : null} advance={budget?.advance_amount} canRegister={budget?.availability_status === "AVAILABLE"} />
  </div>;
}
