import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth, useRequireSession } from "@/hooks/useAuth";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { useAuthStore } from "@/store/authStore";
import type { Rating, Review } from "@/types/review";

interface RatingResponse {
  id: number;
  user_id: number;
  movie_id: number | null;
  tv_id: number | null;
  media_type: Review["mediaType"];
  rating: number;
  created_at: string;
  updated_at: string;
  review: string | null;
  review_id: number | null;
  review_is_edited: boolean;
  review_hidden?: boolean;
  review_created_at: string | null;
  review_updated_at: string | null;
}

function parseRating(data: RatingResponse | null) {
  if (!data) return null;

  const contentFields = {
    userId: String(data.user_id),
    movieId: data.movie_id ?? undefined,
    tvId: data.tv_id ?? undefined,
    mediaType: data.media_type,
    rating: data.rating,
  };
  const rating: Rating = {
    ...contentFields,
    id: String(data.id),
    createdAt: new Date(data.created_at),
    updatedAt: new Date(data.updated_at),
  };
  const review: Review | null = data.review ? {
    ...contentFields,
    id: String(data.review_id),
    content: data.review,
    isEdited: data.review_is_edited,
    moderationHidden: data.review_hidden,
    createdAt: new Date(data.review_created_at ?? data.created_at),
    updatedAt: new Date(data.review_updated_at ?? data.updated_at),
  } : null;

  return { rating, review };
}

async function assertSuccess(response: Response, fallback: string) {
  if (response.ok) return;
  const body = await response.json().catch(() => null);
  throw new Error(typeof body?.error === "string" ? body.error : fallback);
}

export const mediaReviewsKey = (mediaType: Review["mediaType"], mediaId: number) =>
  ["media-reviews", mediaType, mediaId] as const;

export function useRating(mediaId: number, mediaType: Review["mediaType"], title?: string) {
  const { user, loading: authLoading, sessionError } = useAuth();
  const requireSession = useRequireSession();
  const queryClient = useQueryClient();
  const queryKey = (owner: string | undefined) => ["my-rating", owner, mediaType, mediaId] as const;
  const url = `/api/ratings?${mediaType}Id=${mediaId}&mediaType=${mediaType}`;
  const query = useQuery({
    queryKey: queryKey(user?.uid ?? user?.email),
    enabled: Boolean(user) && !authLoading,
    refetchOnMount: true,
    queryFn: async ({ signal }) => {
      const response = await authenticatedFetch(url, { signal }, user?.uid);
      await assertSuccess(response, "Could not load your rating.");
      return parseRating(await response.json());
    },
  });
  const mutation = useMutation({
    scope: { id: `rating:${mediaType}:${mediaId}` },
    retry: false,
    mutationFn: async ({ owner, rating, review }: { owner: string; rating?: number; review?: string }) => {
      const activeUser = useAuthStore.getState().user;
      if (!activeUser || (activeUser.uid ?? activeUser.email) !== owner) {
        throw new Error("Your session changed. Please try again.");
      }

      if (rating === undefined) {
        const response = await authenticatedFetch(url, { method: "DELETE" }, activeUser.uid);
        await assertSuccess(response, "Could not remove your rating.");
        return { owner, saved: null };
      }

      const response = await authenticatedFetch("/api/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaType, [`${mediaType}Id`]: mediaId, rating, review, title }),
      }, activeUser.uid);
      await assertSuccess(response, "Could not save your rating.");
      return { owner, saved: parseRating(await response.json()) };
    },
    onSuccess: async ({ owner, saved }) => {
      await queryClient.cancelQueries({ queryKey: queryKey(owner) });
      queryClient.setQueryData(queryKey(owner), saved);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: mediaReviewsKey(mediaType, mediaId) }),
        queryClient.invalidateQueries({ queryKey: ["my-ratings", owner] }),
      ]);
    },
  });

  return {
    user,
    authLoading,
    sessionError,
    requireSession,
    userRating: query.data?.rating ?? null,
    userReview: query.data?.review ?? null,
    isLoading: (Boolean(user) && query.isPending) || query.isFetching || mutation.isPending,
    error: query.error,
    retry: query.refetch,
    submitRating: (owner: string, rating: number, review?: string) => mutation.mutateAsync({ owner, rating, review }),
    deleteRating: (owner: string) => mutation.mutateAsync({ owner }),
  };
}
