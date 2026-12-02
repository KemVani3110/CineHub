"use client";

import { useQuery } from "@tanstack/react-query";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { useAuth } from "@/hooks/useAuth";

export type RecentWatch = {
  id: number;
  media_type: "movie" | "tv";
  movie_id: number | null;
  tv_id: number | null;
  title: string;
  poster_path: string;
  watched_at: string;
  current_season: number | null;
  current_episode: number | null;
  hidden_from_continue?: boolean;
  marked_watched?: boolean;
};

export const recentHistoryKey = ["recent-watches"] as const;

export function useRecentHistoryQuery() {
  const { user } = useAuth();
  return useQuery<RecentWatch[]>({
    queryKey: [...recentHistoryKey, user?.uid ?? user?.email],
    enabled: Boolean(user),
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      const response = await authenticatedFetch("/api/history", { signal, cache: "no-store" }, user?.uid);
      if (!response.ok) throw new Error("Failed to load recent watch history");
      const history: RecentWatch[] = await response.json();
      return history.filter((item) =>
        (item.media_type === "movie" && item.movie_id) ||
        (item.media_type === "tv" && item.tv_id)
      );
    },
  });
}

export function useRecentWatches() {
  return useRecentHistoryQuery().data;
}
