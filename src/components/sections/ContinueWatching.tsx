"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { onAuthStateChanged } from "firebase/auth";
import { ArrowRight, Film, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { auth } from "@/lib/firebase";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { getImageUrl } from "@/services/tmdb";

type RecentWatch = {
  media_type: "movie" | "tv";
  movie_id: number | null;
  tv_id: number | null;
  title: string;
  poster_path: string;
  current_season: number | null;
  current_episode: number | null;
};

const VISIBLE_ITEMS = 6;

export default function ContinueWatching() {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => onAuthStateChanged(auth, (user) => setUserId(user?.uid ?? null)), []);

  const { data: items } = useQuery({
    queryKey: ["continue-watching", userId],
    enabled: userId !== null,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      if (!userId || auth.currentUser?.uid !== userId) return [];
      const response = await authenticatedFetch("/api/history", { signal, cache: "no-store" });
      if (!response.ok) throw new Error("Failed to load recent watch history");
      const history: RecentWatch[] = await response.json();

      return history
        .filter((item) =>
          (item.media_type === "movie" && item.movie_id) ||
          (item.media_type === "tv" && item.tv_id)
        )
        .slice(0, VISIBLE_ITEMS);
    },
  });

  if (!userId || !items?.length) return null;

  return (
    <section aria-labelledby="continue-watching-title" className="my-10 space-y-4 sm:my-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="continue-watching-title" className="text-2xl font-bold text-white sm:text-3xl">
          Continue Watching
        </h2>
        <Link
          href="/history"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-teal-300 hover:underline"
        >
          View history <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {items.map((item) => {
          const isMovie = item.media_type === "movie";
          const episode = !isMovie && item.current_season !== null && item.current_episode !== null
            ? "S" + item.current_season + "E" + item.current_episode
            : null;
          const href = isMovie
            ? "/watch-movie/" + item.movie_id
            : "/watch-tv/" + item.tv_id + "/season/" + (item.current_season ?? 1)
              + "/episode/" + (item.current_episode ?? 1);
          const episodeSuffix = " - " + episode;
          const title = episode && item.title.endsWith(episodeSuffix)
            ? item.title.slice(0, -episodeSuffix.length)
            : item.title;

          return (
            <li key={item.media_type + ":" + (isMovie ? item.movie_id : item.tv_id)} className="min-w-0">
              <Link
                href={href}
                className="group block h-full overflow-hidden rounded-xl border border-slate-700/70 bg-slate-900/90 transition-colors hover:border-teal-400/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
              >
                <div className="relative grid aspect-video place-items-center overflow-hidden bg-slate-800">
                  {item.poster_path ? (
                    <Image
                      src={getImageUrl(item.poster_path)}
                      alt=""
                      fill
                      sizes="(min-width: 1280px) 16vw, (min-width: 640px) 33vw, 50vw"
                      className="object-cover object-[center_35%]"
                    />
                  ) : (
                    <Film aria-hidden="true" className="h-8 w-8 text-slate-500" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 to-transparent" />
                  <span className="absolute bottom-2.5 left-2.5 rounded-full bg-slate-950/80 p-2 text-white ring-1 ring-white/30 group-hover:bg-teal-700">
                    <Play aria-hidden="true" className="h-4 w-4 fill-current" />
                  </span>
                </div>
                <div className="space-y-1 p-3">
                  <p className="truncate text-sm font-semibold text-white" title={title}>
                    {title || "Untitled"}
                  </p>
                  <p className="text-xs text-slate-400">{isMovie ? "Movie" : episode || "TV show"}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
