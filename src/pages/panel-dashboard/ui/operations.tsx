import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { addDays, formatLongDate, formatLimaDateTime } from "@/shared/lib/date";
import { formatSoles } from "@/shared/lib/format";
import { EmptyState, Panel } from "@/shared/ui";
import type { useCurrentOperations } from "../queries";
import { SectionContent } from "./feedback";

type Operations = ReturnType<typeof useCurrentOperations>;

const paymentsHref = "/panel/pagos";
const overbookingHref = "/panel/sobrecupo";
const scheduleHref = "/panel/cronograma";
const weekday = new Intl.DateTimeFormat("es-PE", { weekday: "short", timeZone: "UTC" });
const rowLink = "inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold text-ep-ink hover:text-ep-magenta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ep-magenta";

export function OperationsSnapshot({ operations, today }: { operations: Operations; today: string }) {
  const { validation, overbooking, schedule, unread } = operations;
  const lastDay = addDays(today, 6);
  const stats = [
    { label: "Pagos por validar", href: paymentsHref, query: validation, value: validation.data?.total,
      band: "bg-ep-magenta", active: "bg-ep-magenta-field hover:bg-ep-magenta-field/65" },
    { label: "Sobrecupos pendientes", href: overbookingHref, query: overbooking, value: overbooking.data?.total,
      band: "bg-ep-signal", active: "bg-ep-signal-field hover:bg-ep-signal-field/65" },
    { label: "Eventos próximos 7 días", href: scheduleHref, query: schedule,
      value: schedule.data?.filter(event => event.event_date <= lastDay).length,
      band: "bg-ep-cobalt", active: "bg-ep-cobalt-field hover:bg-ep-cobalt-field/65" },
    { label: "Conversaciones sin leer", href: "/panel/conversations", query: unread, value: unread.data,
      band: "bg-ep-ink", active: "bg-ep-neutral-field hover:bg-ep-neutral-field/65" },
  ];

  return (
    <section aria-labelledby="dashboard-now" className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 id="dashboard-now" className="text-lg font-bold text-ep-ink">Ahora</h2>
        <p className="text-xs text-ep-mute">Estado actual, independiente del período seleccionado</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4">
        {stats.map(({ label, href, query, value, band, active }) => {
          const actionable = (value ?? 0) > 0;
          return (
            <div key={href} className={`relative min-w-0 rounded-lg border border-ep-line pl-2 ${actionable ? active : "bg-ep-pass hover:bg-white"}`}>
              <span aria-hidden className={`absolute inset-y-0 left-0 w-2 rounded-l-[7px] ${band}`} />
              <Link href={href} className="group block min-h-11 rounded-r-lg p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ep-magenta">
                <span className="flex items-start justify-between gap-2 text-sm font-semibold text-ep-ink">
                  {label}<ArrowUpRight aria-hidden size={16} className="shrink-0 group-hover:text-ep-magenta" />
                </span>
                {value !== undefined && !query.error && (
                  <span className="mt-2 flex items-center gap-2">
                    <strong className="ep-cond text-3xl leading-none tracking-normal tabular-nums text-ep-ink">{value}</strong>
                    {actionable
                      ? <span aria-hidden className={`size-1.5 rounded-full ${band}`} />
                      : <span className="text-xs font-medium text-ep-mute">Al día</span>}
                  </span>
                )}
              </Link>
              {(query.error || query.isPending) && (
                <div className="px-4 pb-4"><SectionContent query={query} skeletonClass="h-6 w-12">{null}</SectionContent></div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function PendingRows({ query, label, href }: { query: Operations["validation"]; label: string; href: string }) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-ep-mute">{label}</h3>
      <SectionContent query={query} skeletonClass="mt-2 h-20">
        {query.data?.items.length ? (
          <ul className="mt-1 divide-y divide-ep-line">
            {query.data.items.map(payment => (
              <li key={payment.payment_id}>
                <Link href={href} className="group flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-sm py-2 text-sm hover:bg-ep-wash focus-visible:outline-2 focus-visible:outline-ep-magenta">
                  <span className="tabular-nums text-ep-body">{formatLimaDateTime(payment.created_at)}</span>
                  <span className="ml-auto flex items-center gap-2 font-semibold tabular-nums text-ep-ink">
                    {formatSoles(payment.amount)}
                    <ArrowUpRight aria-hidden size={15} className="shrink-0 text-ep-mute group-hover:text-ep-magenta" />
                  </span>
                  <span className="sr-only">. Ir a {label.toLowerCase()}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-ep-mute">Sin pendientes.</p>}
      </SectionContent>
    </div>
  );
}

export function OperationLists({ operations }: { operations: Operations }) {
  const upcoming = operations.schedule.data?.slice(0, 5);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Panel aria-labelledby="dashboard-upcoming" className="min-w-0 space-y-2 p-4! sm:p-6!">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="dashboard-upcoming" className="text-lg font-bold text-ep-ink">Próximos eventos</h2>
          <Link href={scheduleHref} className={rowLink}>Ver cronograma <ArrowUpRight aria-hidden size={15} /></Link>
        </div>
        <SectionContent query={operations.schedule} skeletonClass="h-64">
          {upcoming?.length ? (
            <ol className="relative space-y-2 before:absolute before:inset-y-4 before:left-6 before:w-px before:bg-ep-line-strong">
              {upcoming.map(event => (
                <li key={event.event_id} className="relative grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-2 sm:gap-x-4">
                  <time dateTime={event.event_date} className="grid min-h-12 content-center justify-items-center rounded-md bg-ep-cobalt-field text-ep-cobalt">
                    <span className="sr-only">{formatLongDate(event.event_date)}</span>
                    <strong aria-hidden className="ep-cond text-2xl leading-none tracking-normal tabular-nums">{event.event_date.slice(8, 10)}</strong>
                    <span aria-hidden className="text-xs">{weekday.format(new Date(event.event_date))}</span>
                  </time>
                  <div className="min-w-0">
                    <p className="wrap-anywhere text-sm font-semibold text-ep-ink">{event.package_name}</p>
                    <p className="wrap-anywhere text-xs text-ep-mute">{[event.client_name, event.district].filter(Boolean).join(" · ")}</p>
                  </div>
                  <time dateTime={`${event.event_date}T${event.start_time}-05:00`} className="text-xs font-semibold tabular-nums text-ep-body">
                    {event.start_time.slice(0, 5)}
                  </time>
                </li>
              ))}
            </ol>
          ) : <EmptyState message="No hay próximos eventos en el cronograma." />}
        </SectionContent>
      </Panel>
      <Panel aria-labelledby="dashboard-pending" className="min-w-0 space-y-4 p-4! sm:p-6!">
        <h2 id="dashboard-pending" className="text-lg font-bold text-ep-ink">Pendientes</h2>
        <PendingRows query={operations.validation} label="Pagos por validar" href={paymentsHref} />
        <PendingRows query={operations.overbooking} label="Sobrecupos pendientes" href={overbookingHref} />
      </Panel>
    </div>
  );
}
