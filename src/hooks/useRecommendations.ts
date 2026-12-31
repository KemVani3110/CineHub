import { useState, useEffect, useCallback, useRef } from "react";
import { TMDBMovie, TMDBTV, TMDBTVShow } from "@/types/tmdb";
import {
  discoverMovies,
  discoverTVShows,
  fetchMovieDetails,
  fetchTVShowDetails,
  fetchTrendingMovies,
  fetchTrendingTVShows,
  getActorDetails,
} from "@/services/tmdb";
import { useWatchlistWithUser } from "@/store/watchlistStore";
import { useHistory } from "@/hooks/useHistory";
import { useAuth } from "@/hooks/useAuth";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { recommendationFeedbackKey, type RecommendationFeedback } from "@/lib/recommendation-feedback";

type MediaType = "movie" | "tv";
type RecommendationMode = "personalized" | "fallback" | "empty" | "guest";
const RECOMMENDATION_REFRESH_MS = 10 * 60 * 1000;
const AUTO_ROTATION_BONUS = 8;
const MANUAL_RANDOM_BONUS = 90;
const DIVERSITY_SCORE_WINDOW = 12;
const RECOMMENDATION_LIMIT = 10;

export interface Recommendation {
  movie?: TMDBMovie;
  tvShow?: TMDBTVShow;
  reason: string;
}

interface ScoredRecommendation extends Recommendation {
  mediaType: MediaType;
  id: number;
  score: number;
}

function selectRecommendations(candidates: Iterable<ScoredRecommendation>): Recommendation[] {
  const ranked = Array.from(candidates).sort((a, b) => b.score - a.score || a.id - b.id);
  const selected: Recommendation[] = [];

  while (ranked.length && selected.length < RECOMMENDATION_LIMIT) {
    const previousReason = selected.at(-1)?.reason;
    const scoreFloor = ranked[0].score - DIVERSITY_SCORE_WINDOW;
    const variedIndex = ranked.findIndex((candidate) =>
      candidate.score >= scoreFloor && candidate.reason !== previousReason
    );
    const [{ movie, tvShow, reason }] = ranked.splice(Math.max(0, variedIndex), 1);
    selected.push({ movie, tvShow, reason });
  }

  return selected;
}

interface RefreshRecommendationsOptions {
  randomize?: boolean;
}

interface WatchlistSeed {
  id: number;
  mediaType: MediaType;
  title: string;
  addedAt: string;
}

interface HistorySeed {
  id: number;
  mediaType: MediaType;
  title: string;
  watchedAt: string;
}

interface RatingSeed {
  mediaId: number;
  mediaType: MediaType;
  rating: number;
  updatedAt: string;
}

interface FavoriteActorSeed {
  actorId: number;
  name: string;
  addedAt: string;
}

interface RecommendationSignals {
  ratings: RatingSeed[];
  favoriteActors: FavoriteActorSeed[];
  feedback: RecommendationFeedback[];
}

const mediaKey = (mediaType: MediaType, id: number) => `${mediaType}:${id}`;

const scoreRating = (rating?: number) => (rating || 0) * 10;

const stableRotationBonus = (key: string, seed: number, maxBonus: number) => {
  let hash = 0;
  const input = `${key}:${seed}`;

  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) % 9973;
  }

  return hash % maxBonus;
};

const normalizeTVShow = (tvShow: TMDBTV): TMDBTVShow => ({
  ...tvShow,
  poster_path: tvShow.poster_path || null,
  backdrop_path: tvShow.backdrop_path || null,
}) as TMDBTVShow;

const isMovieCredit = (credit: any) => credit?.media_type === "movie" && credit?.id && credit?.poster_path;
const isTVShowCredit = (credit: any) => credit?.media_type === "tv" && credit?.id && credit?.poster_path;

async function fetchRecommendationSignals(uid?: string): Promise<RecommendationSignals> {
  const response = await authenticatedFetch("/api/recommendations/signals", { cache: "no-store" }, uid);
  if (!response.ok) throw new Error("Could not load recommendation preferences.");
  const data = await response.json();
  return {
    ratings: Array.isArray(data.ratings) ? data.ratings : [],
    favoriteActors: Array.isArray(data.favoriteActors) ? data.favoriteActors : [],
    feedback: Array.isArray(data.feedback) ? data.feedback : [],
  };
}

export function useRecommendations() {
  const { user, loading: isResolvingSession } = useAuth();
  const owner = user?.uid ?? user?.email;
  const { items: watchlistItems } = useWatchlistWithUser();
  const { history } = useHistory();
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<RecommendationMode>("guest");
  const [hidden, setHidden] = useState<{ owner?: string; keys: Record<string, boolean> }>({ keys: {} });
  const currentOwner = useRef(owner);
  const requestVersion = useRef(0);

  const fetchRecommendations = useCallback(async (options?: RefreshRecommendationsOptions) => {
    const version = ++requestVersion.current;
    if (!user) {
      setRecommendations([]);
      setMode("guest");
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const watchlistSeeds: WatchlistSeed[] = [...watchlistItems]
        .sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime())
        .slice(0, 8)
        .map((item) => ({
          id: item.id,
          mediaType: item.mediaType,
          title: item.title,
          addedAt: item.addedAt,
        }));

      const historySeeds: HistorySeed[] = [...history]
        .sort((a, b) => new Date(b.watchedAt).getTime() - new Date(a.watchedAt).getTime())
        .slice(0, 6)
        .map((item) => ({
          id: item.mediaType === "movie" ? Number(item.movieId) : Number(item.tvId),
          mediaType: item.mediaType,
          title: item.title,
          watchedAt: item.watchedAt,
        }))
        .filter((item) => Boolean(item.id));

      const signals = await fetchRecommendationSignals(user.uid);
      const ratingSeeds: RatingSeed[] = signals.ratings
        .filter((item) => ["movie", "tv"].includes(item.mediaType) && item.mediaId)
        .slice(0, 5);
      const favoriteActorSeeds: FavoriteActorSeed[] = signals.favoriteActors.slice(0, 4);

      const excludedKeys = new Set<string>([
        ...watchlistSeeds.map((item) => mediaKey(item.mediaType, item.id)),
        ...historySeeds.map((item) => mediaKey(item.mediaType, item.id)),
        ...ratingSeeds.map((item) => mediaKey(item.mediaType, item.mediaId)),
        ...signals.feedback.map(recommendationFeedbackKey),
      ]);
      const dismissedGenres = new Map<number, number>();
      for (const entry of signals.feedback) {
        if (entry.status !== "dismissed") continue;
        for (const id of entry.genreIds) dismissedGenres.set(id, (dismissedGenres.get(id) ?? 0) + 1);
      }
      const rotationSeed = options?.randomize
        ? Date.now() + Math.floor(Math.random() * 1_000_000)
        : Math.floor(Date.now() / RECOMMENDATION_REFRESH_MS);
      const rotationBonus = options?.randomize
        ? MANUAL_RANDOM_BONUS
        : AUTO_ROTATION_BONUS;

      const candidateMap = new Map<string, ScoredRecommendation>();
      const genreScores = new Map<number, { name: string; score: number }>();

      const collectGenres = (details: any, weight: number) => {
        if (!Array.isArray(details?.genres)) return;
        details.genres.forEach((genre: { id?: number; name?: string }) => {
          if (!genre.id || !genre.name) return;
          const current = genreScores.get(genre.id) || { name: genre.name, score: 0 };
          current.score += weight;
          genreScores.set(genre.id, current);
        });
      };

      const addCandidate = (candidate: ScoredRecommendation) => {
        if (excludedKeys.has(mediaKey(candidate.mediaType, candidate.id))) return;

        const key = mediaKey(candidate.mediaType, candidate.id);
        const existing = candidateMap.get(key);
        const genres = candidate.movie?.genre_ids ?? candidate.tvShow?.genre_ids ?? [];
        const penalty = Math.min(12, genres.reduce((sum, id) => sum + (dismissedGenres.get(id) ?? 0) * 2, 0));
        const rotatedCandidate = {
          ...candidate,
          score: candidate.score - penalty + stableRotationBonus(key, rotationSeed, rotationBonus),
        };

        if (!existing || rotatedCandidate.score > existing.score) {
          candidateMap.set(key, rotatedCandidate);
        }
      };

      await Promise.all([
        ...watchlistSeeds.map(async (seed, index) => {
          try {
            if (seed.mediaType === "movie") {
              const details = await fetchMovieDetails(seed.id);
              collectGenres(details, 10 - index);
              const similarMovies = details.similar?.slice(0, 8) || [];

              similarMovies.forEach((movie: TMDBMovie) => {
                if (!movie.poster_path) return;
                addCandidate({
                  movie,
                  mediaType: "movie",
                  id: movie.id,
                  reason: `Similar to ${seed.title} in your watchlist`,
                  score: 80 - index * 2 + scoreRating(movie.vote_average),
                });
              });
            } else {
              const details = await fetchTVShowDetails(seed.id);
              collectGenres(details, 10 - index);
              const similarTVShows = details.similar?.slice(0, 8) || [];

              similarTVShows.forEach((tvShow: TMDBTV) => {
                if (!tvShow.poster_path) return;
                addCandidate({
                  tvShow: normalizeTVShow(tvShow),
                  mediaType: "tv",
                  id: tvShow.id,
                  reason: `Similar to ${seed.title} in your watchlist`,
                  score: 78 - index * 2 + scoreRating(tvShow.vote_average),
                });
              });
            }
          } catch (error) {
            console.error(`Error fetching watchlist recommendations for ${seed.title}:`, error);
          }
        }),
        ...historySeeds.map(async (seed, index) => {
          try {
            if (seed.mediaType === "movie") {
              const details = await fetchMovieDetails(seed.id);
              collectGenres(details, 7 - index);
              const similarMovies = details.similar?.slice(0, 6) || [];

              similarMovies.forEach((movie: TMDBMovie) => {
                if (!movie.poster_path) return;
                addCandidate({
                  movie,
                  mediaType: "movie",
                  id: movie.id,
                  reason: `Because you recently watched ${seed.title}`,
                  score: 62 - index * 2 + scoreRating(movie.vote_average),
                });
              });
            } else {
              const details = await fetchTVShowDetails(seed.id);
              collectGenres(details, 7 - index);
              const similarTVShows = details.similar?.slice(0, 6) || [];

              similarTVShows.forEach((tvShow: TMDBTV) => {
                if (!tvShow.poster_path) return;
                addCandidate({
                  tvShow: normalizeTVShow(tvShow),
                  mediaType: "tv",
                  id: tvShow.id,
                  reason: `Because you recently watched ${seed.title}`,
                  score: 60 - index * 2 + scoreRating(tvShow.vote_average),
                });
              });
            }
          } catch (error) {
            console.error(`Error fetching history recommendations for ${seed.title}:`, error);
          }
        }),
        ...ratingSeeds.map(async (seed, index) => {
          try {
            if (seed.mediaType === "movie") {
              const details = await fetchMovieDetails(seed.mediaId);
              const title = details.title || "a highly rated movie";
              collectGenres(details, 12 + seed.rating);
              const similarMovies = details.similar?.slice(0, 6) || [];

              similarMovies.forEach((movie: TMDBMovie) => {
                if (!movie.poster_path) return;
                addCandidate({
                  movie,
                  mediaType: "movie",
                  id: movie.id,
                  reason: `Because you rated ${title} ${seed.rating}/5`,
                  score: 88 - index * 2 + seed.rating * 8 + scoreRating(movie.vote_average),
                });
              });
            } else {
              const details = await fetchTVShowDetails(seed.mediaId);
              const title = details.name || "a highly rated show";
              collectGenres(details, 12 + seed.rating);
              const similarTVShows = details.similar?.slice(0, 6) || [];

              similarTVShows.forEach((tvShow: TMDBTV) => {
                if (!tvShow.poster_path) return;
                addCandidate({
                  tvShow: normalizeTVShow(tvShow),
                  mediaType: "tv",
                  id: tvShow.id,
                  reason: `Because you rated ${title} ${seed.rating}/5`,
                  score: 86 - index * 2 + seed.rating * 8 + scoreRating(tvShow.vote_average),
                });
              });
            }
          } catch (error) {
            console.error("Error fetching rating-based recommendations:", error);
          }
        }),
        ...favoriteActorSeeds.map(async (seed, index) => {
          try {
            const details = await getActorDetails(String(seed.actorId));
            const credits = details?.combined_credits?.cast || [];

            credits.slice(0, 16).forEach((credit: any) => {
              if (isMovieCredit(credit)) {
                addCandidate({
                  movie: {
                    ...credit,
                    title: credit.title || credit.name || "Untitled",
                    release_date: credit.release_date || "",
                    media_type: "movie",
                  },
                  mediaType: "movie",
                  id: credit.id,
                  reason: `Because ${seed.name} is one of your favorite actors`,
                  score: 72 - index * 2 + scoreRating(credit.vote_average),
                });
              }

              if (isTVShowCredit(credit)) {
                addCandidate({
                  tvShow: normalizeTVShow({
                    ...credit,
                    name: credit.name || credit.title || "Untitled",
                    first_air_date: credit.first_air_date || "",
                    media_type: "tv",
                  }),
                  mediaType: "tv",
                  id: credit.id,
                  reason: `Because ${seed.name} is one of your favorite actors`,
                  score: 70 - index * 2 + scoreRating(credit.vote_average),
                });
              }
            });
          } catch (error) {
            console.error(`Error fetching actor recommendations for ${seed.name}:`, error);
          }
        }),
      ]);

      const topGenres = Array.from(genreScores.entries())
        .sort((a, b) => b[1].score - a[1].score)
        .slice(0, 2);

      if (topGenres.length && candidateMap.size < 10) {
        await Promise.all(
          topGenres.map(async ([genreId, genre], index) => {
            const [genreMovies, genreTVShows] = await Promise.all([
              discoverMovies({ with_genres: genreId, sort_by: "vote_average.desc", "vote_count.gte": 100 }),
              discoverTVShows({ with_genres: genreId, sort_by: "vote_average.desc", "vote_count.gte": 100 }),
            ]);

            genreMovies.results?.slice(0, 5).forEach((movie) => {
              if (!movie.poster_path) return;
              addCandidate({
                movie,
                mediaType: "movie",
                id: movie.id,
                reason: `Matches your ${genre.name} taste`,
                score: 58 - index * 2 + scoreRating(movie.vote_average),
              });
            });

            genreTVShows.results?.slice(0, 5).forEach((tvShow) => {
              if (!tvShow.poster_path) return;
              addCandidate({
                tvShow,
                mediaType: "tv",
                id: tvShow.id,
                reason: `Matches your ${genre.name} taste`,
                score: 56 - index * 2 + scoreRating(tvShow.vote_average),
              });
            });
          })
        );
      }

      if (candidateMap.size < 8) {
        const [trendingMovies, trendingTVShows] = await Promise.all([
          fetchTrendingMovies(1),
          fetchTrendingTVShows(1),
        ]);

        trendingMovies.results?.slice(0, 10).forEach((movie) => {
          if (!movie.poster_path) return;
          addCandidate({
            movie,
            mediaType: "movie",
            id: movie.id,
            reason:
              watchlistSeeds.length || historySeeds.length
                ? "Trending now, added to round out your picks"
                : "Trending now on CineHub",
            score: 35 + scoreRating(movie.vote_average),
          });
        });

        trendingTVShows.results?.slice(0, 10).forEach((tvShow) => {
          if (!tvShow.poster_path) return;
          addCandidate({
            tvShow,
            mediaType: "tv",
            id: tvShow.id,
            reason:
              watchlistSeeds.length || historySeeds.length
                ? "Trending now, added to round out your picks"
                : "Trending now on CineHub",
            score: 34 + scoreRating(tvShow.vote_average),
          });
        });
      }

      const nextRecommendations = selectRecommendations(candidateMap.values());

      if (version !== requestVersion.current) return;
      setRecommendations(nextRecommendations);

      if (watchlistSeeds.length || historySeeds.length || ratingSeeds.length || favoriteActorSeeds.length) {
        setMode(nextRecommendations.length ? "personalized" : "empty");
      } else {
        setMode(nextRecommendations.length ? "fallback" : "empty");
      }
    } catch (error) {
      if (version !== requestVersion.current) return;
      console.error("Error in fetchRecommendations:", error);
      setError(error instanceof Error ? error.message : "Failed to fetch recommendations");
    } finally {
      if (version === requestVersion.current) setIsLoading(false);
    }
  }, [history, user, watchlistItems]);

  useEffect(() => {
    currentOwner.current = owner;
    setHidden({ owner, keys: {} });
    setRecommendations([]);
    setError(null);
    setMode(owner ? "empty" : "guest");
  }, [owner]);

  useEffect(() => {
    fetchRecommendations();
  }, [fetchRecommendations]);

  async function saveFeedback(item: Omit<RecommendationFeedback, "status">, status: RecommendationFeedback["status"] | null) {
    if (!owner || currentOwner.current !== owner) throw new Error("Sign in to update recommendations.");
    const response = await authenticatedFetch("/api/recommendations/signals", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...item, status }),
    }, user?.uid);
    if (!response.ok || currentOwner.current !== owner) throw new Error("Could not update recommendation feedback.");

    const key = recommendationFeedbackKey(item);
    setHidden((previous) => ({ owner, keys: { ...(previous.owner === owner ? previous.keys : {}), [key]: status !== null } }));
    void fetchRecommendations();
  }

  const visibleRecommendations = !owner ? [] : recommendations.filter(({ movie, tvShow }) => {
    const key = movie ? mediaKey("movie", movie.id) : mediaKey("tv", tvShow?.id ?? 0);
    return hidden.owner !== owner || !hidden.keys[key];
  });

  return {
    recommendations: visibleRecommendations,
    isLoading,
    isResolvingSession,
    error,
    mode,
    refreshRecommendations: fetchRecommendations,
    saveFeedback,
  };
}
