"use client";

import { useQuery } from "@tanstack/react-query";
import { MovieCard } from "@/components/common/MovieCard";
import { TVShowCard } from "@/components/common/TVShowCard";
import { discoverMovies, discoverTVShows } from "@/services/tmdb";
import type { TMDBMovie, TMDBMovieDetails, TMDBTV, TMDBTVDetails, TMDBTVShow } from "@/types/tmdb";
import { MobileSkeleton } from "./MobileSkeleton";

export default function MobileSimilarTitles({ media }: { media: TMDBMovieDetails | TMDBTVDetails }) {
  const movie = "title" in media;
  const title = movie ? "Similar Movies" : "Similar TV Shows";
  const label = title.toLowerCase();
  const headingId = movie ? "mobile-similar-movies" : "mobile-similar-tv";
  const similar = media.similar?.filter((item) => item.id !== media.id) ?? [];
  const genre = media.genres?.[0]?.id;
  const related = useQuery({
    queryKey: ["mobile-related-titles", movie ? "movie" : "tv", media.id, genre],
    enabled: similar.length === 0,
    queryFn: async (): Promise<(TMDBMovie | TMDBTVShow)[]> => {
      const filters = genre ? { with_genres: genre } : {};
      const response = await (movie ? discoverMovies(filters, true) : discoverTVShows(filters, true));
      return response.results ?? [];
    },
  });
  const results: (TMDBMovie | TMDBTV | TMDBTVShow)[] = similar.length ? similar : related.data ?? [];
  const cards = results.filter((item) => item.id !== media.id).slice(0, 10);

  return (
    <section aria-labelledby={headingId} className="mb-6 min-w-0">
      <h2 id={headingId} className="mb-3 text-lg font-bold">{title}</h2>
      {!similar.length && related.isPending ? <MobileSkeleton variant="shelf" label={`Loading ${label}`} /> :
        cards.length ? (
          <div className="cine-mobile-watch-similar">
            {cards.map((item) => "title" in item ? <MovieCard key={item.id} movie={item} /> : (
              <TVShowCard key={item.id} show={{ ...item, poster_path: item.poster_path ?? null, backdrop_path: item.backdrop_path ?? null }} />
            ))}
          </div>
        ) : related.isError ? (
          <p className="text-sm text-text-sub">
            Could not load {label}. <button type="button" onClick={() => void related.refetch()} className="min-h-11 text-cinehub-accent underline">Retry</button>
          </p>
        ) : <p className="text-sm text-text-sub">No {label} are available.</p>}
    </section>
  );
}
