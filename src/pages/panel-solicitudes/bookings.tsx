"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/entities/auth/context";
import { fetchPaymentEvidence } from "@/entities/payment/api";
import { EVIDENCE_EXTENSION, detectEvidenceKind } from "@/entities/payment/evidence-type";
import type { PaymentValidationStatus } from "@/entities/payment/types";
import { quoteStatusLabels, type QuoteStatus } from "@/entities/quote/types";
import { apiFetch } from "@/shared/api/client";
import { apiErrorMessage } from "@/shared/api/error-message";
import { downloadBase64Pdf, triggerBlobDownload } from "@/shared/lib/download";
import { formatSoles } from "@/shared/lib/format";
import { notify } from "@/shared/lib/notify";
import { Badge, Button, EmptyState, ErrorBanner, Field, Input, LoadingState, Modal, Select, Textarea, type Tone } from "@/shared/ui";

export type BookingInput = {
  client_name: string;
  phone: string;
  address: string;
  district: string;
  event_date: string;
  start_time: string;
  package_id: string;
  theme_id: string | null;
  extra_ids: string[];
  client_provides_transport: boolean;
  manual_mobility_amount: string;
  mobility_override_reason: string | null;
};
type Booking = {
  quote_id: string;
  client_name: string;
  phone: string;
  package_name: string;
  event_date: string;
  start_time: string;
  total_amount: string;
  advance_amount: string;
  pending_balance: string;
  payment_id: string;
  payment_status: PaymentValidationStatus | string;
  quote_status: QuoteStatus | string;
  event_id: string | null;
  contract_id: string | null;
  contract_number: string | null;
  registered_by_user_id: string | null;
};

const PAGE_SIZE = 20;
const REASON_MIN = 10;
const REASON_MAX = 500;

const paymentStatusMeta: Record<PaymentValidationStatus, { label: string; tone: Tone }> = {
  PENDING_VERIFICATION: { label: "Adelanto pendiente de validación", tone: "warning" },
  REQUIRES_MANUAL_APPROVAL: { label: "Requiere aprobación de sobrecupo", tone: "warning" },
  VERIFIED: { label: "Adelanto verificado", tone: "success" },
  REJECTED: { label: "Comprobante rechazado", tone: "danger" },
  REFUND_PENDING: { label: "Reembolso pendiente", tone: "warning" },
  REFUNDED: { label: "Reembolsado", tone: "neutral" },
};

function paymentMeta(status: string): { label: string; tone: Tone } {
  return paymentStatusMeta[status as PaymentValidationStatus] ?? { label: "Estado de pago desconocido", tone: "neutral" };
}

function quoteLabel(status: string): string {
  return quoteStatusLabels[status as QuoteStatus] ?? "Estado de solicitud desconocido";
}

const needsOverbookingApproval = (booking: Booking) => booking.payment_status === "REQUIRES_MANUAL_APPROVAL";
const isConfirmable = (booking: Booking) => booking.payment_status === "PENDING_VERIFICATION" || needsOverbookingApproval(booking);

export function ManualBookingFlow({ request, advance, canRegister = false }: { request: BookingInput | null; advance?: string; canRegister?: boolean }) {
  const { user } = useAuth();
  const [items, setItems] = useState<Booking[]>([]);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [reason, setReason] = useState("");
  const [reasonForced, setReasonForced] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);
  const [quoteId] = useState(() => crypto.randomUUID());
  const refresh = useCallback(() => { setLoading(true); setReloadKey(key => key + 1); }, []);
  const goToPage = useCallback((next: number) => { setLoading(true); setPage(next); }, []);

  useEffect(() => {
    let cancelled = false;
    apiFetch<Booking[]>(`/manual-bookings?page=${page}&page_size=${PAGE_SIZE}`)
      .then(rows => { if (!cancelled) { setItems(rows); setLoadError(null); } })
      .catch(caught => { if (!cancelled) setLoadError(apiErrorMessage(caught, "No se pudieron cargar las solicitudes.")); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [page, reloadKey]);

  // The list endpoint returns a bare array without a total, so a full page means another one may follow.
  const hasNext = items.length === PAGE_SIZE;

  const selfRegistered = !!selected && !!user && selected.registered_by_user_id === user.id;
  const overbooking = !!selected && needsOverbookingApproval(selected);
  const reasonRequired = selfRegistered || overbooking || reasonForced;
  const trimmedReason = reason.trim();
  const reasonValid = !reasonRequired || (trimmedReason.length >= REASON_MIN && trimmedReason.length <= REASON_MAX);

  function openConfirm(booking: Booking) {
    setReason(""); setReasonForced(false); setDialogError(null); setSelected(booking);
  }

  function closeConfirm() {
    if (busy) return;
    setSelected(null); setDialogError(null);
  }

  async function register(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!request) return;
    const data = new FormData(event.currentTarget);
    const file = data.get("receipt_file");
    if (!(file instanceof File) || file.size === 0 || file.size > 5 * 1024 * 1024) { setFormError("Adjunta un comprobante de hasta 5 MiB."); return; }
    data.set("payload_json", JSON.stringify({ ...request, quote_id: quoteId, payment_method: data.get("payment_method"), paid_amount: data.get("paid_amount") }));
    data.delete("payment_method"); data.delete("paid_amount");
    setBusy(true); setFormError(null);
    try {
      await apiFetch<Booking>("/manual-bookings", { method: "POST", body: data });
      setRegistered(true);
      notify.success("Comprobante registrado", { description: "El encargado debe revisarlo y validar el adelanto para reservar." });
      if (page === 1) refresh(); else goToPage(1);
    } catch (caught) { notify.error("No se pudo registrar el adelanto", { description: apiErrorMessage(caught) }); }
    finally { setBusy(false); }
  }

  async function confirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected || !reasonValid) return;
    setBusy(true); setDialogError(null);
    const body = { receipt_verified: true, ...(overbooking ? { approve_overbooking: true } : {}), ...(reasonRequired ? { override_reason: trimmedReason } : {}) };
    try {
      const result = await apiFetch<Booking>(`/manual-bookings/${selected.quote_id}/confirm`, { method: "POST", body });
      setSelected(null);
      if (result.event_id) notify.success("Reserva confirmada", { description: `Evento creado y contrato ${result.contract_number} emitido. Ya puedes descargarlo.` });
      else notify.warning("Sin cupo disponible", { description: "El adelanto quedó pendiente: requiere aprobación de sobrecupo para reservar." });
      refresh();
    } catch (caught) {
      const message = apiErrorMessage(caught, "No se pudo confirmar la reserva.");
      // Reactive fallback: the backend demands a documented reason when the receipt was registered by the same user.
      if (!reasonRequired && /comprobante propio/i.test(message)) { setReasonForced(true); setDialogError("Registraste este comprobante: documenta el motivo para validarlo tú mismo."); }
      else { setDialogError(message); notify.error("No se pudo confirmar la reserva", { description: message }); }
    }
    finally { setBusy(false); }
  }

  async function receipt(booking: Booking) {
    setBusy(true);
    try {
      const blob = await fetchPaymentEvidence(booking.payment_id);
      const extension = EVIDENCE_EXTENSION[await detectEvidenceKind(blob)];
      triggerBlobDownload(blob, `comprobante-${booking.payment_id}.${extension}`);
    } catch (caught) { notify.error("No se pudo abrir el comprobante", { description: apiErrorMessage(caught) }); }
    finally { setBusy(false); }
  }

  async function contract(booking: Booking) {
    setBusy(true);
    try { const result = await apiFetch<{ filename: string; pdf_base64: string }>(`/manual-bookings/${booking.quote_id}/contract`); downloadBase64Pdf(result.pdf_base64, result.filename); }
    catch (caught) { notify.error("No se pudo descargar el contrato", { description: apiErrorMessage(caught) }); }
    finally { setBusy(false); }
  }

  return <div className="space-y-5 border-t border-ep-line pt-6">
    {request && canRegister && !registered && <form onSubmit={register} className="space-y-4 rounded-lg border border-ep-line p-4 sm:p-5"><h3 className="ep-cond text-lg text-ep-ink">Registrar comprobante del adelanto</h3><p className="text-[0.8125rem] text-ep-body">El pago quedará pendiente de revisión. Registrar un comprobante todavía no reserva el evento.</p><div className="grid gap-4 sm:grid-cols-2"><Field label="Medio de pago"><Select name="payment_method" disabled={busy}><option value="YAPE">Yape</option><option value="PLIN">Plin</option><option value="BANK_TRANSFER">Transferencia bancaria</option><option value="CASH">Efectivo</option></Select></Field><Field label="Importe recibido (S/)"><Input name="paid_amount" type="number" min="0.01" step="0.01" defaultValue={advance} required disabled={busy} /></Field></div><Field label="Comprobante (JPEG, PNG, WebP o PDF; máximo 5 MiB)"><Input name="receipt_file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required disabled={busy} /></Field><Button disabled={busy}>{busy ? "Registrando…" : "Registrar adelanto pendiente"}</Button></form>}
    <ErrorBanner message={formError} />
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="ep-cond text-lg text-ep-ink">Solicitudes y contratos recientes</h3><Button variant="ghost" disabled={busy || loading} onClick={refresh}>Actualizar</Button></div>
    <ErrorBanner message={loadError} />
    {loading && !items.length ? <LoadingState label="Cargando solicitudes…" /> : !items.length && page === 1 ? (loadError ? null : <EmptyState message="Genera un presupuesto y registra un comprobante para iniciar el proceso." />) : !items.length ? <EmptyState message="No hay más solicitudes en esta página." /> : <div className={`space-y-3 ${loading ? "opacity-60" : ""}`} aria-busy={loading}>{items.map(booking => {
      const status = paymentMeta(booking.payment_status);
      return <article key={booking.quote_id} className="space-y-3 rounded-lg border border-ep-line p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-semibold text-ep-ink">{booking.client_name} · {booking.package_name}</h4>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={booking.event_id ? "progress" : status.tone}>{booking.event_id ? "Reservado · contrato pendiente de firma" : status.label}</Badge>
            <Badge>{quoteLabel(booking.quote_status)}</Badge>
          </div>
        </div>
        <p className="text-sm tabular-nums text-ep-body">{booking.event_date} · {booking.start_time.slice(0, 5)} · Total {formatSoles(booking.total_amount)} · Adelanto {formatSoles(booking.advance_amount)}</p>
        {!booking.event_id && needsOverbookingApproval(booking) && <p className="text-sm text-ep-body">No hay cupo para esa fecha. Aprueba el sobrecupo con un motivo documentado o gestiónalo en <Link href="/panel/sobrecupo" className="font-semibold text-ep-magenta underline underline-offset-2">Sobrecupo</Link>.</p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" disabled={busy} onClick={() => receipt(booking)}>Ver comprobante</Button>
          {booking.contract_id ? <Button disabled={busy} onClick={() => contract(booking)}>Descargar contrato</Button> : isConfirmable(booking) && <Button disabled={busy} onClick={() => openConfirm(booking)}>{needsOverbookingApproval(booking) ? "Aprobar sobrecupo" : "Validar adelanto y reservar"}</Button>}
        </div>
        {booking.event_id && <p className="text-xs text-ep-mute">Evento: {booking.event_id} · Contrato: {booking.contract_number}</p>}
      </article>;
    })}</div>}
    {(page > 1 || hasNext) && <nav aria-label="Paginación de solicitudes" className="flex items-center justify-between gap-3"><Button variant="ghost" disabled={loading || page === 1} onClick={() => goToPage(page - 1)}>Anterior</Button><span className="text-sm tabular-nums text-ep-mute" aria-live="polite">Página {page}</span><Button variant="ghost" disabled={loading || !hasNext} onClick={() => goToPage(page + 1)}>Siguiente</Button></nav>}
    <Modal open={!!selected} title={overbooking ? "Aprobar sobrecupo y reservar" : "Validar adelanto y reservar"} onClose={closeConfirm}>
      <form onSubmit={confirm} className="space-y-4">
        <p className="text-sm text-ep-body">{overbooking ? "No hay cupo para esa fecha. Al aprobar, se reserva el evento como sobrecupo autorizado y se genera el contrato." : "Al confirmar, se revalida disponibilidad, se reserva el evento y se genera el contrato automáticamente."}</p>
        <label className="flex items-start gap-2 text-sm text-ep-body"><input type="checkbox" required disabled={busy} className="mt-1 h-[1.125rem] w-[1.125rem] accent-ep-magenta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ep-magenta" /><span>Revisé el comprobante y comprobé la recepción de {formatSoles(selected?.advance_amount)}. El archivo por sí solo no confirma una transferencia.</span></label>
        {reasonRequired && <div className="space-y-1">
          <Field label={overbooking ? "Motivo de la aprobación del sobrecupo" : "Motivo de la validación propia"}><Textarea value={reason} onChange={event => setReason(event.target.value)} required minLength={REASON_MIN} maxLength={REASON_MAX} rows={3} disabled={busy} aria-describedby="reason-help" autoFocus /></Field>
          <p id="reason-help" className="flex justify-between gap-3 text-xs text-ep-mute"><span>{selfRegistered || reasonForced ? "Registraste este comprobante; el motivo queda en la auditoría. " : ""}Entre {REASON_MIN} y {REASON_MAX} caracteres.</span><span className="tabular-nums">{trimmedReason.length}/{REASON_MAX}</span></p>
        </div>}
        <ErrorBanner message={dialogError} />
        <Button disabled={busy || !reasonValid}>{busy ? "Reservando y generando contrato…" : overbooking ? "Aprobar sobrecupo" : "Confirmar validación"}</Button>
      </form>
    </Modal>
  </div>;
}
