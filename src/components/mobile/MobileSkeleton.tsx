import { cn } from "@/lib/utils";

export type MobileSkeletonVariant = "watch" | "episode" | "detail" | "title-detail" | "home" | "hero" | "catalog" | "list" | "form" | "article" | "staff" | "shelf" | "panel" | "frame";

function Block({ className }: { className?: string }) {
  return <div className={cn("cine-mobile-skeleton-block", className)} />;
}

function TextLines() {
  return <div className="min-w-0 space-y-2"><Block className="h-4 w-4/5" /><Block className="h-3 w-3/5" /></div>;
}

export function MobileSkeleton({ variant, label = "Loading content" }: { variant: MobileSkeletonVariant; label?: string }) {
  const columns = variant === "catalog" || variant === "shelf";
  const player = variant === "watch" || variant === "episode";
  const compact = variant === "shelf" || variant === "panel" || variant === "frame" || variant === "hero" || variant === "title-detail";

  return (
    <div className={cn("cine-mobile-skeleton", !compact && !player && "cine-mobile-skeleton-page", variant === "frame" && "h-full")} role="status" aria-label={label} data-mobile-skeleton={variant}>
      <div aria-hidden="true" className={variant === "frame" ? "h-full" : "space-y-4"}>
        {player ? (
          <>
            <div className="cine-mobile-watch-header"><Block className="size-11 shrink-0" /><div className="min-w-0 flex-1"><TextLines /></div><Block className="size-11 shrink-0" /></div>
            <div className="cine-mobile-watch-stage">
              <div className="cine-mobile-player"><Block className="watch-player-frame aspect-video w-full" />
                <div className="cine-mobile-player-controls">
                  <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2"><Block className="h-11" /><Block className="h-11" /></div>
                  {variant === "episode" && <div className="cine-mobile-episode-nav"><Block className="h-11" /><Block className="h-11" /><Block className="h-11" /></div>}
                </div>
              </div>
              <div className="cine-mobile-skeleton-page"><TextLines /><Block className="mt-4 h-28" /></div>
            </div>
          </>
        ) : variant === "hero" ? (
          <div className="cine-mobile-hero-copy">
            <Block className="h-16 w-2/3 max-w-56" />
            <div className="flex gap-2">
              <Block className="h-6 w-12 rounded-full" />
              <Block className="h-6 w-20 rounded-full" />
              <Block className="h-6 w-24 rounded-full" />
            </div>
            <TextLines />
            <div className="flex gap-2">
              <Block className="h-11 w-[7.5rem] rounded-full" />
              <Block className="h-11 w-[5.5rem] rounded-full" />
            </div>
          </div>
        ) : variant === "frame" ? <Block className="size-full" /> : columns ? (
          <>
            {variant === "catalog" && <><Block className="h-8 w-2/5" /><Block className="h-11" /></>}
            <div className={variant === "shelf" ? "flex overflow-hidden gap-3" : "grid grid-cols-2 gap-3 sm:grid-cols-3"}>
              {Array.from({ length: variant === "shelf" ? 3 : 6 }, (_, index) => (
                <div key={index} className={variant === "shelf" ? "w-[42%] shrink-0 space-y-2" : "space-y-2"}><Block className="aspect-[2/3]" /><Block className="h-4 w-3/4" /></div>
              ))}
            </div>
          </>
        ) : variant === "title-detail" ? (
          <div className="cine-detail-content">
            <div className="cine-detail-grid grid">
              <Block className="aspect-[2/3] w-full rounded-xl" />
              <div className="self-center space-y-3">
                <Block className="h-7 w-4/5" />
                <TextLines />
              </div>
              <Block className="col-span-full h-12 rounded-full" />
              <div className="col-span-full grid grid-cols-2 gap-2">
                <Block className="h-11 rounded-full" />
                <Block className="h-11 rounded-full" />
              </div>
              <Block className="col-span-full h-24 rounded-xl" />
            </div>
          </div>
        ) : variant === "detail" ? (
          <><Block className="aspect-[16/9] w-full" /><Block className="h-8 w-3/4" /><TextLines /><Block className="h-12" /><Block className="h-24" /></>
        ) : variant === "home" ? (
          <><Block className="h-11" /><Block className="h-[min(52dvh,24rem)]" /><Block className="h-7 w-2/3" /><Block className="h-24" /></>
        ) : variant === "article" ? (
          <><Block className="h-8 w-4/5" /><Block className="aspect-video" /><TextLines /><TextLines /></>
        ) : (
          <>
            {variant !== "panel" && <Block className="h-8 w-2/5" />}
            {variant === "staff" && <div className="grid grid-cols-2 gap-3"><Block className="h-20" /><Block className="h-20" /></div>}
            {Array.from({ length: variant === "panel" ? 2 : 4 }, (_, index) =>
              variant === "form" ? <Block key={index} className="h-12" /> :
                <div key={index} className="flex items-center gap-3 rounded-xl border border-border p-3"><Block className="size-10 shrink-0" /><div className="flex-1 min-w-0"><TextLines /></div></div>)}
          </>
        )}
      </div>
    </div>
  );
}
