"use client";

import { useMobileLayout } from "@/components/mobile/MobileNavigation";
import { MobileSkeleton } from "@/components/mobile/MobileSkeleton";
import { useQueries } from "@tanstack/react-query";
import Link from "@/components/mobile/MobileNavigation";
import { useMemo, useState } from "react";
import { format } from "date-fns";
import {
  Film,
  Grid3X3,
  Heart,
  ListFilter,
  Play,
  Search,
  Star,
  Trash2,
  Tv,
} from "lucide-react";
import { useWatchlistStore, type WatchlistItem, type WatchStatus } from "@/store/watchlistStore";
import { useToast } from "@/components/ui/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { useLibrarySelection } from "@/hooks/useLibrarySelection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchMovieMetadata, fetchTVShowMetadata } from "@/services/tmdb";
import { MovieCard } from "@/components/common/MovieCard";
import { TVShowCard } from "@/components/common/TVShowCard";
import type { TMDBEpisode } from "@/types/tmdb";
import BackToTop from "@/components/common/BackToTop";
import { useRecentWatches, type RecentWatch } from "@/hooks/useRecentWatches";
import { isFutureDate } from "@/lib/trailer-utils";
import CatalogBackdrop, { catalogBackdropScope } from "@/components/sections/CatalogBackdrop";

type MediaType = "movie" | "tv";
type FilterType = "all" | MediaType;
type SortMode = "recent" | "rating" | "title" | "release";

interface WatchlistDetails {
  id: number;
  mediaType: MediaType;
  title: string;
  originalTitle?: string;
  posterPath: string;
  backdropPath: string;
  releaseDate: string | null;
  rating: number;
  nextEpisode?: TMDBEpisode | null;
}

export interface EnrichedWatchlistItem extends WatchlistDetails {
  addedAt: string;
  status: WatchStatus;
}

const itemKey = (mediaType: MediaType, id: number) => `${mediaType}:${id}`;
const statusLabels = {
  planned: "Want to Watch",
  watching: "Watching",
  watched: "Watched",
} satisfies Record<WatchStatus, string>;

function formatDate(date?: string | null) {
  if (!date) return "Unknown";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "Unknown";
  return format(parsed, "MMM d, yyyy");
}

const cardGrid = "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

function WatchlistSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 h-36 rounded-xl bg-slate-800/60 animate-pulse" />
        <div className="mb-5 grid grid-cols-2 gap-2 sm:mb-8 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-24 rounded-lg bg-slate-800/50 animate-pulse" />
          ))}
        </div>
        <div className={cardGrid}>
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="aspect-[2/3] rounded-xl bg-slate-800/50 animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}

function EmptyWatchlist() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-[calc(100vh-92px)] max-w-3xl items-center justify-center px-4 py-16 text-center">
        <div>
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10">
            <Heart className="h-9 w-9 text-cyan-300" />
          </div>
          <h1 className="text-3xl font-bold text-white sm:text-4xl">Your watchlist is empty</h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">
            Save movies and TV shows you want to watch later. Your newest saves will appear here with real release dates, ratings, and quick actions.
          </p>
          <Button asChild className="mt-8 bg-cyan-400 text-slate-950 hover:bg-cyan-300">
            <Link href="/explore">
              <Search className="mr-2 h-4 w-4" />
              Browse Explore
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Heart;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 sm:p-4">
      <div className="flex items-center justify-between gap-1">
        <span className="text-xs text-slate-400 sm:text-sm">{label}</span>
        <Icon className="h-4 w-4 shrink-0 text-cyan-300" />
      </div>
      <div className="mt-1 text-xl font-semibold text-white sm:mt-3 sm:text-2xl">{value}</div>
    </div>
  );
}

function WatchlistCard({
  item,
  opened,
  removing,
  selecting,
  selected,
  onSelect,
  onRemove,
  onStatusChange,
}: {
  item: EnrichedWatchlistItem;
  opened?: RecentWatch;
  removing?: boolean;
  selecting: boolean;
  selected: boolean;
  onSelect: () => void;
  onRemove: (item: EnrichedWatchlistItem) => void;
  onStatusChange: (item: EnrichedWatchlistItem, status: WatchStatus) => void;
}) {
  const detailHref = item.mediaType === "movie" ? `/movie/${item.id}` : `/tv/${item.id}`;
  const upcoming = isFutureDate(item.releaseDate);
  const season = opened?.current_season;
  const episode = opened?.current_episode;
  const canResume = item.mediaType === "tv" && !upcoming &&
    typeof season === "number" && Number.isInteger(season) && season >= 0 &&
    typeof episode === "number" && Number.isInteger(episode) && episode > 0;
  let actionHref = detailHref;
  let actionLabel = "Details";
  if (canResume) {
    actionHref = `/watch-tv/${item.id}/season/${season}/episode/${episode}`;
    actionLabel = `Resume S${season} E${episode}`;
  } else if (!upcoming && item.mediaType === "movie") {
    actionHref = `/watch-movie/${item.id}`;
    actionLabel = opened ? "Watch again" : "Watch";
  } else if (!upcoming) {
    actionLabel = "Episodes";
  }
  const cardMedia = {
    id: item.id,
    poster_path: item.posterPath || null,
    vote_average: item.rating,
  };

  return (
    <article className="flex min-w-0 flex-col rounded-2xl">
      {item.mediaType === "movie" ? (
        <MovieCard movie={{ ...cardMedia, title: item.title, release_date: item.releaseDate }} />
      ) : (
        <TVShowCard show={{
          ...cardMedia,
          name: item.title,
          first_air_date: item.releaseDate || "",
          backdrop_path: item.backdropPath || null,
          overview: "",
          vote_count: 0,
          genre_ids: [],
          next_episode_to_air: item.nextEpisode,
        }} />
      )}
      <div className="mt-auto space-y-2 px-1 pt-3 sm:px-2">

        <div className="text-xs text-slate-500">Saved {formatDate(item.addedAt)}</div>
        <div className="space-y-1">
          <select
            aria-label={`Watch status for ${item.title}`}
            value={item.status}
            disabled={removing}
            onChange={(event) => onStatusChange(item, event.target.value as WatchStatus)}
            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-1.5 text-sm sm:min-h-10 text-white sm:px-2 sm:text-sm"
          >
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {selecting && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm text-slate-200">
              <input type="checkbox" checked={selected} onChange={onSelect} disabled={removing}
                aria-label={`Select ${item.title}`} className="size-4 accent-cyan-400" />
              Select
            </label>
          )}
        </div>

        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Button asChild variant="outline" className="h-11 w-full min-w-0 gap-1 sm:h-10 border-slate-700 bg-slate-900 px-2 text-xs text-teal-200 sm:text-sm">
            <Link href={actionHref} title={actionLabel}>
              <Play className="hidden size-3.5 shrink-0 sm:block" />
              <span className="truncate">{actionLabel}</span>
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11 border-slate-700 bg-slate-900 text-slate-300 sm:size-10 hover:border-red-400/30 hover:bg-red-500/15 hover:text-red-100"
            disabled={removing}
            onClick={() => onRemove(item)}
            aria-label={`Remove ${item.title} from watchlist`}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </article>
  );
}

export function WatchlistView({
  enrichedItems,
  history,
  loading,
  loadError,
  loadingDetails,
  removing,
  onRetry,
  onRemove,
  onStatusChange,
}: {
  enrichedItems: EnrichedWatchlistItem[];
  history?: RecentWatch[];
  loading?: boolean;
  loadError?: boolean;
  loadingDetails?: boolean;
  removing?: boolean;
  onRetry: () => void;
  onRemove: (items: EnrichedWatchlistItem[]) => Promise<boolean>;
  onStatusChange: (item: EnrichedWatchlistItem, status: WatchStatus) => void;
}) {
  const [filter, setFilter] = useState<FilterType>("all");
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [query, setQuery] = useState("");
  const [onlyUnstarted, setOnlyUnstarted] = useState(false);
  const [status, setStatus] = useState<"all" | WatchStatus>("all");
  const selection = useLibrarySelection<string>();
  const selectedItems = enrichedItems.filter((item) => selection.selected.includes(itemKey(item.mediaType, item.id)));

  const openedByKey = useMemo(() => {
    const opened = new Map<string, RecentWatch>();
    for (const entry of history ?? []) {
      const id = entry.media_type === "movie" ? entry.movie_id : entry.tv_id;
      if (id && !opened.has(itemKey(entry.media_type, id))) {
        opened.set(itemKey(entry.media_type, id), entry);
      }
    }
    return opened;
  }, [history]);

  const backgroundPath = useMemo(() => enrichedItems.reduce<EnrichedWatchlistItem | undefined>((latest, item) => {
    if (!item.backdropPath) return latest;
    const savedAt = Date.parse(item.addedAt) || 0;
    const latestSavedAt = latest ? Date.parse(latest.addedAt) || 0 : 0;
    return !latest || savedAt > latestSavedAt ? item : latest;
  }, undefined)?.backdropPath, [enrichedItems]);

  const filteredItems = useMemo(() => {
    const normalize = (title: string) => title.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d");
    const normalizedQuery = normalize(query.trim());

    return enrichedItems
      .filter((item) => filter === "all" || item.mediaType === filter)
      .filter((item) => status === "all" || item.status === status)
      .filter((item) => !onlyUnstarted || !history || !openedByKey.has(itemKey(item.mediaType, item.id)))
      .filter((item) => {
        if (!normalizedQuery) return true;
        return [item.title, item.originalTitle].some((title) => title && normalize(title).includes(normalizedQuery));
      })
      .sort((a, b) => {
        if (sortMode === "rating") return b.rating - a.rating;
        if (sortMode === "title") return a.title.localeCompare(b.title);
        if (sortMode === "release") {
          return new Date(b.releaseDate || 0).getTime() - new Date(a.releaseDate || 0).getTime();
        }
        return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
      });
  }, [enrichedItems, filter, history, onlyUnstarted, openedByKey, query, sortMode, status]);

  const stats = useMemo(() => {
    const movies = enrichedItems.filter((item) => item.mediaType === "movie").length;
    const tvShows = enrichedItems.filter((item) => item.mediaType === "tv").length;
    const rated = enrichedItems.filter((item) => item.rating > 0);
    const average = rated.length
      ? (rated.reduce((sum, item) => sum + item.rating, 0) / rated.length).toFixed(1)
      : "0.0";

    return {
      total: enrichedItems.length,
      movies,
      tvShows,
      average,
    };
  }, [enrichedItems]);

  const mobile = useMobileLayout();
  if (mobile && loading) return <MobileSkeleton variant="catalog" />;
  if (loading) return <WatchlistSkeleton />;
  if (loadError) return (
    <div role="alert" className="mx-auto mt-8 max-w-xl rounded-xl border border-slate-800 bg-slate-950 p-6">
      <p className="text-white">We couldn’t load your watchlist.</p>
      <Button type="button" variant="outline" className="mt-3" onClick={onRetry}>Try again</Button>
    </div>
  );
  if (enrichedItems.length === 0) return <EmptyWatchlist />;

  return (
    <main className={catalogBackdropScope + " relative isolate min-h-screen overflow-clip bg-background"}>
      <CatalogBackdrop path={backgroundPath} />
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-8 lg:px-8">
        <section className="mb-5 rounded-xl border border-slate-800 bg-slate-950 sm:mb-8">
          <div className="grid gap-3 p-4 sm:gap-6 sm:p-5 lg:grid-cols-[1fr_auto] lg:items-end lg:p-7">
            <div>
              <div className="mb-4 hidden items-center rounded-full border border-cyan-300/20 sm:inline-flex bg-cyan-300/10 px-3 py-1 text-sm text-cyan-100">
                <Heart className="mr-2 h-4 w-4" />
                Personal Library
              </div>
              <h1 className="text-3xl font-bold text-white sm:text-4xl">Watchlist</h1>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-400 sm:mt-3">
                Your saved movies and TV shows.
                {loadingDetails ? " Updating details…" : ""}
              </p>
            </div>

            <Button asChild variant="outline" className="min-h-11 border-cyan-300/30 text-cyan-100 hover:bg-cyan-300/10 sm:min-h-0">
              <Link href="/explore">
                <Search className="mr-2 h-4 w-4" />
                Add More
              </Link>
            </Button>
          </div>
        </section>

        <section className="mb-5 grid grid-cols-2 gap-2 sm:mb-8 sm:gap-4 lg:grid-cols-4">
          <StatCard label="Saved Titles" value={stats.total.toString()} icon={Heart} />
          <StatCard label="Movies" value={stats.movies.toString()} icon={Film} />
          <StatCard label="TV Shows" value={stats.tvShows.toString()} icon={Tv} />
          <StatCard label="Average Rating" value={stats.average} icon={Star} />
        </section>

        <section className="mb-5 rounded-xl border border-slate-800 bg-slate-950 sm:mb-8/70 p-4">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto] lg:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Search your watchlist"
                placeholder="Search your watchlist"
                className="min-h-11 border-slate-700 bg-slate-900/80 pl-9 text-white sm:min-h-0 placeholder:text-slate-500"
              />
            </div>

            <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-1">
              {[
                { value: "all", label: "All" },
                { value: "movie", label: "Movies" },
                { value: "tv", label: "TV Shows" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={filter === option.value}
                  onClick={() => setFilter(option.value as FilterType)}
                  className={`min-h-11 flex-1 rounded-md px-2 py-2 text-sm transition-colors sm:min-h-0 sm:flex-none sm:px-3 ${
                    filter === option.value
                      ? "bg-cyan-400 text-slate-950"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 text-sm text-slate-300 sm:py-2">
              <ListFilter className="h-4 w-4 shrink-0 text-cyan-300" />
              <select
                aria-label="Sort watchlist"
                value={sortMode}
                onChange={(event) => setSortMode(event.target.value as SortMode)}
                className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-white outline-none sm:min-h-0 sm:text-sm"
              >
                <option className="bg-slate-950" value="recent">Recently saved</option>
                <option className="bg-slate-950" value="rating">Highest rated</option>
                <option className="bg-slate-950" value="title">Title A-Z</option>
                <option className="bg-slate-950" value="release">Newest release</option>
              </select>
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <select aria-label="Filter by watch status" value={status}
              onChange={(event) => setStatus(event.target.value as typeof status)}
              className="min-h-11 rounded-md border border-slate-700 bg-slate-900 px-3 text-sm text-white">
              <option value="all">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            {history && <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={onlyUnstarted} onChange={(event) => setOnlyUnstarted(event.target.checked)}
                className="size-4 rounded border-slate-600 accent-cyan-400" />
              Not started
            </label>}
            {selection.enabled ? (
              <>
                <Button type="button" variant="outline" className="min-h-11" disabled={removing} onClick={selection.clear}>Cancel selection</Button>
                <Button type="button" variant="destructive" className="min-h-11" disabled={!selectedItems.length || removing}
                  onClick={() => void onRemove(selectedItems).then((removed) => { if (removed) selection.clear(); })}>
                  Remove ({selectedItems.length})
                </Button>
              </>
            ) : (
              <Button type="button" variant="outline" className="min-h-11" onClick={selection.start}>Select multiple</Button>
            )}
          </div>
        </section>

        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-10 text-center">
            <Grid3X3 className="mx-auto h-10 w-10 text-slate-500" />
            <h2 className="mt-4 text-xl font-semibold text-white">No titles match your filters</h2>
            <p className="mt-2 text-sm text-slate-400">Try clearing the search or adjusting the filters.</p>
          </div>
        ) : (
          <div className={cardGrid}>
            {filteredItems.map((item) => (
              <WatchlistCard
                key={`${item.mediaType}-${item.id}-${item.addedAt}`}
                item={item}
                opened={openedByKey.get(itemKey(item.mediaType, item.id))}
                removing={removing}
                selecting={selection.enabled}
                selected={selection.selected.includes(itemKey(item.mediaType, item.id))}
                onSelect={() => selection.toggle(itemKey(item.mediaType, item.id))}
                onRemove={(target) => void onRemove([target])}
                onStatusChange={onStatusChange}
              />
            ))}
          </div>
        )}

        <BackToTop />
      </div>
    </main>
  );
}

export function WatchlistPage({ userKey }: { userKey: string }) {
  const { items, currentUserKey, hasLoaded, isLoading, error, fetchWatchlist, editWatchlist } = useWatchlistStore();
  const { toast } = useToast();
  const history = useRecentWatches();
  const [removing, setRemoving] = useState(false);

  const saved = currentUserKey === userKey && hasLoaded ? items : [];
  const metadata = useQueries({
    queries: saved.map((item) => ({
      queryKey: ["watchlist-metadata", item.mediaType, item.id],
      staleTime: 10 * 60_000,
      retry: false,
      queryFn: async () => item.mediaType === "movie"
        ? fetchMovieMetadata(item.id, "en-US")
        : fetchTVShowMetadata(item.id),
    })),
  });
  const enrichedItems: EnrichedWatchlistItem[] = saved.map((item, index) => {
    const details = metadata[index]?.data;
    const movie = details && "title" in details ? details : undefined;
    const show = details && "name" in details ? details : undefined;
    const releaseDate = movie?.release_date || show?.first_air_date || null;

    return {
      ...item,
      title: movie?.title || show?.name || item.title,
      originalTitle: movie?.original_title || show?.original_name,
      posterPath: details?.poster_path || item.posterPath,
      backdropPath: details?.backdrop_path || "",
      releaseDate,
      rating: details?.vote_average || 0,
      nextEpisode: show?.next_episode_to_air,
    };
  });

  const undoRemoval = async (removed: WatchlistItem[]) => {
    if (useWatchlistStore.getState().currentUserKey !== userKey) return;
    try {
      await editWatchlist({ action: "restore", items: removed });
      toast({ title: "Restored to Watchlist", stack: "watchlist" });
    } catch {
      toast({ title: "Couldn’t restore to Watchlist", variant: "destructive", stack: "watchlist",
        action: <ToastAction altText="Retry restoring Watchlist items" onClick={() => void undoRemoval(removed)}>Try Again</ToastAction> });
    }
  };

  const remove = async (selected: EnrichedWatchlistItem[]) => {
    if (removing) return false;
    const selectedKeys = new Set(selected.map((item) => itemKey(item.mediaType, item.id)));
    const removed = saved.filter((item) => selectedKeys.has(itemKey(item.mediaType, item.id)));
    if (!removed.length) return false;
    setRemoving(true);
    try {
      await editWatchlist({ action: "remove", items: removed });
      toast({
        stack: "watchlist",
        title: `${removed.length === 1 ? "Title removed" : `${removed.length} titles removed`} from Watchlist`,
        action: <ToastAction altText="Undo removal from Watchlist" onClick={() => void undoRemoval(removed)}>Undo</ToastAction>,
      });
      return true;
    } catch {
      toast({ title: "Couldn’t remove title", description: "Please try again.", variant: "destructive", stack: "watchlist" });
      return false;
    } finally {
      setRemoving(false);
    }
  };

  const updateStatus = async (item: EnrichedWatchlistItem, status: WatchStatus) => {
    if (removing) return;
    setRemoving(true);
    try {
      await editWatchlist({ action: "status", items: [item], status });
    } catch {
      toast({ title: "Couldn’t update watch status", description: "Please try again.", variant: "destructive", stack: "watchlist" });
    } finally {
      setRemoving(false);
    }
  };

  return (
    <WatchlistView
      enrichedItems={enrichedItems}
      history={history}
      loading={currentUserKey !== userKey || (!hasLoaded && (isLoading || !error))}
      loadError={!hasLoaded && Boolean(error)}
      loadingDetails={metadata.some((item) => item.isPending)}
      removing={removing}
      onRetry={() => void fetchWatchlist(true)}
      onRemove={remove}
      onStatusChange={(item, status) => void updateStatus(item, status)}
    />
  );
}
