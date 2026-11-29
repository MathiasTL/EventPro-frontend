import type { ReactNode } from "react";
import { Button, ErrorBanner } from "@/shared/ui";

export type SectionQuery = {
  isPending: boolean;
  error: Error | null;
  refetch: () => Promise<unknown>;
};

export function DashboardSkeleton({ className = "h-24", dark = false }: { className?: string; dark?: boolean }) {
  return (
    <div role="status">
      <span className="sr-only">Cargando…</span>
      <div aria-hidden className={`rounded-md motion-safe:animate-pulse ${dark ? "bg-ep-ink-line" : "bg-ep-neutral-field"} ${className}`} />
    </div>
  );
}

export function DashboardError({ error, retry, dark = false }: { error: Error; retry: () => void; dark?: boolean }) {
  return (
    <div className="space-y-2">
      <ErrorBanner message={error.message || "No se pudo cargar esta sección."} />
      <Button type="button" variant="ghost" onClick={retry}
        className={dark ? "border-ep-ink-mute! bg-ep-ink-2! text-ep-pass! hover:bg-ep-ink-line! focus-visible:outline-ep-pass!" : undefined}>
        Reintentar
      </Button>
    </div>
  );
}

export function SectionContent({ query, skeletonClass, children, dark }: {
  query: SectionQuery;
  skeletonClass?: string;
  children: ReactNode;
  dark?: boolean;
}) {
  if (query.error) return <DashboardError error={query.error} retry={() => void query.refetch()} dark={dark} />;
  if (query.isPending) return <DashboardSkeleton className={skeletonClass} dark={dark} />;
  return children;
}
