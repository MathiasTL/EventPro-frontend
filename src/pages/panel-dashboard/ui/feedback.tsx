import type { ReactNode } from "react";
import { Button, ErrorBanner } from "@/shared/ui";

export type SectionQuery = {
  isPending: boolean;
  error: Error | null;
  refetch: () => Promise<unknown>;
};

export function DashboardSkeleton({ className = "h-24" }: { className?: string }) {
  return (
    <div role="status">
      <span className="sr-only">Cargando…</span>
      <div aria-hidden className={`rounded-md bg-ep-neutral-field motion-safe:animate-pulse ${className}`} />
    </div>
  );
}

export function DashboardError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <div className="space-y-2">
      <ErrorBanner message={error.message || "No se pudo cargar esta sección."} />
      <Button type="button" variant="ghost" onClick={retry}>Reintentar</Button>
    </div>
  );
}

export function SectionContent({ query, skeletonClass, children }: {
  query: SectionQuery;
  skeletonClass?: string;
  children: ReactNode;
}) {
  if (query.error) return <DashboardError error={query.error} retry={() => void query.refetch()} />;
  if (query.isPending) return <DashboardSkeleton className={skeletonClass} />;
  return children;
}
