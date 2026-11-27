"use client";

import { useQueries } from "@tanstack/react-query";
import { useRecentWatches } from "@/hooks/useRecentWatches";
import { fetchMediaBackdrop, fetchMovies, fetchTVShows, fetchTrendingTVShows } from "@/services/tmdb";

type MediaType = "movie" | "tv";

const movieLists = ["popular", "top_rated", "now_playing", "upcoming"] as const;
const tvLists = ["popular", "top_rated", "hot", "on_the_air"] as const;

const fallbackBackdrops = {
  movie: [
    "/hZkgoQYus5vegHoetLkCJzb17zJ.jpg",
    "/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg",
    "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
    "/nMKdUUepR0i5zn0y1T4CsSB5chy.jpg",
  ],
  tv: [
    "/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg",
    "/zZqpAXxVSBtxV9qPBcscfXBcL2w.jpg",
    "/9P4IIMYY3HifqeruZq0ZZ9g7YUi.jpg",
    "/9vMzIrMIncPmtalcxh1MOrgcE6C.jpg",
  ],
};

export function selectCatalogBackdrops(
  recent: (string | null | undefined)[],
  lists: (string | null | undefined)[][],
  fallback: string[],
  day: number
) {
  const distinctRecent = [...new Set(recent.filter((path): path is string => Boolean(path)))];
  const used = new Set(distinctRecent);
  return lists.map((paths, index) => {
    if (distinctRecent[index]) return distinctRecent[index];

    const available = [...new Set(paths.filter((path): path is string => Boolean(path)))].slice(0, 8);
    const offset = available.length ? (day + index) % available.length : 0;
    const candidates = [...available.slice(offset), ...available.slice(0, offset), ...fallback];
    const path = candidates.find((candidate) => !used.has(candidate));
    if (path) used.add(path);
    return path;
  });
}

export function useCatalogBackdrops(mediaType: MediaType) {
  const history = useRecentWatches();
  const historyIds = [...new Set((history ?? [])
    .filter((entry) => entry.media_type === mediaType)
    .flatMap((entry) => {
      const id = mediaType === "movie" ? entry.movie_id : entry.tv_id;
      return id ? [id] : [];
    }))].slice(0, 4);

  const recent = useQueries({
    queries: historyIds.map((id) => ({
      queryKey: ["catalog-backdrop", mediaType, id],
      queryFn: () => fetchMediaBackdrop(mediaType, id),
      retry: false,
    })),
  });

  // Use the same first-page query keys as the shelves to avoid duplicate list requests.
  const movieQueries = movieLists.map((list) => ({
    queryKey: ["movies", list, 1],
    queryFn: () => fetchMovies(list, 1),
  }));
  const tvQueries = tvLists.map((list) => ({
    queryKey: list === "hot" ? ["trendingTVShows", 2] : ["tvShows", list, 1],
    queryFn: () => list === "hot" ? fetchTrendingTVShows(2) : fetchTVShows(list, 1),
  }));
  const listQueries: {
    queryKey: (string | number)[];
    queryFn: () => Promise<{ results?: { backdrop_path?: string | null }[] }>;
  }[] = mediaType === "movie" ? movieQueries : tvQueries;
  const lists = useQueries({ queries: listQueries });
  const day = Math.floor(Date.now() / 86_400_000);

  return selectCatalogBackdrops(
    recent.some((query) => query.isPending) ? [] : recent.map((query) => query.data),
    lists.map((query) => query.data?.results?.map((item) => item.backdrop_path) ?? []),
    fallbackBackdrops[mediaType],
    day
  );
}
