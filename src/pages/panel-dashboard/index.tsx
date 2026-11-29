"use client";

import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { limaToday } from "@/shared/lib/date";
import { Page, PageHeader } from "@/shared/ui";
import { periodFromParams, periodParams, type Period } from "./period";
import { dashboardKey, useCurrentOperations, usePeriodMetrics } from "./queries";
import { DashboardCharts } from "./ui/charts";
import { DashboardSkeleton } from "./ui/feedback";
import { DashboardFilters } from "./ui/filters";
import { FinancialDetail } from "./ui/financial-detail";
import { DashboardMetrics } from "./ui/metrics";
import { OperationLists, OperationsSnapshot } from "./ui/operations";

function Dashboard() {
  const searchParams = useSearchParams();
  const today = limaToday();
  const period = periodFromParams(searchParams ?? new URLSearchParams(), today);
  const queryClient = useQueryClient();
  const fetching = useIsFetching({ queryKey: dashboardKey });
  const metrics = usePeriodMetrics(period);
  const operations = useCurrentOperations(today);

  function changePeriod(next: Period) {
    const nextParams = periodParams(next);
    if (nextParams !== searchParams?.toString()) window.history.pushState(null, "", `?${nextParams}`);
  }

  return (
    <Page className="max-w-[96rem]!">
      <DashboardFilters
        today={today}
        period={period}
        onPeriod={changePeriod}
        onRefresh={() => void queryClient.refetchQueries({ queryKey: dashboardKey, type: "active" })}
        refreshing={fetching > 0}
      />
      <DashboardMetrics metrics={metrics} period={period} />
      <OperationsSnapshot operations={operations} today={today} />
      <DashboardCharts period={period} quoteCounts={metrics} />
      <OperationLists operations={operations} />
      <FinancialDetail metrics={metrics} />
    </Page>
  );
}

export function DashboardPage() {
  return (
    <Suspense fallback={
      <Page>
        <PageHeader title="Dashboard" />
        <div className="grid gap-3 md:grid-cols-2">
          <DashboardSkeleton className="h-32" />
          <DashboardSkeleton className="h-32" />
        </div>
      </Page>
    }>
      <Dashboard />
    </Suspense>
  );
}
