import Link from "next/link";
import { ArrowUpRight, CalendarDays, Layers, MessagesSquare, Wallet } from "lucide-react";
import type { PaymentRead } from "@/entities/payment/types";
import { addDays, formatLongDate, formatLimaDateTime } from "@/shared/lib/date";
import { formatSoles } from "@/shared/lib/format";
import { EmptyState, Panel } from "@/shared/ui";
import type { useCurrentOperations } from "../queries";
import { SectionContent } from "./feedback";

type Operations = ReturnType<typeof useCurrentOperations>;

const paymentsHref = "/panel/pagos";
const overbookingHref = "/panel/sobrecupo";
const scheduleHref = "/panel/cronograma";
const rowLink = "flex min-h-11 items-center gap-3 rounded-md py-2 text-sm font-semibold text-ep-ink hover:text-ep-magenta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ep-magenta";

export function OperationsSnapshot({ operations, today }: { operations: Operations; today: string }) {
  const { validation, overbooking, schedule, unread } = operations;
  const lastDay = addDays(today, 6);
  const stats = [
    { label: "Pagos por validar", href: paymentsHref, icon: Wallet, query: validation, value: validation.data?.total },
    { label: "Sobrecupos pendientes", href: overbookingHref, icon: Layers, query: overbooking, value: overbooking.data?.total },
    { label: "Eventos próximos 7 días", href: scheduleHref, icon: CalendarDays, query: schedule, value: schedule.data?.filter(event => event.event_date <= lastDay).length },
    { label: "Conversaciones sin leer", href: "/panel/conversations", icon: MessagesSquare, query: unread, value: unread.data },
  ];

  return (
    <section aria-labelledby="dashboard-now" className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="dashboard-now" className="text-lg font-bold text-ep-ink">Ahora</h2>
        <p className="text-xs text-ep-mute">Estado actual, independiente del período seleccionado</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, href, icon: Icon, query, value }) => (
          <Panel key={href} className="min-w-0 p-3!">
            <Link href={href} className={rowLink}>
              <Icon aria-hidden size={18} className="shrink-0 text-ep-body" />
              <span className="flex-1">{label}</span>
              <ArrowUpRight aria-hidden size={15} className="shrink-0" />
            </Link>
            <SectionContent query={query} skeletonClass="h-7 w-16">
              <p className="pl-[30px] text-2xl font-bold tabular-nums text-ep-ink">{value ?? "—"}</p>
            </SectionContent>
          </Panel>
        ))}
      </div>
    </section>
  );
}

function PendingRows({ query, label, href }: { query: Operations["validation"]; label: string; href: string }) {
  return (
    <div>
      <Link href={href} className={rowLink}>
        {label}
        <ArrowUpRight aria-hidden size={15} />
      </Link>
      <SectionContent query={query}>
        {query.data?.items.length ? (
          <ul className="divide-y divide-ep-line">
            {query.data.items.map((payment: PaymentRead) => (
              <li key={payment.payment_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
                <span className="text-ep-body tabular-nums">{formatLimaDateTime(payment.created_at)}</span>
                <span className="font-semibold tabular-nums text-ep-ink">{formatSoles(payment.amount)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ep-mute">Sin pendientes.</p>}
      </SectionContent>
    </div>
  );
}

export function OperationLists({ operations }: { operations: Operations }) {
  const upcoming = operations.schedule.data?.slice(0, 5);

  return (
    <div className="grid items-start gap-3 md:grid-cols-2">
      <Panel aria-labelledby="dashboard-upcoming" className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 id="dashboard-upcoming" className="text-lg font-bold text-ep-ink">Próximos eventos</h2>
          <Link href={scheduleHref} className={rowLink}>Ver cronograma <ArrowUpRight aria-hidden size={15} /></Link>
        </div>
        <SectionContent query={operations.schedule} skeletonClass="h-44">
          {upcoming?.length ? (
            <ul className="divide-y divide-ep-line">
              {upcoming.map(event => (
                <li key={event.event_id} className="py-3 first:pt-0">
                  <p className="text-sm font-semibold text-ep-ink">{event.package_name}</p>
                  <p className="mt-1 text-xs text-ep-body">{[event.client_name, event.district].filter(Boolean).join(" · ")}</p>
                  <time dateTime={`${event.event_date}T${event.start_time}-05:00`} className="mt-1 block text-xs tabular-nums text-ep-mute">
                    {formatLongDate(event.event_date)} · {event.start_time}
                  </time>
                </li>
              ))}
            </ul>
          ) : <EmptyState message="No hay próximos eventos en el cronograma." />}
        </SectionContent>
      </Panel>
      <Panel aria-labelledby="dashboard-pending" className="min-w-0 space-y-3">
        <h2 id="dashboard-pending" className="text-lg font-bold text-ep-ink">Pendientes</h2>
        <PendingRows query={operations.validation} label="Pagos por validar" href={paymentsHref} />
        <PendingRows query={operations.overbooking} label="Sobrecupos pendientes" href={overbookingHref} />
      </Panel>
    </div>
  );
}
