"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "@/components/mobile/MobileNavigation";
import { ArrowUpRight, CalendarDays, CalendarX2, Film, LoaderCircle, RefreshCw, Tv } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { dayToDate } from "@/lib/vietnamese-film-schedule";
import { discoverMovies, discoverTVShows, getImageUrl } from "@/services/tmdb";
import { cn } from "@/lib/utils";

type Release = { id: number; type: "movie" | "tv"; title: string; date: string; poster?: string | null };
const ranges = [7, 14, 30] as const;
const titleLimit = 12;
const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const filters = [{ id: "all", label: "All titles" }, { id: "movie", label: "Movies" }, { id: "tv", label: "TV premieres" }] as const;
const dayFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const asDate = (date: string) => new Date(`${date}T00:00:00Z`);

export default function ReleaseCalendar({ today }: { today: number }) {
  const [days, setDays] = useState<(typeof ranges)[number]>(14);
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const start = dayToDate(today);
  const end = dayToDate(today + days - 1);
  const common = { sort_by: "popularity.desc", include_adult: false, language: "en-US" };
  const movies = useQuery({
    queryKey: ["admin-release-calendar", "movie", start, end],
    queryFn: async () => {
      const { results } = await discoverMovies({ ...common, "primary_release_date.gte": start, "primary_release_date.lte": end }, true);
      return (results ?? []).map((movie): Release => ({ id: movie.id, type: "movie", title: movie.title, date: movie.release_date, poster: movie.poster_path }));
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const shows = useQuery({
    queryKey: ["admin-release-calendar", "tv", start, end],
    queryFn: async () => {
      const { results } = await discoverTVShows({ ...common, "first_air_date.gte": start, "first_air_date.lte": end }, true);
      return (results ?? []).map((show): Release => ({ id: show.id, type: "tv", title: show.name, date: show.first_air_date, poster: show.poster_path }));
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const inRange = ({ date }: Release) => Boolean(date && date >= start && date <= end);
  const latest = [...(movies.data ?? []).filter(inRange).slice(0, titleLimit), ...(shows.data ?? []).filter(inRange).slice(0, titleLimit)]
    .sort((left, right) => left.date.localeCompare(right.date) || left.title.localeCompare(right.title));
  const groups = new Map<string, Release[]>();
  for (const release of latest) {
    if (filter !== "all" && filter !== release.type) continue;
    const group = groups.get(release.date);
    if (group) group.push(release);
    else groups.set(release.date, [release]);
  }
  const visibleGroups = selected ? [...groups].filter(([date]) => date === selected) : [...groups];
  const visibleCount = visibleGroups.reduce((sum, [, releases]) => sum + releases.length, 0);
  const startDate = asDate(start);
  const calendarOffset = (startDate.getUTCDay() + 6) % 7;

  const loading = movies.isPending || shows.isPending;
  const failures = [
    { label: "movies", query: movies },
    { label: "TV premieres", query: shows },
  ].filter(({ query }) => query.isError);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-3 sm:px-5">
        <div role="group" aria-label="Release type" className="flex flex-wrap gap-1">
          {filters.map(({ id, label }) => (
            <Button key={id} variant={filter === id ? "secondary" : "ghost"} size="sm" className="h-9 px-2.5" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</Button>
          ))}
        </div>
        <div role="group" aria-label="Days ahead" className="flex gap-1 rounded-lg border border-slate-800 bg-slate-900/80 p-1">
          {ranges.map((range) => (
            <Button key={range} variant="ghost" size="sm" className="h-8 px-2 text-xs aria-pressed:bg-primary/15 aria-pressed:text-teal-200" aria-pressed={days === range} onClick={() => {
              setDays(range);
              if (selected && selected > dayToDate(today + range - 1)) setSelected(null);
            }}>{range} days</Button>
          ))}
        </div>
      </div>
      {failures.map(({ label, query }) => (
        <div key={label} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-400/5 px-4 py-3">
          <p role="alert" className="text-sm text-rose-200">Could not load {label} from TMDB.</p>
          <Button variant="outline" size="sm" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw aria-hidden="true" className={cn(query.isFetching && "motion-safe:animate-spin")} />Retry {label}</Button>
        </div>
      ))}
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-labelledby="release-dates" className="min-w-0 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/70 xl:sticky xl:top-4">
          <header className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/70 px-3 py-3 sm:px-4">
            <h2 id="release-dates" className="flex min-w-0 items-center gap-2 text-sm font-semibold text-white sm:text-base"><CalendarDays aria-hidden="true" className="size-4 shrink-0 text-teal-300" />{monthFormat.format(startDate)} – {monthFormat.format(asDate(end))}</h2>
            <span className="shrink-0 text-xs text-slate-400">UTC+7</span>
          </header>
          <div className="space-y-2 p-2.5 sm:p-4">
            <div aria-hidden="true" className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400 sm:text-xs">
              {weekdayLabels.map((weekday) => <span key={weekday}>{weekday}</span>)}
            </div>
            <div role="group" aria-label="Choose a release date" className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {Array.from({ length: calendarOffset }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
              {Array.from({ length: days }, (_, index) => {
                const date = dayToDate(today + index);
                const instance = asDate(date);
                const releases = groups.get(date) ?? [];
                const movie = releases.some(({ type }) => type === "movie");
                const tv = releases.some(({ type }) => type === "tv");
                return (
                  <button key={date} type="button" aria-current={index === 0 ? "date" : undefined} aria-pressed={date === selected}
                    aria-label={`${dayFormat.format(instance)}${loading ? "" : `, ${releases.length} ${releases.length === 1 ? "title" : "titles"}`}`}
                    onClick={() => setSelected(date === selected ? null : date)}
                    className={cn("grid min-h-11 min-w-0 cursor-pointer content-center justify-items-center gap-1 rounded-lg border border-slate-800/75 bg-slate-900/55 p-0.5 text-slate-400 transition-colors hover:border-teal-300/50 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-300 motion-reduce:transition-none sm:min-h-12",
                      releases.length > 0 && "border-slate-700 bg-slate-800/60 text-slate-100", index === 0 && "border-teal-400/45 text-teal-200",
                      selected === date && "border-teal-300/65 bg-teal-300/15 text-white ring-1 ring-inset ring-teal-200/10")}>
                    <span className="text-xs leading-none font-semibold tabular-nums sm:text-sm">{instance.getUTCDate()}</span>
                    <span aria-hidden="true" className="flex h-1.5 items-center gap-0.5 sm:gap-1">
                      {movie && <span className="size-1.5 rounded-full bg-teal-300" />}
                      {tv && <span className="size-1.5 rounded-full bg-violet-300" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs text-slate-300">
              <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-1.5 rounded-full bg-teal-300" />Movie</span>
              <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-1.5 rounded-full bg-violet-300" />TV premiere</span>
              <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-sm border border-teal-300/75" />Today</span>
            </div>
          </div>
        </section>
        <section aria-labelledby="release-agenda" className="min-w-0 space-y-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-3 sm:p-5">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 id="release-agenda" className="break-words text-lg font-semibold text-white">{selected ? dayFormat.format(asDate(selected)) : "Upcoming titles"}</h2>
              {!loading && <p className="text-xs text-slate-400">{visibleCount} {visibleCount === 1 ? "title" : "titles"}</p>}
            </div>
            {selected && <Button variant="outline" size="sm" className="h-8" onClick={() => setSelected(null)}>All dates</Button>}
          </header>
          {loading && <p role="status" className="flex items-center gap-2 rounded-xl border border-slate-800 p-3 text-sm text-slate-300"><LoaderCircle aria-hidden="true" className="size-4 text-teal-300 motion-safe:animate-spin" />Loading release dates…</p>}
          {!loading && !visibleGroups.length && <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed border-slate-700/80 px-3 py-7 text-center">
            <CalendarX2 aria-hidden="true" className="size-6 text-slate-400" />
            <p className="text-sm text-slate-300">{failures.length ? "No titles available from the sources that loaded." : selected ? "No releases scheduled for this date." : "No releases in this date range."}</p>
          </div>}
          <div className="space-y-4">
            {visibleGroups.map(([date, releases]) => (
              <section key={date} aria-labelledby={selected ? undefined : `release-${date}`} className="space-y-2">
                {!selected && <h3 id={`release-${date}`} className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                  <span aria-hidden="true" className="h-3 w-0.5 rounded-full bg-teal-300/75" /><time dateTime={date}>{dayFormat.format(asDate(date))}</time>
                </h3>}
                <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                  {releases.map(({ id, type, title, poster }) => {
                    const Icon = type === "movie" ? Film : Tv;
                    return (
                      <li key={`${type}-${id}`} className="min-w-0">
                        <Link href={`/${type}/${id}`} className="group flex h-full items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/65 p-2.5 transition-colors hover:border-teal-400/40 hover:bg-slate-800/75 focus-visible:outline-2 focus-visible:outline-teal-300 motion-reduce:transition-none">
                          <span className="relative grid aspect-[2/3] w-10 shrink-0 place-items-center overflow-hidden rounded-md bg-slate-800 text-slate-400">
                            {poster ? <Image src={getImageUrl(poster)} alt="" fill sizes="40px" className="object-cover" /> : <Icon aria-hidden="true" className="size-4" />}
                          </span>
                          <span className="min-w-0 flex-1 space-y-1">
                            <span className="block break-words text-sm leading-snug font-semibold text-white">{title}</span>
                            <Badge variant="outline" className={type === "movie" ? "border-teal-300/20 bg-teal-300/10 text-teal-200" : "border-violet-300/20 bg-violet-300/10 text-violet-200"}><Icon aria-hidden="true" className="size-3" />{type === "movie" ? "Movie" : "TV premiere"}</Badge>
                          </span>
                          <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-slate-400 group-hover:text-teal-200" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          {visibleCount > 0 && <p className="border-t border-slate-800 pt-3 text-xs text-slate-400">Up to {titleLimit} popular titles per type. Dates may change.</p>}
        </section>
      </div>
    </div>
  );
}
