import { queryOptions, useQueries, useQuery } from "@tanstack/react-query";
import { countUnreadConversations } from "@/entities/conversation/api";
import { getSchedule } from "@/entities/event/api";
import { getExecutiveDashboard, getFinancialCollections, getFinancialPnl } from "@/entities/financial/api";
import { listPayments } from "@/entities/payment/api";
import type { PaymentValidationStatus } from "@/entities/payment/types";
import { listQuotes } from "@/entities/quote/api";
import type { QuoteStatus } from "@/entities/quote/types";
import { addDays } from "@/shared/lib/date";
import { financialPeriod, monthParts, monthPeriod, periodDates, previousPeriod, type Period } from "./period";

export const dashboardKey = ["panel-dashboard"] as const;

// Period figures change slowly and fan out into several requests, so they only refresh when the tab regains focus.
const periodRefresh = { refetchOnWindowFocus: true } as const;
// The "Ahora" snapshot reflects work that changes during the day, so it also polls while the tab is visible.
const snapshotRefresh = { refetchOnWindowFocus: true, refetchInterval: 60_000, refetchIntervalInBackground: false } as const;

export function quoteCountOptions(period: Period, status?: QuoteStatus) {
  return queryOptions({
    ...periodRefresh,
    queryKey: [...dashboardKey, "quotes", period, status],
    queryFn: async () => (await listQuotes({ ...periodDates(period), status, page_size: 1 })).total,
  });
}

function collectionOptions(period: Period) {
  return queryOptions({
    ...periodRefresh,
    queryKey: [...dashboardKey, "collections", period],
    queryFn: () => getFinancialCollections(financialPeriod(period)),
  });
}

export function usePeriodMetrics(period: Period) {
  const previous = previousPeriod(period);
  const pnl = useQuery({
    ...periodRefresh,
    queryKey: [...dashboardKey, "pnl", period],
    queryFn: () => getFinancialPnl(financialPeriod(period)),
  });
  const previousPnl = useQuery({
    ...periodRefresh,
    queryKey: [...dashboardKey, "pnl", previous],
    queryFn: () => getFinancialPnl(financialPeriod(previous)),
  });
  const collections = useQuery(collectionOptions(period));
  const previousCollections = useQuery(collectionOptions(previous));
  const quotes = useQuery(quoteCountOptions(period));
  const previousQuotes = useQuery(quoteCountOptions(previous));
  const converted = useQuery(quoteCountOptions(period, "CONVERTED"));
  const previousConverted = useQuery(quoteCountOptions(previous, "CONVERTED"));

  return { pnl, previousPnl, collections, previousCollections, quotes, previousQuotes, converted, previousConverted };
}

function pendingPaymentsOptions(status: PaymentValidationStatus) {
  return queryOptions({
    ...snapshotRefresh,
    queryKey: [...dashboardKey, "payments", status],
    queryFn: () => listPayments({ validation_status: status, page_size: 5 }),
  });
}

export function useCurrentOperations(today: string) {
  const validation = useQuery(pendingPaymentsOptions("PENDING_VERIFICATION"));
  const overbooking = useQuery(pendingPaymentsOptions("REQUIRES_MANUAL_APPROVAL"));
  const schedule = useQuery({
    ...snapshotRefresh,
    queryKey: [...dashboardKey, "schedule", today],
    queryFn: () => getSchedule({ from_date: today }),
    select: events => events
      .filter(event => event.status === "AWAITING_SIGNATURE" || event.status === "SCHEDULED" || event.status === "AWAITING_BALANCE")
      .sort((a, b) => `${a.event_date}T${a.start_time}`.localeCompare(`${b.event_date}T${b.start_time}`)),
  });
  const unread = useQuery({
    ...snapshotRefresh,
    queryKey: [...dashboardKey, "unread-conversations"],
    queryFn: countUnreadConversations,
  });

  return { validation, overbooking, schedule, unread };
}

function executiveMonth(period: Period) {
  // The report is monthly; Thursday identifies the month containing most of an ISO week.
  return monthPeriod(period.kind === "week" ? addDays(period.start, 3) : period.start);
}

export function useExecutiveReport(period: Period) {
  const { year, month } = monthParts(executiveMonth(period).start);
  return useQuery({
    ...periodRefresh,
    queryKey: [...dashboardKey, "executive-report", year, month],
    queryFn: () => getExecutiveDashboard(year, month),
  });
}

export function useMonthlyCollections(period: Period) {
  const months = [executiveMonth(period)];
  for (let index = 1; index < 6; index++) {
    months.push(previousPeriod(months[index - 1]));
  }
  months.reverse();

  const queries = useQueries({ queries: months.map(collectionOptions) });
  return {
    months: months.map((month, index) => ({
      period: month.start.slice(0, 7),
      collected: queries[index].data?.collected.total ?? null,
    })),
    isPending: queries.some(query => query.isPending),
    error: queries.find(query => query.error)?.error ?? null,
    refetch: () => Promise.allSettled(queries.filter(query => query.error).map(query => query.refetch())),
  };
}
