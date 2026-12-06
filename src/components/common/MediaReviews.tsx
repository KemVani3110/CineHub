"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ChevronLeft, ChevronRight, MessageSquare, PencilLine, Star } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { mediaReviewsKey } from "@/hooks/useRating";
import { useAuth } from "@/hooks/useAuth";
import { ratingEditorId } from "@/components/common/RatingEditor";
import ReportReview from "@/components/common/ReportReview";
import { cn } from "@/lib/utils";
import { getImageUrl } from "@/services/tmdb";
import type { Review } from "@/types/review";
import type { TMDBReviews } from "@/types/tmdb";

type MediaType = Review["mediaType"];

interface ReviewEntry {
  id: string;
  author: string;
  avatar?: string;
  content: string;
  rating: number | null;
  date: string;
  edited: boolean;
  source: "CineHub" | "TMDB";
  isOwn?: boolean;
  reportKey?: string;
}

const starValues = [1, 2, 3, 4, 5];
const reviewsPerPage = 3;
const excerptLength = 480;
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const scoreFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const cardClass = "rounded-2xl border border-slate-700/65 bg-slate-900/65";

function toFiveStarRating(value: number | undefined, scale: 5 | 10) {
  return typeof value === "number" && value > 0 && value <= scale
    ? (value / scale) * 5
    : null;
}

function tmdbAvatar(path?: string) {
  if (!path) return undefined;
  if (path.startsWith("/https://")) return path.slice(1);
  return path.startsWith("https://") ? path : getImageUrl(path);
}

function ReviewScore({ rating }: { rating: number }) {
  const scoreId = useId();
  const score = scoreFormatter.format(rating);

  return (
    <div role="img" aria-label={`${score} out of 5 stars`} className="inline-flex w-fit shrink-0 items-center gap-2 rounded-lg border border-teal-300/15 bg-teal-300/7 px-2.5 py-1.5">
      <span aria-hidden="true" className="flex gap-0.5">
        {starValues.map((star) => {
          const fill = Math.min(1, Math.max(0, rating - (star - 1))) * 100;
          const fillId = `${scoreId}-${star}`;
          return (
            <Star
              key={star}
              className={cn("size-3.5 sm:size-4", fill ? "text-teal-300" : "text-slate-500")}
              fill={`url(#${fillId})`}
            >
              <defs>
                <linearGradient id={fillId}>
                  <stop offset={`${fill}%`} stopColor="currentColor" />
                  <stop offset={`${fill}%`} stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>
            </Star>
          );
        })}
      </span>
      <span aria-hidden="true" className="text-sm font-semibold tabular-nums text-teal-200">
        {score}<span className="text-slate-400">/5</span>
      </span>
    </div>
  );
}

function ReviewCard({ review, reportContext }: { review: ReviewEntry; reportContext?: { mediaId: number; mediaType: MediaType; uid?: string } }) {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  const date = new Date(review.date);
  const hasDate = Number.isFinite(date.getTime());
  const long = review.content.length > excerptLength;
  const content = long && !expanded
    ? `${review.content.slice(0, excerptLength).trimEnd()}…`
    : review.content;

  return (
    <article className={cn(cardClass, "p-3 sm:p-5", review.isOwn && "border-teal-300/35 bg-teal-950/15")}>
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2.5">
        <div className="flex min-w-0 flex-1 basis-44 items-center gap-2.5">
          <Avatar className="size-10 shrink-0 border border-slate-700 sm:size-11">
            <AvatarImage src={review.avatar} alt="" />
            <AvatarFallback className="bg-teal-950 text-sm font-semibold text-teal-200">
              {review.author.slice(0, 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h4 className="break-words text-sm font-semibold text-white sm:text-base">{review.author}</h4>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
              <span className={cn(
                "rounded-md border px-1.5 py-0.5 font-medium",
                review.source === "CineHub"
                  ? "border-teal-300/20 bg-teal-300/10 text-teal-200"
                  : "border-slate-700 bg-slate-800 text-slate-200"
              )}>
                {review.source}
              </span>
              {review.isOwn && <span className="font-medium text-teal-200">Your review</span>}
              {hasDate && <time dateTime={date.toISOString()}>{dateFormatter.format(date)}</time>}
              {review.edited && <span>Edited</span>}
            </p>
          </div>
        </div>
        {review.rating !== null && <ReviewScore rating={review.rating} />}
      </header>
      <p id={contentId} className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-200 sm:mt-4 sm:text-base">
        {content}
      </p>
      <div className="flex flex-wrap items-center gap-x-2">
      {long && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded(!expanded)}
          className="mt-1 min-h-11 rounded-lg px-1 text-sm font-semibold text-teal-200 underline-offset-4 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
        >
          {expanded ? "Show less" : "Read full review"}
        </button>
      )}
      {reportContext && review.reportKey && !review.isOwn && <ReportReview reviewKey={review.reportKey} {...reportContext} />}
      </div>
    </article>
  );
}

export default function MediaReviews({
  reviews,
  mediaId,
  mediaType,
}: {
  reviews: TMDBReviews;
  mediaId: number;
  mediaType: MediaType;
}) {
  const [page, setPage] = useState(1);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { user } = useAuth();
  const userId = user?.id.toString();
  const community = useQuery<Review[]>({
    queryKey: mediaReviewsKey(mediaType, mediaId),
    refetchOnMount: true,
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/reviews?${mediaType}Id=${mediaId}&mediaType=${mediaType}`, { signal });
      if (!response.ok) throw new Error("Could not load CineHub reviews.");
      const data = await response.json();
      return Array.isArray(data.reviews) ? data.reviews : [];
    },
  });
  const { refetch } = community;

  const allReviews: ReviewEntry[] = [
    ...(community.data ?? []).map((review): ReviewEntry => ({
      id: review.id,
      author: review.user?.name || "Anonymous",
      avatar: review.user?.image || undefined,
      content: review.content,
      date: String(review.createdAt ?? ""),
      edited: review.isEdited,
      rating: toFiveStarRating(review.rating, 5),
      source: "CineHub",
      isOwn: review.userId === userId,
      reportKey: review.reportKey,
    })),
    ...reviews.results.map((review): ReviewEntry => ({
      id: review.id,
      author: review.author_details?.name || review.author || review.author_details?.username || "Anonymous",
      avatar: tmdbAvatar(review.author_details?.avatar_path),
      content: review.content,
      date: review.created_at,
      edited: Boolean(review.updated_at && review.updated_at !== review.created_at),
      rating: toFiveStarRating(review.author_details?.rating, 10),
      source: "TMDB",
    })),
  ].sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
  const totalPages = Math.max(1, Math.ceil(allReviews.length / reviewsPerPage));
  const visiblePage = Math.min(page, totalPages);
  const visibleReviews = allReviews.slice((visiblePage - 1) * reviewsPerPage, visiblePage * reviewsPerPage);
  const hasOwnReview = allReviews.some((review) => review.isOwn);
  const editorId = ratingEditorId(mediaType, mediaId);

  function openReviewEditor() {
    const editor = document.getElementById(editorId);
    editor?.scrollIntoView({ block: "start" });
    editor?.focus({ preventScroll: true });
  }
  function changePage(nextPage: number) {
    setPage(nextPage);
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "start" });
  }

  return (
    <section aria-label="Reviews" className="mx-auto min-w-0 max-w-4xl space-y-4 sm:space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-700/70 pb-3 sm:pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 ref={headingRef} tabIndex={-1} className="scroll-mt-24 text-xl font-bold tracking-tight text-white outline-none sm:text-2xl">
            Reviews
          </h3>
          <span className="rounded-full border border-slate-700/70 bg-slate-900 px-2.5 py-0.5 text-xs font-medium tabular-nums text-slate-300" aria-live="polite">
            {allReviews.length} {allReviews.length === 1 ? "review" : "reviews"}
          </span>
        </div>
        <Button type="button" onClick={openReviewEditor} aria-controls={editorId} className="min-h-11 gap-2 bg-teal-300 px-3 font-semibold text-slate-950 hover:bg-teal-200 sm:px-4">
          <PencilLine aria-hidden="true" className="size-4" />
          {hasOwnReview ? "Edit your review" : "Write a review"}
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Button>
      </header>
      <div className="min-w-0 space-y-3 sm:space-y-4">
        {community.isError && (
          <div className={cn(cardClass, "flex flex-wrap items-center justify-between gap-2 p-4 text-sm text-slate-300")}>
            <p role="status">Could not load CineHub reviews.</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>Retry</Button>
          </div>
        )}
        {visibleReviews.map((review) => <ReviewCard key={`${review.source}:${review.id}:${userId ?? ""}`} review={review} reportContext={user ? { mediaId, mediaType, uid: user.uid } : undefined} />)}
        {community.isPending && !visibleReviews.length && (
          <div role="status" className={cn(cardClass, "space-y-4 p-5")}>
            <span className="sr-only">Loading reviews</span>
            <Skeleton className="h-5 w-36 bg-slate-700" />
            <Skeleton className="h-4 w-full bg-slate-800" />
            <Skeleton className="h-4 w-2/3 bg-slate-800" />
          </div>
        )}
        {!community.isPending && !community.isError && !allReviews.length && (
          <div className={cn(cardClass, "flex items-center gap-3 p-5 text-slate-300")}>
            <MessageSquare aria-hidden="true" className="size-5 shrink-0 text-teal-300" />
            <p>No reviews yet.</p>
          </div>
        )}
        {totalPages > 1 && (
          <nav aria-label="Review pages" className="flex items-center justify-between gap-2 border-t border-slate-700/65 pt-4">
            <Button type="button" variant="outline" onClick={() => changePage(visiblePage - 1)} disabled={visiblePage === 1} className="min-h-11 px-2 sm:px-3">
              <ChevronLeft aria-hidden="true" /> Previous
            </Button>
            <p className="text-center text-sm tabular-nums text-slate-300" aria-live="polite">{visiblePage} / {totalPages}</p>
            <Button type="button" variant="outline" onClick={() => changePage(visiblePage + 1)} disabled={visiblePage === totalPages} className="min-h-11 px-2 sm:px-3">
              Next <ChevronRight aria-hidden="true" />
            </Button>
          </nav>
        )}
      </div>
    </section>
  );
}
