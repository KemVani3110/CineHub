"use client";

import { useEffect, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { useAuth } from "@/hooks/useAuth";
import { recentHistoryKey, useRecentHistoryQuery, type RecentWatch } from "@/hooks/useRecentWatches";

export interface HistoryItem {
  id?: number;
  mediaType: "movie" | "tv";
  movieId?: number;
  tvId?: number;
  title: string;
  posterPath: string;
  watchedAt: string;
  currentSeason?: number | null;
  currentEpisode?: number | null;
  hiddenFromContinue?: boolean;
  markedWatched?: boolean;
}

type HistoryChange = {
  mediaType: HistoryItem["mediaType"];
  mediaId: number;
  hiddenFromContinue?: boolean;
  markedWatched?: boolean;
};

const emptyHistory: HistoryItem[] = [];

export const useHistory = () => {
  const { user } = useAuth();
  const userId = user?.uid ?? user?.email;
  const queryClient = useQueryClient();
  const query = useRecentHistoryQuery();
  const history = useMemo<HistoryItem[]>(() => query.data?.map((item) => ({
    id: item.id,
    mediaType: item.media_type,
    movieId: item.movie_id ?? undefined,
    tvId: item.tv_id ?? undefined,
    title: item.title,
    posterPath: item.poster_path,
    watchedAt: item.watched_at,
    currentSeason: item.current_season,
    currentEpisode: item.current_episode,
    hiddenFromContinue: item.hidden_from_continue,
    markedWatched: item.marked_watched,
  })) ?? emptyHistory, [query.data]);

  const updateHistory = async (items: HistoryChange[]) => {
    const response = await authenticatedFetch("/api/history", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    }, user?.uid);
    if (!response.ok) throw new Error("Failed to update history");

    const key = [...recentHistoryKey, userId] as const;
    await queryClient.cancelQueries({ queryKey: key });
    const changes = new Map(items.map((item) => [`${item.mediaType}:${item.mediaId}`, item]));
    queryClient.setQueryData<RecentWatch[]>(key, (current) => current?.map((record) => {
      const change = changes.get(`${record.media_type}:${record.movie_id ?? record.tv_id}`);
      if (!change) return record;
      return {
        ...record,
        hidden_from_continue: change.hiddenFromContinue ?? record.hidden_from_continue,
        marked_watched: change.markedWatched ?? record.marked_watched,
      };
    }));
    void queryClient.invalidateQueries({ queryKey: key });
  };

  const deleteHistory = async (id?: number) => {
    const response = await authenticatedFetch(id === undefined ? "/api/history" : `/api/history?id=${id}`, {
      method: "DELETE",
    }, user?.uid);
    if (!response.ok) throw new Error("Failed to remove history");

    const key = [...recentHistoryKey, userId] as const;
    await queryClient.cancelQueries({ queryKey: key });
    queryClient.setQueryData<RecentWatch[]>(key, (current) =>
      id === undefined ? [] : current?.filter((item) => item.id !== id)
    );
    void queryClient.invalidateQueries({ queryKey: key });
  };

  return {
    history,
    isLoading: Boolean(user) && query.isPending,
    isError: query.isError,
    refetch: query.refetch,
    updateHistory,
    deleteHistory,
  };
};

export function useRecordOpenedTitle({
  ready,
  mediaType,
  mediaId,
  title,
  posterPath,
  season,
  episode,
}: {
  ready: boolean;
  mediaType?: "movie" | "tv";
  mediaId?: number | string;
  title: string;
  posterPath?: string;
  season?: number | string;
  episode?: number | string;
}) {
  const { user } = useAuth();
  const uid = user?.uid;
  const userId = uid ?? user?.email;
  const queryClient = useQueryClient();
  const recorded = useRef<string | null>(null);

  useEffect(() => {
    if (!ready || userId === undefined || !mediaType || !mediaId || posterPath === undefined) return;
    const key = `${userId}:${mediaType}:${mediaId}:${season ?? ""}:${episode ?? ""}`;
    if (recorded.current === key) return;
    recorded.current = key;

    void authenticatedFetch("/api/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mediaType,
        movieId: mediaType === "movie" ? Number(mediaId) : null,
        tvId: mediaType === "tv" ? Number(mediaId) : null,
        title,
        posterPath,
        currentSeason: season !== undefined ? Number(season) : null,
        currentEpisode: episode !== undefined ? Number(episode) : null,
      }),
    }, uid).then((response) => {
      if (!response.ok) throw new Error("Failed to record watch history");
      void queryClient.invalidateQueries({ queryKey: [...recentHistoryKey, userId] });
    }).catch((error) => {
      if (recorded.current === key) recorded.current = null;
      console.error("Could not record opened title:", error);
    });
  }, [ready, userId, uid, mediaType, mediaId, title, posterPath, season, episode, queryClient]);
}
