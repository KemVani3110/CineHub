"use client";

import { useId, useRef, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { Film, Play } from "lucide-react";
import { TrailerPlayerDialog } from "@/components/common/TrailerPlayerDialog";
import { selectBestTrailer } from "@/lib/trailer-utils";
import { cn } from "@/lib/utils";
import type { TMDBVideo, TMDBVideos } from "@/types/tmdb";

const categories = [
  { type: "Trailer", label: "Trailers" },
  { type: "Teaser", label: "Teasers" },
  { type: "Clip", label: "Clips" },
  { type: "Extras", label: "Extras" },
];

function categoryOf(video: TMDBVideo) {
  return categories.some(({ type }) => type === video.type) ? video.type : "Extras";
}

function VideoThumbnail({ video, featured = false }: { video: TMDBVideo; featured?: boolean }) {
  const [failed, setFailed] = useState(false);
  const baseUrl = `https://i.ytimg.com/vi/${encodeURIComponent(video.key)}`;

  return (
    <div className={cn(
      "grid place-items-center overflow-hidden bg-slate-950",
      featured ? "absolute inset-0" : "relative aspect-video w-full"
    )}>
      <Film aria-hidden="true" className="size-8 text-slate-600" />
      {!failed && (
        <img
          src={`${baseUrl}/${featured ? "sddefault" : "mqdefault"}.jpg`}
          alt=""
          loading={featured ? "eager" : "lazy"}
          decoding="async"
          onError={(event) => {
            if (featured && !event.currentTarget.src.endsWith("/mqdefault.jpg")) {
              event.currentTarget.src = `${baseUrl}/mqdefault.jpg`;
            } else {
              setFailed(true);
            }
          }}
          className="absolute inset-0 size-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.025]"
        />
      )}
    </div>
  );
}

export default function TrailersAndClips({ videos, title }: { videos?: TMDBVideos; title: string }) {
  const [selected, setSelected] = useState<TMDBVideo | null>(null);
  const [filter, setFilter] = useState("All");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tabsId = useId();
  const reduceMotion = useReducedMotion();
  const playable = [...new Map((videos?.results ?? [])
    .filter((video) => video.site === "YouTube" && video.key)
    .map((video) => [video.key, video])).values()];
  const featuredKey = selectBestTrailer(playable)?.key;
  const featured = playable.find((video) => video.key === featuredKey);

  if (!featured) {
    return (
      <div className="grid justify-items-center gap-3 rounded-2xl border border-border bg-bg-card/55 px-5 py-12 text-center">
        <Film aria-hidden="true" className="size-7 text-cinehub-accent" />
        <h2 className="text-lg font-semibold text-text-main">No trailers or clips yet</h2>
      </div>
    );
  }

  const counts = categories.map((category) => ({
    ...category,
    count: playable.filter((video) => categoryOf(video) === category.type).length,
  }));
  const filters = [{ type: "All", label: "All" }, ...counts.filter(({ count }) => count > 0)];
  const activeFilter = filters.some(({ type }) => type === filter) ? filter : "All";
  const collection = activeFilter === "All"
    ? playable.filter((video) => video.key !== featured.key)
    : playable.filter((video) => categoryOf(video) === activeFilter);

  function play(video: TMDBVideo, trigger: HTMLButtonElement) {
    triggerRef.current = trigger;
    setSelected(video);
  }

  return (
    <section aria-label="Trailers and clips" className="min-w-0 space-y-5 sm:space-y-6">
      <div className="grid gap-3 sm:gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <button
          type="button"
          aria-label={`Play ${featured.name}`}
          onClick={(event) => play(featured, event.currentTarget)}
          className="group relative isolate flex min-h-[clamp(11rem,30vw,14rem)] w-full min-w-0 cursor-pointer items-end overflow-hidden rounded-2xl border border-cinehub-accent/25 bg-bg-card p-4 text-left transition-colors hover:border-cinehub-accent/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinehub-accent sm:p-5"
        >
          <VideoThumbnail key={featured.key} video={featured} featured />
          <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-slate-950 via-slate-950/45 to-slate-950/10" />
          <span className="relative grid min-w-0 gap-1.5">
            <span className="mb-1 grid size-11 place-items-center rounded-full bg-cinehub-accent text-slate-950 transition-colors group-hover:bg-cinehub-accent-hover group-focus-visible:bg-cinehub-accent-hover sm:size-12">
              <Play aria-hidden="true" className="ml-0.5 size-5 fill-current" />
            </span>
            <span className="text-xs font-semibold uppercase tracking-wide text-cinehub-accent">Featured {featured.type}</span>
            <span className="line-clamp-2 text-lg font-bold text-white sm:text-2xl">{featured.name}</span>
          </span>
        </button>

        <div className="flex min-w-0 flex-col justify-center gap-3 rounded-2xl border border-border bg-bg-card/65 p-4 sm:gap-4 sm:p-5">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-text-main sm:text-xl">Trailers &amp; Clips</h2>
            <p className="mt-1 line-clamp-2 break-words text-sm leading-5 text-text-sub">{title}</p>
          </div>
          <dl className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {counts.filter(({ type }) => type !== "Extras").map(({ type, label, count }) => (
              <div key={type} className="flex min-w-0 flex-col-reverse gap-0.5 rounded-xl border border-border bg-bg-main/45 px-1 py-2 text-center sm:py-3">
                <dt className="text-xs text-text-sub">{label}</dt>
                <dd className="text-base font-bold tabular-nums text-text-main sm:text-lg">{count}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {playable.length > 1 && (
        <Tabs.Root value={activeFilter} onValueChange={setFilter} className="min-w-0 space-y-4">
          <LayoutGroup id={tabsId}>
            <Tabs.List aria-label="Video categories" className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-border bg-slate-950/65 p-1 [scrollbar-width:thin]">
              {filters.map(({ type, label }) => (
                <Tabs.Trigger
                  key={type}
                  value={type}
                  className={cn(
                    "relative isolate min-h-11 shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors sm:px-4 sm:text-sm",
                    "text-text-sub hover:bg-white/5 hover:text-text-main focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cinehub-accent",
                    "data-[state=active]:text-teal-100 data-[state=active]:hover:bg-transparent"
                  )}
                >
                  {activeFilter === type && (
                    <motion.span
                      aria-hidden="true"
                      layoutId="active-video-category"
                      initial={false}
                      transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 430, damping: 36 }}
                      className="pointer-events-none absolute inset-0 -z-10 rounded-lg border border-cinehub-accent/35 bg-cinehub-accent/15"
                    />
                  )}
                  {label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </LayoutGroup>
          {filters.map(({ type }) => (
            <Tabs.Content key={type} value={type} className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinehub-accent">
              {activeFilter === type && (
                <ul className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
                  {collection.map((video) => (
                    <li key={video.key} className="min-w-0">
                      <button
                        type="button"
                        onClick={(event) => play(video, event.currentTarget)}
                        className="group h-full w-full cursor-pointer overflow-hidden rounded-xl border border-border bg-bg-card text-left transition-colors hover:border-cinehub-accent/70 hover:bg-cinehub-accent/8 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinehub-accent"
                      >
                        <div className="relative">
                          <VideoThumbnail video={video} />
                          <span className="absolute bottom-3 left-3 grid size-10 place-items-center rounded-full border border-white/25 bg-slate-950/90 text-white transition-colors group-hover:border-cinehub-accent group-hover:bg-cinehub-accent group-hover:text-slate-950 group-focus-visible:bg-cinehub-accent group-focus-visible:text-slate-950">
                            <Play aria-hidden="true" className="size-4 fill-current" />
                          </span>
                        </div>
                        <div className="min-h-22 space-y-1 p-3">
                          <p className="text-xs font-medium text-text-sub">{video.type}{video.official && " · Official"}</p>
                          <p className="line-clamp-2 text-sm font-semibold text-text-main transition-colors group-hover:text-cinehub-accent">{video.name}</p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Tabs.Content>
          ))}
        </Tabs.Root>
      )}
      <TrailerPlayerDialog video={selected} title={title} onClose={() => setSelected(null)} triggerRef={triggerRef} />
    </section>
  );
}
