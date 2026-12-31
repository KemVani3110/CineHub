"use client";

import Image from "next/image";
import { Activity, ArrowRight, Bookmark, Film, Heart, Play, Star } from "lucide-react";
import { useState } from "react";
import Link from "@/components/mobile/MobileNavigation";
import { Skeleton } from "@/components/ui/skeleton";
import { useRecentHistoryQuery } from "@/hooks/useRecentWatches";
import type { ProfileActivityEvent, ProfileActivityKind } from "@/lib/profile-activity";
import { cn } from "@/lib/utils";
import { getImageUrl } from "@/services/tmdb";

const activityKinds = {
  watch: { label: "Watching", icon: Play },
  watchlist: { label: "Watchlist", icon: Bookmark },
  ratings: { label: "Ratings", icon: Star },
  actors: { label: "Actors", icon: Heart },
};

const filters = ["all", "watch", "watchlist", "ratings", "actors"] as const;
type ActivityFilter = "all" | ProfileActivityKind;
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export function ProfileResume() {
  const history = useRecentHistoryQuery();
  const item = history.data?.find((entry) => !entry.hidden_from_continue && !entry.marked_watched &&
    (entry.media_type === "movie" ? entry.movie_id : entry.tv_id));

  if (history.isLoading) return <Skeleton role="status" aria-label="Loading continue watching" className="h-32 rounded-2xl bg-bg-card motion-reduce:animate-none" />;
  if (history.isError) return (
    <p role="alert" className="rounded-2xl border border-border bg-bg-card p-4 text-sm text-text-sub">
      Continue watching is unavailable. <button type="button" onClick={() => void history.refetch()} className="min-h-11 text-cinehub-accent underline">Try again</button>
    </p>
  );
  if (!item) return (
    <section className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-bg-card px-4 py-3 sm:px-5" aria-label="Continue watching">
      <div>
        <h2 className="font-semibold text-white">Continue watching</h2>
        <p className="text-sm text-text-sub">Titles in progress will appear here.</p>
      </div>
      <Link href="/explore" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-cinehub-accent">
        Explore titles <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );

  const movie = item.media_type === "movie";
  const season = item.current_season ?? 1;
  const episode = item.current_episode ?? 1;
  const href = movie ? `/watch-movie/${item.movie_id}` : `/watch-tv/${item.tv_id}/season/${season}/episode/${episode}`;

  return (
    <section aria-labelledby="profile-continue-heading" className="relative isolate overflow-hidden rounded-2xl border border-cinehub-accent/25 bg-bg-card">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-cinehub-accent/15 via-bg-card to-bg-main" />
      <div className="flex flex-wrap items-center justify-between gap-1 px-4 pt-2 sm:px-5">
        <h2 id="profile-continue-heading" className="font-semibold text-white">Continue watching</h2>
        <Link href="/history" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-cinehub-accent">
          History <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
      <Link href={href} className="group mx-3 mb-3 grid min-h-20 grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-bg-main/65 p-2.5 transition-colors hover:border-cinehub-accent/50 sm:mx-4 sm:mb-4 sm:p-3">
        <span className="relative grid aspect-[2/3] place-items-center overflow-hidden rounded-md bg-bg-card text-cinehub-accent">
          {item.poster_path ? <Image src={getImageUrl(item.poster_path, "w300")} alt="" fill sizes="48px" className="object-cover" /> : <Film size={18} aria-hidden="true" />}
        </span>
        <span className="min-w-0">
          <span className="block wrap-anywhere font-bold text-white sm:text-lg">{item.title}</span>
          <span className="mt-1 block text-xs text-text-sub sm:text-sm">{movie ? "Movie" : `Season ${season} · Episode ${episode}`}</span>
        </span>
        <span className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-cinehub-accent px-2.5 text-sm font-bold text-bg-main group-hover:bg-cinehub-accent-hover sm:px-4">
          <Play size={16} fill="currentColor" aria-hidden="true" /><span className="sr-only sm:not-sr-only">Resume</span>
        </span>
      </Link>
    </section>
  );
}

export function ProfileRecentActivity({ items }: { items: ProfileActivityEvent[] }) {
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const visible = (filter === "all" ? items : items.filter(({ kind }) => kind === filter)).slice(0, 6);

  return (
    <section aria-labelledby="profile-activity-heading" className="min-w-0 rounded-2xl border border-border bg-bg-card/65 p-4 sm:p-5">
      <h2 id="profile-activity-heading" className="flex items-center gap-2 font-bold text-white"><Activity size={20} className="text-cinehub-accent" aria-hidden="true" /> Recent activity</h2>
      <div className="my-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter activity">
        {filters.map((value) => (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}
            className={cn("min-h-11 rounded-full border px-3 text-xs font-semibold", filter === value ?
              "border-cinehub-accent/40 bg-cinehub-accent/15 text-cinehub-accent" : "border-border bg-bg-main/40 text-text-sub hover:text-white")}>
            {value === "all" ? "All" : activityKinds[value].label}
          </button>
        ))}
      </div>
      {visible.length ? (
        <ul className="divide-y divide-border">
          {visible.map((item) => {
            const Icon = activityKinds[item.kind].icon;
            const date = new Date(item.date);
            const content = (
              <>
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-cinehub-accent/10 text-cinehub-accent"><Icon size={16} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block wrap-anywhere text-sm font-semibold text-white">{item.title}</span>
                  <span className="block text-xs text-text-sub">{item.type}{Number.isFinite(date.getTime()) ? ` · ${dateFormat.format(date)}` : ""}</span>
                </span>
                {item.href && <ArrowRight className="size-4 shrink-0 text-text-sub" aria-hidden="true" />}
              </>
            );
            const rowClass = "flex min-h-13 items-center gap-3 rounded-lg px-2 py-2";
            return <li key={`${item.kind}:${item.id}`}>
              {item.href ? <Link href={item.href} className={`${rowClass} hover:bg-bg-main/50`}>{content}</Link> : <div className={rowClass}>{content}</div>}
            </li>;
          })}
        </ul>
      ) : <p className="rounded-lg border border-dashed border-border px-3 py-5 text-sm text-text-sub">No activity in this category yet.</p>}
    </section>
  );
}
