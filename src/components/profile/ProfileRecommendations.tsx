"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Film, RotateCcw, SlidersHorizontal, Tv } from "lucide-react";
import Link from "@/components/mobile/MobileNavigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/use-toast";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { recommendationFeedbackKey, type RecommendationFeedback } from "@/lib/recommendation-feedback";
import { fetchMovieDetails, fetchTVShowDetails } from "@/services/tmdb";
import { cn } from "@/lib/utils";

const filters = [
  { value: "all", label: "All" },
  { value: "dismissed", label: "Not interested" },
  { value: "watched", label: "Already watched" },
] as const;

function FeedbackTitle({ item }: { item: RecommendationFeedback }) {
  const movie = item.mediaType === "movie";
  const title = useQuery({
    queryKey: ["recommendation-title", item.mediaType, item.mediaId],
    enabled: !item.title,
    staleTime: 30 * 60 * 1000,
    retry: false,
    queryFn: async () => movie ? (await fetchMovieDetails(item.mediaId)).title : (await fetchTVShowDetails(item.mediaId)).name,
  });
  return <>{item.title || title.data || `${movie ? "Movie" : "TV show"} #${item.mediaId}`}</>;
}

export default function ProfileRecommendations({ owner, uid }: { owner: string; uid?: string }) {
  const [filter, setFilter] = useState<typeof filters[number]["value"]>("all");
  const [limit, setLimit] = useState(8);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const queryKey = ["profile-recommendation-feedback", owner] as const;
  const feedback = useQuery<RecommendationFeedback[]>({
    queryKey,
    refetchOnMount: "always",
    queryFn: async ({ signal }) => {
      const response = await authenticatedFetch("/api/recommendations/signals?feedback=only", { cache: "no-store", signal }, uid);
      if (!response.ok) throw new Error("Could not load your recommendation preferences.");
      return (await response.json()).feedback;
    },
  });

  const restore = useMutation({
    mutationFn: async (item: RecommendationFeedback) => {
      const response = await authenticatedFetch("/api/recommendations/signals", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaId: item.mediaId, mediaType: item.mediaType, status: null }),
      }, uid);
      if (!response.ok) throw new Error("Could not restore this title.");
    },
    onSuccess: async (_, item) => {
      await queryClient.cancelQueries({ queryKey });
      const key = recommendationFeedbackKey(item);
      queryClient.setQueryData<RecommendationFeedback[]>(queryKey, (items) => items?.filter((entry) => recommendationFeedbackKey(entry) !== key));
      toast({ title: "Title restored to eligible recommendations" });
    },
    onError: () => {
      toast({ title: "Could not restore this title. Try again.", variant: "destructive" });
    },
  });

  const ordered = (feedback.data ?? [])
    .filter((entry) => filter === "all" || entry.status === filter)
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));

  return (
    <section aria-labelledby="profile-picks-heading" className="rounded-2xl border border-border bg-bg-card/65 p-4 sm:p-6">
      <h2 id="profile-picks-heading" className="flex items-center gap-2 text-lg font-bold text-white"><SlidersHorizontal size={20} className="text-cinehub-accent" aria-hidden="true" /> Recommendation preferences</h2>
      <p className="mt-2 max-w-prose text-sm text-text-sub">Restore titles you marked as already watched or not interested so they can appear in your recommendations again.</p>
      {feedback.isPending ? <Skeleton role="status" aria-label="Loading recommendation preferences" className="mt-4 h-24 bg-bg-main/75 motion-reduce:animate-none" /> : feedback.isError ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p role="alert" className="text-sm text-text-sub">Couldn’t load recommendation preferences.</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void feedback.refetch()}>Try again</Button>
        </div>
      ) : feedback.data?.length ? (
        <>
          <div className="my-4 flex flex-wrap gap-2" role="group" aria-label="Filter recommendation feedback">
            {filters.map(({ value, label }) => (
              <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value); setLimit(8); }}
                className={cn("min-h-11 rounded-full border px-3 text-xs font-semibold", filter === value ?
                  "border-cinehub-accent/40 bg-cinehub-accent/15 text-cinehub-accent" : "border-border bg-bg-main/40 text-text-sub hover:text-white")}>
                {label}
              </button>
            ))}
          </div>
          {ordered.length ? <ul className="divide-y divide-border">
            {ordered.slice(0, limit).map((item) => {
              const Icon = item.mediaType === "movie" ? Film : Tv;
              return (
                <li key={recommendationFeedbackKey(item)} className="flex items-center gap-2 py-2.5 sm:gap-4">
                  <Link href={`/${item.mediaType}/${item.mediaId}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg hover:text-cinehub-accent sm:gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-cinehub-accent/10 text-cinehub-accent"><Icon size={17} aria-hidden="true" /></span>
                    <span className="min-w-0">
                      <span className="block wrap-anywhere text-sm font-semibold"><FeedbackTitle item={item} /></span>
                      <span className="block text-xs text-text-sub">{item.status === "watched" ? "Already watched" : "Not interested"}</span>
                    </span>
                  </Link>
                  <Button type="button" variant="outline" size="sm" className="min-h-11 px-2.5" disabled={restore.isPending}
                    aria-label={`Restore ${item.title || `${item.mediaType} ${item.mediaId}`}`} onClick={() => restore.mutate(item)}>
                    <RotateCcw aria-hidden="true" /> Restore
                  </Button>
                </li>
              );
            })}
          </ul> : <p className="text-sm text-text-sub">No titles match this filter.</p>}
          {ordered.length > limit && <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={() => setLimit((previous) => previous + 8)}>Show more</Button>}
        </>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed border-border bg-bg-main/40 px-4 py-5 text-sm text-text-sub">You haven’t hidden any recommendations yet.</p>
      )}
    </section>
  );
}
