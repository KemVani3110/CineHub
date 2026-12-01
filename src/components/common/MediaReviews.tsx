"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, MessageSquare, Star } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useRating } from "@/hooks/useRating";
import { cn } from "@/lib/utils";
import { getImageUrl } from "@/services/tmdb";
import useRatingStore from "@/store/ratingStore";
import type { Rating, Review } from "@/types/review";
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
    <div role="img" aria-label={`${score} out of 5 stars`} className="flex shrink-0 items-center gap-2">
      <span aria-hidden="true" className="flex gap-0.5">
        {starValues.map((star) => {
          const fill = Math.min(1, Math.max(0, rating - (star - 1))) * 100;
          const fillId = `${scoreId}-${star}`;
          return (
            <Star
              key={star}
              className={cn("size-4", fill ? "text-teal-300" : "text-slate-500")}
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

function ReviewCard({ review }: { review: ReviewEntry }) {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  const date = new Date(review.date);
  const hasDate = Number.isFinite(date.getTime());
  const long = review.content.length > excerptLength;
  const content = long && !expanded
    ? `${review.content.slice(0, excerptLength).trimEnd()}…`
    : review.content;

  return (
    <article className={cn(cardClass, "p-4 sm:p-5", review.isOwn && "border-teal-300/30")}>
      <header className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-10 shrink-0 border border-slate-700 sm:size-11">
            <AvatarImage src={review.avatar} alt="" />
            <AvatarFallback className="bg-teal-950 text-sm font-semibold text-teal-200">
              {review.author.slice(0, 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h4 className="break-words font-semibold text-white">{review.author}</h4>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
              <span className={review.source === "CineHub" ? "text-teal-200" : undefined}>
                {review.isOwn ? "Your review" : review.source}
              </span>
              {hasDate && <time dateTime={date.toISOString()}>{dateFormatter.format(date)}</time>}
              {review.edited && <span>Edited</span>}
            </p>
          </div>
        </div>
        {review.rating !== null && <ReviewScore rating={review.rating} />}
      </header>
      <p id={contentId} className="mt-4 max-w-prose whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-200 sm:text-base">
        {content}
      </p>
      {long && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded(!expanded)}
          className="mt-2 min-h-10 rounded text-sm font-semibold text-teal-200 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
        >
          {expanded ? "Show less" : "Read full review"}
        </button>
      )}
    </article>
  );
}

function ReviewComposer({
  signedIn,
  busy,
  savedRating,
  savedReview,
  save,
}: {
  signedIn: boolean;
  busy: boolean;
  savedRating: Rating | null;
  savedReview: Review | null;
  save: (rating: number, content?: string) => Promise<Rating>;
}) {
  const fieldId = useId();
  const [draftRating, setDraftRating] = useState<number | null>(null);
  const [draftContent, setDraftContent] = useState<string | null>(null);
  const [hoverRating, setHoverRating] = useState(0);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const rating = draftRating ?? savedRating?.rating ?? 0;
  const selectedRating = hoverRating || rating;
  const content = draftContent ?? savedReview?.content ?? "";
  const cannotSave = busy || !rating || (Boolean(savedReview) && !content.trim());

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!signedIn || cannotSave) return;
    setNotice(null);
    try {
      await save(rating, content.trim() || undefined);
      setDraftRating(null);
      setDraftContent(null);
      setNotice({ text: content.trim() ? "Review saved." : "Rating saved." });
    } catch (error) {
      setNotice({
        text: error instanceof Error ? error.message : "Could not save your rating. Try again.",
        error: true,
      });
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby={`${fieldId}-title`}
      className={cn(cardClass, "self-start bg-gradient-to-br from-teal-950/30 to-slate-900/70 p-4 sm:p-5")}
    >
      <h4 id={`${fieldId}-title`} className="text-lg font-semibold text-white">Your rating</h4>
      <fieldset disabled={busy || !signedIn} className="mt-3 min-w-0">
        <legend className="sr-only">Choose a rating out of five stars</legend>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <div className="grid w-full max-w-55 grid-cols-5" onPointerLeave={() => setHoverRating(0)}>
            {starValues.map((star) => (
              <label
                key={star}
                className={cn("grid min-h-11 min-w-0 place-items-center", signedIn && !busy && "cursor-pointer")}
                onPointerEnter={() => signedIn && !busy && setHoverRating(star)}
              >
                <input
                  type="radio"
                  name={`${fieldId}-rating`}
                  value={star}
                  checked={rating === star}
                  onChange={() => { setDraftRating(star); setNotice(null); }}
                  aria-label={`${star} out of 5 stars`}
                  className="peer sr-only"
                />
                <span className="grid h-10 w-full max-w-10 place-items-center rounded-lg peer-focus-visible:outline-2 peer-focus-visible:outline-teal-300">
                  <Star aria-hidden="true" className={cn("size-6", star <= selectedRating ? "fill-teal-300 text-teal-300" : "text-slate-400")} />
                </span>
              </label>
            ))}
          </div>
          <span className="text-sm font-semibold tabular-nums text-slate-200">
            {selectedRating ? `${scoreFormatter.format(selectedRating)}/5` : "–/5"}
          </span>
        </div>
      </fieldset>
      {signedIn ? (
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor={`${fieldId}-review`} className="mb-1.5 block text-sm font-medium text-slate-200">
              {savedReview ? "Your review" : "Write a review (optional)"}
            </label>
            <Textarea
              id={`${fieldId}-review`}
              value={content}
              onChange={(event) => { setDraftContent(event.target.value); setNotice(null); }}
              placeholder="What did you think?"
              disabled={busy}
              className="min-h-24 resize-y border-slate-700 bg-slate-950/60 text-base text-white placeholder:text-slate-400"
            />
          </div>
          <Button type="submit" disabled={cannotSave} className="min-h-11 w-full bg-teal-300 font-semibold text-slate-950 hover:bg-teal-200">
            {busy ? "Saving…" : savedReview ? "Save review" : content.trim() ? "Post review" : "Save rating"}
          </Button>
          {notice && (
            <p role={notice.error ? "alert" : "status"} className={cn("text-sm", notice.error ? "text-rose-300" : "text-teal-200")}>
              {notice.text}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-300">
          {!busy && (
            <>
              <Link
                href="/login"
                className="rounded font-semibold text-teal-200 underline underline-offset-4"
              >
                Sign in
              </Link>{" "}
              to rate or write a review.
            </>
          )}
        </p>
      )}
    </form>
  );
}

function isForMedia(item: Rating | Review | null, mediaId: number, mediaType: MediaType) {
  return item?.mediaType === mediaType && (mediaType === "movie" ? item.movieId : item.tvId) === mediaId;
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
  const rating = useRating(
    mediaType === "movie" ? mediaId : undefined,
    mediaType === "tv" ? mediaId : undefined,
    mediaType,
    { synchronize: false },
  );
  const userId = rating.user?.id.toString();
  const ownsRating = (item: Rating | Review | null) =>
    item && item.userId === userId && isForMedia(item, mediaId, mediaType);
  const savedRating = ownsRating(rating.userRating) ? rating.userRating : null;
  const savedReview = ownsRating(rating.userReview) ? rating.userReview : null;
  const community = useQuery<Review[]>({
    queryKey: ["media-reviews", mediaType, mediaId],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/reviews?${mediaType}Id=${mediaId}&mediaType=${mediaType}`, { signal });
      if (!response.ok) throw new Error("Could not load CineHub reviews.");
      const data = await response.json();
      return Array.isArray(data.reviews) ? data.reviews : [];
    },
  });
  const { refetch } = community;

  useEffect(() => useRatingStore.subscribe((next, previous) => {
    if (next.userReview === previous.userReview) return;
    if (isForMedia(next.userReview, mediaId, mediaType) || isForMedia(previous.userReview, mediaId, mediaType)) {
      void refetch();
    }
  }), [mediaId, mediaType, refetch]);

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

  function changePage(nextPage: number) {
    setPage(nextPage);
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(19rem,22rem)] xl:gap-8">
      <div className="border-b border-slate-700/70 pb-4 xl:col-span-2">
        <h3 ref={headingRef} tabIndex={-1} className="scroll-mt-24 text-2xl font-semibold tracking-tight text-white outline-none sm:text-3xl">
          Reviews
        </h3>
        <p className="mt-1 text-sm text-slate-400" aria-live="polite">
          {allReviews.length} {allReviews.length === 1 ? "review" : "reviews"}
        </p>
      </div>
      <div className="min-w-0 xl:col-start-2 xl:row-start-2">
        <ReviewComposer
          key={`${mediaType}:${mediaId}:${userId ?? "guest"}`}
          signedIn={Boolean(rating.user)}
          busy={rating.authLoading || rating.isLoading}
          savedRating={savedRating}
          savedReview={savedReview}
          save={rating.submitRating}
        />
      </div>
      <div className="min-w-0 space-y-4 xl:col-start-1 xl:row-start-2">
        {community.isError && (
          <div className={cn(cardClass, "flex flex-wrap items-center justify-between gap-2 p-4 text-sm text-slate-300")}>
            <p role="status">Could not load CineHub reviews.</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>Retry</Button>
          </div>
        )}
        {visibleReviews.map((review) => <ReviewCard key={`${review.source}:${review.id}`} review={review} />)}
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
    </div>
  );
}
