"use client";

import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { limaToday } from "@/shared/lib/date";
import { Page } from "@/shared/ui";
import styles from "./dashboard.module.css";
import { periodFromParams, periodParams, type Period } from "./period";
import { dashboardKey, useCurrentOperations, useExecutiveReport, usePeriodMetrics } from "./queries";
import { DashboardRankings, PackageChart, QuoteFunnel } from "./ui/charts";
import { DashboardSkeleton } from "./ui/feedback";
import { DashboardFilters } from "./ui/filters";
import { FinancialDetail } from "./ui/financial-detail";
import { DashboardMetrics } from "./ui/metrics";
import { OperationLists, OperationsSnapshot } from "./ui/operations";

const heroClass = "space-y-4 rounded-lg bg-ep-ink p-4 text-ep-pass sm:p-6 xl:p-8";
const DashboardTrend = dynamic(() => import("./ui/trend"), {
  ssr: false,
  loading: () => <DashboardSkeleton dark className="h-44" />,
});

function Dashboard() {
  const searchParams = useSearchParams();
  const today = limaToday();
  const period = periodFromParams(searchParams ?? new URLSearchParams(), today);
  const queryClient = useQueryClient();
  const fetching = useIsFetching({ queryKey: dashboardKey });
  const metrics = usePeriodMetrics(period);
  const operations = useCurrentOperations(today);
  const report = useExecutiveReport(period);
  const updatedAt = Math.max(
    0,
    ...[operations.validation, operations.overbooking, operations.schedule, operations.unread, metrics.pnl, metrics.collections]
      .map(query => query.dataUpdatedAt),
  );

  function changePeriod(next: Period) {
    const nextParams = periodParams(next);
    if (nextParams !== searchParams?.toString()) window.history.pushState(null, "", `?${nextParams}`);
  }

  return (
    <Page className={`${styles.dashboard} max-w-[96rem]! space-y-4! lg:px-8!`}>
      <section aria-labelledby="dashboard-period" className={heroClass}>
        <DashboardFilters
          today={today}
          period={period}
          onPeriod={changePeriod}
          onRefresh={() => void queryClient.refetchQueries({ queryKey: dashboardKey, type: "active" })}
          refreshing={fetching > 0}
          updatedAt={updatedAt}
        />
        <DashboardMetrics metrics={metrics} period={period} />
        <DashboardTrend period={period} report={report} />
      </section>
      <OperationsSnapshot operations={operations} today={today} />
      <div className="grid gap-4 md:grid-cols-2">
        <QuoteFunnel period={period} quoteCounts={metrics} />
        <PackageChart report={report} />
      </div>
      <OperationLists operations={operations} />
      <DashboardRankings report={report} />
      <FinancialDetail metrics={metrics} />
    </Page>
  );
}

export function DashboardPage() {
  return (
    <Suspense fallback={
      <Page className="max-w-[96rem]! lg:px-8!">
        <section aria-label="Cargando dashboard" className={heroClass}>
          <DashboardSkeleton dark className="h-12 w-3/5 max-w-72" />
          <DashboardSkeleton dark className="h-11 w-full max-w-2xl" />
          <div className="grid gap-4 border-y border-ep-ink-line py-4 md:grid-cols-3">
            <DashboardSkeleton dark className="h-28" />
            <DashboardSkeleton dark className="h-28" />
            <DashboardSkeleton dark className="h-28" />
          </div>
          <DashboardSkeleton dark className="h-44" />
        </section>
      </Page>
    }>
      <Dashboard />
    </Suspense>
  );
}
