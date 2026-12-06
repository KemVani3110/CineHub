import { Skeleton } from "@/components/ui/skeleton";

export default function AdminLoading() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading admin page</span>
      <div aria-hidden="true" className="space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-8 w-56 max-w-full motion-reduce:animate-none" />
          <Skeleton className="h-4 w-80 max-w-full motion-reduce:animate-none" />
        </div>
        <div className="space-y-4 rounded-xl border border-border bg-card/50 p-4 sm:p-6">
          {[1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-12 w-full motion-reduce:animate-none" />
          ))}
        </div>
      </div>
    </div>
  );
}
