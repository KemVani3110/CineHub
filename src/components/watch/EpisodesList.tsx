"use client";

import { skipToken, useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronDown, Clapperboard, ListVideo, Search } from "lucide-react";
import Image from "next/image";
import Link from "@/components/mobile/MobileNavigation";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { isFutureDate } from "@/lib/trailer-utils";
import { cn } from "@/lib/utils";
import { fetchSeasonDetails } from "@/services/tmdb";
import type { TMDBSeason, TMDBSeasonDetails } from "@/types/tmdb";

interface EpisodesListProps {
  showId: number;
  seasons: TMDBSeason[];
  currentSeason: TMDBSeasonDetails;
  currentEpisodeNumber: number;
}

const panelClass = "flex h-full min-h-0 flex-col overflow-hidden";
const panelHeaderClass =
  "space-y-3 border-b border-slate-700/60 pb-4";
const listClass = "max-h-[28rem] min-h-0 flex-1 p-1 pt-3 lg:max-h-none";
const rowClass = "flex min-h-24 items-start gap-2 rounded-lg border px-2 py-3 sm:gap-3";
const thumbnailClass = "aspect-video w-20 shrink-0 rounded-md bg-slate-800 sm:w-28 2xl:w-32 min-[1800px]:w-36";
const posterClass = "aspect-[2/3] w-16 shrink-0 rounded-md bg-slate-800 sm:w-20 2xl:w-24";
const seasonCardClass = "flex w-full items-start gap-3 rounded-lg border p-3 text-left sm:gap-4";

function MediaArtwork({ path, poster = false }: { path?: string; poster?: boolean }) {
  const [failed, setFailed] = useState(false);

  return (
    <span className={cn(poster ? posterClass : thumbnailClass, "relative grid place-items-center overflow-hidden")}>
      {path && !failed ? (
        <Image
          src={`https://image.tmdb.org/t/p/w185${path}`}
          alt=""
          fill
          sizes={poster
            ? "(min-width: 1536px) 96px, (min-width: 640px) 80px, 64px"
            : "(min-width: 1800px) 144px, (min-width: 1536px) 128px, (min-width: 640px) 112px, 80px"}
          className="object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Clapperboard aria-hidden="true" className="size-4 text-slate-400" />
      )}
    </span>
  );
}

function EpisodeRowsSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading episodes…</span>
      <div aria-hidden="true" className="space-y-1.5 motion-safe:animate-pulse">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className={cn(rowClass, "border-transparent")}>
            <div className="grid w-6 shrink-0 place-items-center">
              <div className="h-3 w-2 rounded bg-slate-800" />
            </div>
            <div className={thumbnailClass} />
            <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
              <div className={cn("h-4 rounded bg-slate-700", index % 2 === 0 ? "w-2/3" : "w-1/2")} />
              <div className="h-3 w-full rounded bg-slate-800" />
              <div className="h-3 w-4/5 rounded bg-slate-800" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EpisodesListSkeleton() {
  return (
    <div className={panelClass}>
      <div aria-hidden="true" className={cn(panelHeaderClass, "motion-safe:animate-pulse")}>
        <div className="flex h-7 items-center">
          <div className="h-5 w-28 rounded bg-slate-700" />
        </div>
        <div className="h-11 rounded-lg border border-slate-700" />
      </div>
      <div className={cn(listClass, "overflow-hidden")}>
        <div aria-hidden="true" className={cn(seasonCardClass, "border-slate-800 motion-safe:animate-pulse")}>
          <div className={posterClass} />
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-4 w-24 rounded bg-slate-700" />
            <div className="h-3 w-16 rounded bg-slate-800" />
            <div className="h-3 w-4/5 rounded bg-slate-800" />
          </div>
        </div>
        <EpisodeRowsSkeleton />
      </div>
    </div>
  );
}

export function EpisodesList({
  showId,
  seasons,
  currentSeason,
  currentEpisodeNumber,
}: EpisodesListProps) {
  const [expandedSeason, setExpandedSeason] = useState<number | null>(currentSeason.season_number);
  const [search, setSearch] = useState("");
  const reduceMotion = useReducedMotion();
  const panelId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const expandedSeasonRef = useRef<HTMLButtonElement>(null);
  const isCurrentSeason = expandedSeason === currentSeason.season_number;
  const seasonQuery = useQuery<TMDBSeasonDetails>({
    queryKey: ["watch-tv-season", showId, expandedSeason],
    queryFn: expandedSeason === null || isCurrentSeason
      ? skipToken
      : () => fetchSeasonDetails(showId, expandedSeason),
  });
  const season = isCurrentSeason ? currentSeason : seasonQuery.data;
  const episodes = season?.episodes ?? [];
  const query = search.trim().toLowerCase();
  const visibleEpisodes = episodes.filter((episode) =>
    `${episode.episode_number} ${episode.name}`.toLowerCase().includes(query),
  );
  const seasonOptions = seasons.some((item) => item.season_number === currentSeason.season_number)
    ? seasons
    : [currentSeason, ...seasons];
  const isLoading = !isCurrentSeason && seasonQuery.isPending;
  const hasError = !isCurrentSeason && seasonQuery.isError && !season;

  useLayoutEffect(() => {
    const list = listRef.current;
    const button = expandedSeasonRef.current;
    if (!list || !button) return;
    const listBounds = list.getBoundingClientRect();
    const buttonBounds = button.getBoundingClientRect();
    if (buttonBounds.top < listBounds.top || buttonBounds.bottom + 96 > listBounds.bottom) {
      list.scrollTop += buttonBounds.top - listBounds.top - 8;
    }
  }, [expandedSeason]);

  const episodeRows = isLoading ? (
    <EpisodeRowsSkeleton />
  ) : hasError ? (
    <div className="px-3 py-4 text-sm text-slate-300">
      <p role="status">Could not load this season.</p>
      <button
        type="button"
        className="mt-2 min-h-9 font-medium text-teal-300 underline"
        onClick={() => void seasonQuery.refetch()}
      >
        Retry
      </button>
    </div>
  ) : visibleEpisodes.length === 0 ? (
    <p role="status" className="px-3 py-4 text-sm text-slate-300">
      {query ? "No matching episodes." : "No episodes available."}
    </p>
  ) : (
    <ul className="space-y-1.5">
      {visibleEpisodes.map((episode) => {
        const isCurrent = isCurrentSeason && episode.episode_number === currentEpisodeNumber;
        const isUpcoming = isFutureDate(episode.air_date);
        const overview = episode.overview?.trim();
        const episodeClass = cn(
          rowClass,
          isCurrent
            ? "border-teal-400/60 text-teal-100"
            : "border-slate-800/65 text-slate-100",
          isUpcoming && !isCurrent && "text-slate-400",
        );
        const content = (
          <>
            <span className="w-5 shrink-0 pt-0.5 text-center text-sm font-semibold tabular-nums text-slate-300 sm:w-6">
              {episode.episode_number}
            </span>
            <MediaArtwork key={episode.still_path} path={episode.still_path} />
            <span className="min-w-0 flex-1">
              <span className="break-words text-base leading-snug font-semibold 2xl:text-lg">{episode.name || `Episode ${episode.episode_number}`}</span>
              {overview && (
                <span className="mt-1 line-clamp-3 text-sm leading-relaxed text-slate-300 sm:text-[0.9375rem] 2xl:text-base">
                  {overview}
                </span>
              )}
              {isCurrent ? (
                <span className="mt-1 block text-sm text-teal-300">Selected</span>
              ) : isUpcoming && (
                <span className="mt-1 block text-sm">Coming soon</span>
              )}
            </span>
          </>
        );
        return (
          <li key={episode.id}>
            {isUpcoming ? (
              <div aria-current={isCurrent ? "page" : undefined} className={episodeClass}>{content}</div>
            ) : (
              <Link
                href={`/watch-tv/${showId}/season/${expandedSeason}/episode/${episode.episode_number}`}
                prefetch={false}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(episodeClass, "hover:border-teal-400/50 focus-visible:outline-2 focus-visible:outline-teal-300 focus-visible:-outline-offset-2")}
              >
                {content}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <section aria-labelledby="watch-episodes-heading" className={panelClass}>
      <div className={panelHeaderClass}>
        <h2 id="watch-episodes-heading" className="flex items-center gap-2 text-xl font-semibold text-white 2xl:text-2xl">
          <ListVideo aria-hidden="true" className="size-6 text-teal-300" />
          Seasons
        </h2>
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 size-4 text-slate-400" />
          <input
            type="search"
            aria-label="Search episodes in this season"
            placeholder="Search episodes"
            value={search}
            disabled={expandedSeason === null}
            onChange={(event) => setSearch(event.target.value)}
            className="h-11 w-full rounded-lg border border-slate-700 bg-transparent py-1 pl-9 pr-3 text-base text-white placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-teal-300 disabled:opacity-50"
          />
        </div>
      </div>

      <div ref={listRef} className={cn(listClass, "space-y-2 overflow-y-auto overscroll-contain [overflow-anchor:none]")}>
        {seasonOptions.map((item) => {
          const number = item.season_number;
          const isExpanded = expandedSeason === number;
          const isPlayingSeason = number === currentSeason.season_number;
          const details = isPlayingSeason ? currentSeason : isExpanded ? season : undefined;
          const name = item.name || `Season ${number}`;
          const overview = item.overview?.trim() || details?.overview?.trim();
          const poster = item.poster_path || details?.poster_path;
          const episodeCount = details?.episodes?.length ?? item.episode_count;
          const contentId = `${panelId}-season-${number}`;

          return (
            <div key={number}>
              <button
                ref={isExpanded ? expandedSeasonRef : undefined}
                type="button"
                aria-expanded={isExpanded}
                aria-controls={contentId}
                onClick={() => {
                  setExpandedSeason(isExpanded ? null : number);
                  setSearch("");
                }}
                className={cn(
                  seasonCardClass,
                  "hover:border-teal-400/50 focus-visible:outline-2 focus-visible:outline-teal-300 focus-visible:-outline-offset-2",
                  isExpanded ? "border-teal-400/60" : "border-slate-700/80",
                )}
              >
                <MediaArtwork key={poster} path={poster} poster />
                <span className="min-w-0 flex-1 space-y-1">
                  <span className={cn("block text-lg leading-snug font-semibold 2xl:text-xl", isExpanded ? "text-teal-100" : "text-white")}>
                    {name}
                  </span>
                  <span className="block text-sm text-slate-300">
                    {episodeCount} {episodeCount === 1 ? "episode" : "episodes"}
                  </span>
                  {overview && <span className="line-clamp-2 text-sm leading-relaxed text-slate-300 sm:text-[0.9375rem]">{overview}</span>}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn("mt-0.5 size-4 shrink-0 text-slate-300 motion-safe:transition-transform motion-safe:duration-200", isExpanded && "rotate-180 text-teal-300")}
                />
              </button>
              <div id={contentId}>
                {isExpanded && (
                  <motion.div
                    initial={reduceMotion ? false : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className="mt-2 border-l border-slate-800 pl-2"
                  >
                    {episodeRows}
                  </motion.div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
