"use client";
import MobileLoadingPanel from "@/components/mobile/MobileLoadingPanel";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Film, Star, Tv } from "lucide-react";
import Link from "@/components/mobile/MobileNavigation";
import { useState } from "react";
import Header from "@/components/common/Header";
import { Button } from "@/components/ui/button";
import { useProtectedPage } from "@/hooks/useAuth";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { fetchMovieMetadata, fetchTVShowMetadata } from "@/services/tmdb";
import type { User } from "@/types/user";

interface PersonalRating {
  id: number;
  movie_id: number | null;
  tv_id: number | null;
  media_type: "movie" | "tv";
  rating: number;
  updated_at: string;
  review: string | null;
  title: string | null;
}

const pageSize = 12;
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const scoreFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function RatingCard({ item, mediaId }: { item: PersonalRating; mediaId: number }) {
  const isMovie = item.media_type === "movie";
  const kind = isMovie ? "Movie" : "TV Show";
  const Icon = isMovie ? Film : Tv;
  const metadata = useQuery({
    queryKey: ["rating-title", item.media_type, mediaId],
    enabled: !item.title,
    staleTime: 30 * 60 * 1000,
    retry: false,
    queryFn: async () => isMovie
      ? (await fetchMovieMetadata(mediaId, "en-US")).title
      : (await fetchTVShowMetadata(mediaId)).name,
  });
  const title = item.title || metadata.data || `${kind} #${mediaId}`;
  const updatedAt = new Date(item.updated_at);

  return (
    <li>
      <article className="h-full min-w-0 rounded-2xl border border-slate-700/80 bg-slate-900/65 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-950 text-teal-300">
            <Icon aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-slate-400">{kind}</p>
            <h2 className="mt-1 break-words font-semibold text-white">{title}</h2>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-teal-950 px-2.5 py-1 text-sm font-semibold text-teal-200">
            <Star aria-hidden="true" className="size-4 fill-current" />
            {scoreFormatter.format(item.rating)}/5
          </span>
        </div>
        {item.review && <p className="mt-3 line-clamp-4 whitespace-pre-wrap break-words text-sm leading-6 text-slate-200">{item.review}</p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4">
          {Number.isFinite(updatedAt.getTime()) && (
            <time dateTime={updatedAt.toISOString()} className="text-xs text-slate-400">{dateFormatter.format(updatedAt)}</time>
          )}
          <Link
            href={`/${item.media_type}/${mediaId}#reviews`}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-teal-200 hover:underline"
          >
            Open Review <span className="sr-only">{title}</span>
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </article>
    </li>
  );
}

export default function RatingsPage() {
  const { user, sessionError, retrySession } = useProtectedPage("/profile/ratings");

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Header />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
        {sessionError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-slate-900 p-4">
            <p role="alert">{sessionError}</p>
            <Button variant="outline" onClick={retrySession}>Try Again</Button>
          </div>
        ) : user ? (
          <RatingsList key={user.uid ?? user.email} user={user} />
        ) : (
          <MobileLoadingPanel label="Loading ratings"><p role="status" className="py-8 text-slate-300">Loading ratings…</p></MobileLoadingPanel>
        )}
      </main>
    </div>
  );
}

function RatingsList({ user }: { user: User }) {
  const [page, setPage] = useState(1);
  const ratings = useQuery<PersonalRating[]>({
    queryKey: ["my-ratings", user.uid ?? user.email],
    queryFn: async ({ signal }) => {
      const response = await authenticatedFetch("/api/ratings?mine=1", { cache: "no-store", signal }, user.uid);
      if (!response.ok) throw new Error("Couldn’t load your ratings.");
      const data: { ratings: PersonalRating[] } = await response.json();
      return data.ratings;
    },
  });
  const entries = (ratings.data ?? []).flatMap((item) => {
    const mediaId = item.media_type === "movie" ? item.movie_id : item.tv_id;
    return mediaId ? [{ item, mediaId }] : [];
  });
  const pageCount = Math.max(1, Math.ceil(entries.length / pageSize));
  const visiblePage = Math.min(page, pageCount);

  return (
    <>
      <Link href="/profile" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-teal-200 hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" /> Back to Profile
      </Link>
      <h1 className="mb-6 mt-2 text-3xl font-bold tracking-tight text-white sm:text-5xl">My Ratings</h1>
      {ratings.isPending ? (
        <MobileLoadingPanel label="Loading ratings"><p role="status" className="text-slate-300">Loading ratings…</p></MobileLoadingPanel>
      ) : ratings.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-slate-900 p-4">
          <p role="alert">Couldn’t load your ratings.</p>
          <Button variant="outline" onClick={() => void ratings.refetch()}>Try Again</Button>
        </div>
      ) : entries.length === 0 ? (
        <div className="space-y-3 rounded-2xl border border-slate-700 bg-slate-900 p-5">
          <p>You haven’t rated any titles yet.</p>
          <Button asChild variant="outline"><Link href="/explore">Explore Titles</Link></Button>
        </div>
      ) : (
        <>
          <ul className="grid gap-3 md:grid-cols-2">
            {entries.slice((visiblePage - 1) * pageSize, visiblePage * pageSize).map(({ item, mediaId }) => (
              <RatingCard key={item.media_type + ":" + mediaId} item={item} mediaId={mediaId} />
            ))}
          </ul>
          {pageCount > 1 && (
            <nav aria-label="Rating pages" className="mt-6 flex items-center justify-between gap-2">
              <Button variant="outline" disabled={visiblePage === 1} onClick={() => setPage(visiblePage - 1)}>Previous</Button>
              <p aria-live="polite" className="text-sm text-slate-300">{visiblePage} / {pageCount}</p>
              <Button variant="outline" disabled={visiblePage === pageCount} onClick={() => setPage(visiblePage + 1)}>Next</Button>
            </nav>
          )}
        </>
      )}
    </>
  );
}
