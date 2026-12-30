"use client";

import { usePathname } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function Block({ className }: { className: string }) {
  return <Skeleton className={cn("bg-slate-700/55 motion-reduce:animate-none", className)} />;
}

function Heading() {
  return (
    <div className="min-w-0 space-y-3">
      <Block className="h-9 w-60 max-w-full sm:h-10" />
      <Block className="h-4 w-72 max-w-full" />
    </div>
  );
}

function Metrics({ dashboard = false }: { dashboard?: boolean }) {
  return (
    <div className={cn("grid gap-3", dashboard ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4")}>
      {Array.from({ length: dashboard ? 6 : 4 }, (_, index) => (
        <div key={index} className="min-w-0 space-y-2 rounded-xl border border-slate-800 bg-slate-900/65 p-4">
          <div className="flex items-center gap-2">
            <Block className="size-4 shrink-0 rounded-sm" />
            <Block className="h-3.5 w-28 max-w-full" />
          </div>
          <Block className="h-8 w-14" />
        </div>
      ))}
    </div>
  );
}

export default function AdminLoading() {
  const section = usePathname().split("/")[2];
  const dashboard = !section || section === "dashboard";
  const analytics = section === "analytics";
  const hasMetrics = analytics || section === "operations";

  return (
    <div role="status" aria-label={dashboard ? "Loading admin dashboard" : "Loading admin page"}>
      <div aria-hidden="true" className={cn("space-y-8", (dashboard || analytics) && "container mx-auto px-4 py-6")}>
        <div className={cn(
          "flex flex-wrap items-end justify-between gap-4",
          hasMetrics ? "rounded-2xl border border-slate-800 bg-slate-900/70 p-5 md:p-7" : "border-b border-slate-800 pb-5",
        )}>
          <Heading />
          <Block className="h-10 w-32" />
        </div>

        {dashboard ? (
          <>
            <div className="space-y-3">
              <Block className="h-7 w-32" />
              <div className="grid gap-3 md:grid-cols-2">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="flex items-start gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
                    <Block className="size-10 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Block className="h-4 w-32 max-w-full" />
                      <Block className="h-8 w-14" />
                      <Block className="h-3 w-40 max-w-full" />
                    </div>
                    <Block className="size-4 shrink-0 rounded-sm" />
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-3">
              <Block className="h-7 w-24" />
              <Metrics dashboard />
            </div>
          </>
        ) : hasMetrics ? (
          <Metrics />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/65">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4 sm:px-5">
              <Block className="h-9 w-64 max-w-full" />
              <Block className="h-9 w-24" />
            </div>
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-slate-800/70 p-4 last:border-b-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <Block className="size-9 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Block className="h-3.5 w-32 max-w-full" />
                    <Block className="h-3 w-20 max-w-full" />
                  </div>
                </div>
                <Block className="hidden h-3.5 w-24 max-w-full sm:block" />
                <Block className="h-6 w-14 rounded-full" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
