import { queryOptions, useQuery } from "@tanstack/react-query";
import { countUnreadConversations } from "@/entities/conversation/api";
import { getSchedule } from "@/entities/event/api";
import { getExecutiveDashboard, getFinancialCollections, getFinancialPnl } from "@/entities/financial/api";
import { listPayments } from "@/entities/payment/api";
import type { PaymentValidationStatus } from "@/entities/payment/types";
import { listQuotes } from "@/entities/quote/api";
import type { QuoteStatus } from "@/entities/quote/types";
import { addDays } from "@/shared/lib/date";
import { financialPeriod, monthParts, periodDates, previousPeriod, type Period } from "./period";

export const dashboardKey = ["panel-dashboard"] as const;

export function quoteCountOptions(period: Period, status?: QuoteStatus) {
  return queryOptions({
    queryKey: [...dashboardKey, "quotes", period, status],
    queryFn: async () => (await listQuotes({ ...periodDates(period), status, page_size: 1 })).total,
  });
}

export function usePeriodMetrics(period: Period) {
  const previous = previousPeriod(period);
  const pnl = useQuery({
    queryKey: [...dashboardKey, "pnl", period],
    queryFn: () => getFinancialPnl(financialPeriod(period)),
  });
  const previousPnl = useQuery({
    queryKey: [...dashboardKey, "pnl", previous],
    queryFn: () => getFinancialPnl(financialPeriod(previous)),
  });
  const collections = useQuery({
    queryKey: [...dashboardKey, "collections", period],
    queryFn: () => getFinancialCollections(financialPeriod(period)),
  });
  const previousCollections = useQuery({
    queryKey: [...dashboardKey, "collections", previous],
    queryFn: () => getFinancialCollections(financialPeriod(previous)),
  });
  const quotes = useQuery(quoteCountOptions(period));
  const previousQuotes = useQuery(quoteCountOptions(previous));
  const converted = useQuery(quoteCountOptions(period, "CONVERTED"));
  const previousConverted = useQuery(quoteCountOptions(previous, "CONVERTED"));

  return { pnl, previousPnl, collections, previousCollections, quotes, previousQuotes, converted, previousConverted };
}

function pendingPaymentsOptions(status: PaymentValidationStatus) {
  return queryOptions({
    queryKey: [...dashboardKey, "payments", status],
    queryFn: () => listPayments({ validation_status: status, page_size: 5 }),
  });
}

export function useCurrentOperations(today: string) {
  const validation = useQuery(pendingPaymentsOptions("PENDING_VERIFICATION"));
  const overbooking = useQuery(pendingPaymentsOptions("REQUIRES_MANUAL_APPROVAL"));
  const schedule = useQuery({
    queryKey: [...dashboardKey, "schedule", today],
    queryFn: () => getSchedule({ from_date: today }),
    select: events => events
      .filter(event => event.status === "AWAITING_SIGNATURE" || event.status === "SCHEDULED" || event.status === "AWAITING_BALANCE")
      .sort((a, b) => `${a.event_date}T${a.start_time}`.localeCompare(`${b.event_date}T${b.start_time}`)),
  });
  const unread = useQuery({
    queryKey: [...dashboardKey, "unread-conversations"],
    queryFn: countUnreadConversations,
  });

  return { validation, overbooking, schedule, unread };
}

export function useExecutiveReport(period: Period) {
  // The report is monthly; Thursday identifies the month containing most of an ISO week.
  const { year, month } = monthParts(period.kind === "week" ? addDays(period.start, 3) : period.start);
  return useQuery({
    queryKey: [...dashboardKey, "executive-report", year, month],
    queryFn: () => getExecutiveDashboard(year, month),
  });
}
