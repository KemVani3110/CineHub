"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { authenticatedFetch } from "@/lib/firebase-auth-api";

export type RecentWatch = {
  media_type: "movie" | "tv";
  movie_id: number | null;
  tv_id: number | null;
  title: string;
  poster_path: string;
  current_season: number | null;
  current_episode: number | null;
};

export function useRecentWatches() {
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => onAuthStateChanged(auth, (user) => setUserId(user?.uid ?? null)), []);

  const { data } = useQuery({
    queryKey: ["recent-watches", userId],
    enabled: userId !== null,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      if (!userId || auth.currentUser?.uid !== userId) return [];
      const response = await authenticatedFetch("/api/history", { signal, cache: "no-store" });
      if (!response.ok) throw new Error("Failed to load recent watch history");
      const history: RecentWatch[] = await response.json();
      return history.filter((item) =>
        (item.media_type === "movie" && item.movie_id) ||
        (item.media_type === "tv" && item.tv_id)
      );
    },
  });

  return userId ? data : undefined;
}
