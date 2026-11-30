"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Clapperboard, ListVideo, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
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

const panelClass =
  "flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-slate-700/60 bg-slate-950/90 shadow-xl";
const panelHeaderClass =
  "space-y-3 border-b border-slate-700/60 bg-slate-900/80 p-3 sm:p-4";
const listClass = "max-h-[22rem] min-h-0 flex-1 p-2 lg:max-h-none";
const rowClass = "flex min-h-16 items-center gap-2 rounded-lg border px-2 py-1.5";
const thumbnailClass = "aspect-video w-20 shrink-0 rounded-md bg-slate-800";

function EpisodeThumbnail({ stillPath }: { stillPath?: string }) {
  const [failed, setFailed] = useState(false);

  return (
    <span className={cn(thumbnailClass, "relative grid place-items-center overflow-hidden")}>
      {stillPath && !failed ? (
        <Image
          src={`https://image.tmdb.org/t/p/w185${stillPath}`}
          alt=""
          fill
          sizes="80px"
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
            <div className={cn("h-3 rounded bg-slate-800", index % 2 === 0 ? "w-2/5" : "w-1/3")} />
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
        <div className="flex h-6 items-center justify-between">
          <div className="h-4 w-24 rounded bg-slate-700" />
          <div className="h-3 w-16 rounded bg-slate-700" />
        </div>
        <div className="h-10 rounded-lg bg-slate-800" />
        <div className="h-10 rounded-lg bg-slate-800" />
      </div>
      <div className={cn(listClass, "overflow-hidden")}>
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
  const [selectedSeason, setSelectedSeason] = useState(currentSeason.season_number);
  const [search, setSearch] = useState("");
  const isCurrentSeason = selectedSeason === currentSeason.season_number;
  const seasonQuery = useQuery<TMDBSeasonDetails>({
    queryKey: ["watch-tv-season", showId, selectedSeason],
    queryFn: () => fetchSeasonDetails(showId, selectedSeason),
    enabled: !isCurrentSeason,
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

  return (
    <section aria-labelledby="watch-episodes-heading" className={panelClass}>
      <div className={panelHeaderClass}>
        <div className="flex items-center justify-between gap-3">
          <h2 id="watch-episodes-heading" className="flex items-center gap-2 text-base font-semibold text-white">
            <ListVideo aria-hidden="true" className="size-5 text-teal-300" />
            Episodes
          </h2>
          {season && (
            <span className="text-xs tabular-nums text-slate-300">
              {episodes.length} {episodes.length === 1 ? "episode" : "episodes"}
            </span>
          )}
        </div>
        <div className="relative">
          <select
            aria-label="Season"
            value={selectedSeason}
            onChange={(event) => {
              setSelectedSeason(Number(event.target.value));
              setSearch("");
            }}
            className="h-10 w-full appearance-none rounded-lg border border-slate-700 bg-slate-800 py-1 pl-3 pr-9 text-sm text-white focus-visible:outline-2 focus-visible:outline-teal-300"
          >
            {seasonOptions.map((item) => (
              <option key={item.season_number} value={item.season_number}>
                {item.name || `Season ${item.season_number}`}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3 size-4 text-slate-300" />
        </div>
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 size-4 text-slate-400" />
          <input
            type="search"
            aria-label="Search episodes in this season"
            placeholder="Search episodes"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 py-1 pl-9 pr-3 text-sm text-white placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-teal-300"
          />
        </div>
      </div>

      <div key={selectedSeason} className={cn(listClass, "overflow-y-auto overscroll-contain")}>
        {isLoading ? (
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
              const episodeClass = cn(
                rowClass,
                "text-sm",
                isCurrent
                  ? "border-teal-400/50 bg-teal-400/10 text-teal-100"
                  : "border-transparent text-slate-100",
                isUpcoming && !isCurrent && "text-slate-400",
              );
              const content = (
                <>
                  <span className="w-6 shrink-0 text-center text-xs font-semibold tabular-nums text-slate-300">
                    {episode.episode_number}
                  </span>
                  <EpisodeThumbnail key={episode.still_path} stillPath={episode.still_path} />
                  <span className="min-w-0">
                    <span className="line-clamp-2 break-words font-medium">{episode.name || `Episode ${episode.episode_number}`}</span>
                    {isCurrent ? (
                      <span className="mt-0.5 block text-xs text-teal-300">Selected</span>
                    ) : isUpcoming && (
                      <span className="mt-0.5 block text-xs">Coming soon</span>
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
                      href={`/watch-tv/${showId}/season/${selectedSeason}/episode/${episode.episode_number}`}
                      prefetch={false}
                      aria-current={isCurrent ? "page" : undefined}
                      className={cn(episodeClass, "hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-300 focus-visible:-outline-offset-2")}
                    >
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
