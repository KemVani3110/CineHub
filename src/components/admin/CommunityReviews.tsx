"use client";

import { useState } from "react";
import Link from "@/components/mobile/MobileNavigation";
import { ArrowUpRight, Search, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatAdminTime } from "@/lib/admin-time";

export type ReviewEntry = {
  id: string;
  title: string;
  mediaType: "movie" | "tv" | null;
  mediaId: number | null;
  author: string;
  content: string;
  rating: number | null;
  date: string | null;
};

const selectClass = "h-11 rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 outline-offset-2 focus-visible:outline-primary [color-scheme:dark]";

function titleOf(review: ReviewEntry) {
  if (review.title) return review.title;
  if (!review.mediaId) return "Unknown title";
  return `${review.mediaType === "tv" ? "TV show" : "Movie"} #${review.mediaId}`;
}

export default function CommunityReviews({ reviews }: { reviews: ReviewEntry[] }) {
  const [term, setTerm] = useState("");
  const [media, setMedia] = useState("all");
  const [score, setScore] = useState("all");
  const query = term.trim().toLowerCase();
  const entries = reviews.filter((review) => {
    const matchesMedia = media === "all" || review.mediaType === media;
    const matchesScore = score === "all" || (review.rating !== null && review.rating <= 2);
    return matchesMedia && matchesScore && [titleOf(review), review.author, review.content].some((value) => value.toLowerCase().includes(query));
  });

  return (
    <div className="space-y-4">
      <Card className="border-slate-800 bg-slate-950/75 py-4 shadow-none">
        <CardContent className="grid gap-3 px-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:px-5">
          <label className="grid gap-1.5 text-sm font-semibold text-slate-200">
            <span className="flex items-center gap-1.5"><Search aria-hidden="true" className="size-4 text-primary" /> Search reviews</span>
            <Input type="search" className="h-11" placeholder="Title, author, or review text" value={term} onChange={(event) => setTerm(event.target.value)} />
          </label>
          <label className="grid gap-1.5 text-sm font-semibold text-slate-200">
            Type
            <select value={media} onChange={(event) => setMedia(event.target.value)} className={selectClass}>
              <option value="all">Movies and TV</option><option value="movie">Movies</option><option value="tv">TV shows</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold text-slate-200">
            Rating
            <select value={score} onChange={(event) => setScore(event.target.value)} className={selectClass}>
              <option value="all">All ratings</option><option value="low">1–2 stars</option>
            </select>
          </label>
        </CardContent>
      </Card>
      <p role="status" className="text-sm text-slate-400">Showing {entries.length} of {reviews.length} recent reviews</p>
      {entries.length ? (
        <ul className="grid gap-3 xl:grid-cols-2">
          {entries.map((review) => (
            <li key={review.id} className="min-w-0 rounded-xl border border-slate-800 bg-slate-950/75 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="min-w-0 break-words font-semibold text-slate-50">{titleOf(review)}</h2>
                {review.rating !== null && <Badge variant="outline" className="border-amber-400/25 bg-amber-400/10 text-amber-200"><Star aria-hidden="true" /> {review.rating}/5</Badge>}
              </div>
              <p className="mt-1 break-words text-xs text-slate-400">{review.author} · {formatAdminTime(review.date)} (UTC+7)</p>
              {review.content.length > 360 ? (
                <details className="mt-3 text-sm text-slate-200">
                  <summary className="cursor-pointer rounded text-primary focus-visible:outline-2 focus-visible:outline-primary">Read full review</summary>
                  <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed">{review.content}</p>
                </details>
              ) : <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-200">{review.content || "No written review."}</p>}
              {review.mediaType && review.mediaId && (
                <Link href={`/${review.mediaType}/${review.mediaId}#reviews`} className="mt-4 inline-flex items-center gap-1.5 rounded text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">
                  Open CineHub reviews <ArrowUpRight aria-hidden="true" className="size-4" />
                </Link>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="rounded-xl border border-slate-800 bg-slate-950/75 p-4 text-sm text-slate-300">{reviews.length ? "No reviews match these filters." : "No community reviews yet."}</p>}
    </div>
  );
}
