"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Clapperboard, Film, Plus, Search, X } from "lucide-react";
import Image from "next/image";
import Link from "@/components/mobile/MobileNavigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PreviewSizeControl, type PreviewSize } from "@/components/admin/PreviewSizeControl";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import {
  dayToDate,
  defaultVietnameseFilms,
  parseScheduleDate,
  resolveVietnameseFilm,
  vietnamDay,
  vietnamWeekStart,
  type ScheduledVietnameseFilm,
  type VietnameseFilm,
  type VietnameseFilmMode,
  type VietnameseFilmWeek,
} from "@/lib/vietnamese-film-schedule";
import { searchCatalog } from "@/services/tmdb";
import { cn } from "@/lib/utils";

const endpoint = "/api/admin/vietnamese-films";
const scheduleQueryKey = ["vietnamese-film-schedule"];
const dateLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("en-US", { dateStyle: "short", timeZone: "UTC" });
const selectClass = "min-h-11 min-w-0 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-base text-white sm:text-sm";
const scheduleCardClass = "min-w-0 gap-4 border-slate-800 bg-slate-950/75 py-5 shadow-none";
const scheduleCardPadding = "px-4 sm:px-6";

type ScheduleMutation =
  | { date: string; movieId: number | null }[]
  | { action: "week"; date: string; movieId: number | null }
  | { action: "pool"; operation: "add" | "remove"; movieId: number };

function dateAtMidnight(date: string) {
  return new Date(`${date}T00:00:00Z`);
}

function FilmPoster({ film }: { film: VietnameseFilm | null }) {
  return (
    <div className="relative grid aspect-[2/3] w-12 shrink-0 place-items-center overflow-hidden rounded-md border border-slate-700/75 bg-slate-800 text-slate-500">
      <Film aria-hidden="true" className="size-5" />
      {film && (
        <Image
          key={film.poster || film.backdrop}
          src={`https://image.tmdb.org/t/p/${film.poster ? "w185" : "w342"}${film.poster || film.backdrop}`}
          alt=""
          fill
          sizes="48px"
          className="object-cover"
          onError={(event) => { event.currentTarget.hidden = true; }}
        />
      )}
    </div>
  );
}

function BannerPreview({ film, size }: { film: VietnameseFilm; size: PreviewSize }) {
  const description = film.englishDescription ||
    defaultVietnameseFilms.find((preset) => preset.id === film.id)?.englishDescription;
  const desktop = size === "desktop";

  return (
    <article className={cn("relative isolate mx-auto flex min-h-72 w-full items-end overflow-hidden rounded-2xl border border-amber-200/15 bg-[#171d18] text-white",
      desktop ? "sm:min-h-80" : "max-w-[390px]")}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-20">
        <Image
          key={film.backdrop}
          src={`https://image.tmdb.org/t/p/w1280${film.backdrop}`}
          alt=""
          fill
          sizes={desktop ? "(max-width: 640px) 100vw, 896px" : "(max-width: 390px) 100vw, 390px"}
          className={cn("object-cover object-[62%_45%]", desktop && "sm:object-[center_32%]")}
          onError={(event) => { event.currentTarget.hidden = true; }}
        />
      </div>
      <div aria-hidden="true" className={cn("absolute inset-0 -z-10 bg-gradient-to-t from-[#111712]/95 via-[#111712]/65 to-[#111712]/5", desktop && "sm:bg-gradient-to-r")} />
      <div className={cn("max-w-xl space-y-3 p-6", desktop && "sm:p-9")}>
        <p className="text-sm font-semibold text-amber-200">Featured Vietnamese Film</p>
        <h3 lang="vi" className={cn("break-words text-2xl font-semibold", desktop && "sm:text-3xl")}>{film.title}</h3>
        {description && <p className="text-sm leading-relaxed text-stone-200">{description}</p>}
        <Link
          href={`/movie/${film.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-amber-100 px-4 text-sm font-semibold text-stone-950 hover:bg-amber-200"
        >
          View details <ArrowUpRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </article>
  );
}

function ModeLabel({ mode }: { mode: VietnameseFilmMode }) {
  return (
    <span className={cn("w-fit rounded-full px-2 py-0.5 text-xs font-medium",
      mode === "auto" ? "bg-teal-400/10 text-teal-200" : "bg-amber-300/10 text-amber-200")}>
      {mode === "auto" ? "Automatic" : mode === "day" ? "Daily override" : "Weekly override"}
    </span>
  );
}

function Highlight({ title, entry, onOpen }: { title: string; entry: ScheduledVietnameseFilm; onOpen: (date: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(entry.date)}
      className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/75 p-4 text-left transition-colors hover:border-primary/45 hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <FilmPoster film={entry.film} />
      <div className="grid min-w-0 flex-1 gap-1">
        <span className="text-xs text-slate-400">{title} · {shortDate.format(dateAtMidnight(entry.date))}</span>
        <span className="break-words text-sm font-semibold">{entry.film?.title ?? "No film selected"}</span>
        <ModeLabel mode={entry.mode} />
      </div>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-slate-400" />
    </button>
  );
}

function ScheduleLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <p role="status" className="sr-only">Loading schedule…</p>
      <div aria-hidden="true" className="space-y-6">
        <div className="grid gap-3 md:grid-cols-2">
          <Skeleton className="h-24 rounded-xl bg-slate-800/70 motion-reduce:animate-none" />
          <Skeleton className="h-24 rounded-xl bg-slate-800/70 motion-reduce:animate-none" />
        </div>
        <Skeleton className="h-11 w-full rounded-lg bg-slate-800/70 motion-reduce:animate-none" />
        <Skeleton className="h-32 rounded-2xl bg-slate-800/70 motion-reduce:animate-none" />
        <div className="space-y-2">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className="h-28 rounded-xl bg-slate-800/70 motion-reduce:animate-none lg:h-24" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function VietnameseFilmSchedule({ initialDate }: { initialDate: string }) {
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const start = vietnamWeekStart(parseScheduleDate(selectedDate) ?? vietnamDay());
  const monday = dayToDate(start);

  return (
    <div className="container mx-auto space-y-6 px-4 py-6 text-white">
      <header className="flex items-start gap-3">
        <div className="shrink-0 rounded-xl bg-primary/10 p-3 text-primary">
          <Clapperboard aria-hidden="true" className="size-6 sm:size-7" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Vietnamese Film Schedule</h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-400">
            The schedule uses Vietnam time. Daily overrides take priority, followed by the weekly override and the automatic pick.
          </p>
        </div>
      </header>
      <Card className={scheduleCardClass}>
        <CardHeader className={scheduleCardPadding}>
          <h2 className="flex items-center gap-2 text-base font-semibold"><CalendarDays aria-hidden="true" className="size-4 text-primary" /> Browse schedule</h2>
        </CardHeader>
        <CardContent className={cn(scheduleCardPadding, "flex flex-wrap items-end gap-2 max-sm:[&_button]:min-h-11")}>
          <label className="space-y-1 text-sm font-medium" htmlFor="film-week">
            <span className="block">Choose a date</span>
            <Input id="film-week" type="date" className="h-11 [color-scheme:dark]" value={selectedDate} onChange={(event) => {
              if (parseScheduleDate(event.target.value) !== null) setSelectedDate(event.target.value);
            }} />
          </label>
          <Button className="h-11" type="button" variant="outline" onClick={() => setSelectedDate(dayToDate(start - 7))}>
            <ChevronLeft aria-hidden="true" /> Previous week
          </Button>
          <Button className="h-11" type="button" variant="outline" onClick={() => setSelectedDate(dayToDate(start + 7))}>
            Next week <ChevronRight aria-hidden="true" />
          </Button>
          <Button className="h-11" type="button" variant="ghost" onClick={() => setSelectedDate(dayToDate(vietnamDay()))}>This week</Button>
        </CardContent>
      </Card>
      <WeekSchedule key={monday} monday={monday} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
    </div>
  );
}

function WeekSchedule({ monday, selectedDate, onSelectDate }: {
  monday: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
}) {
  const [previewSize, setPreviewSize] = useState<PreviewSize>("desktop");
  const queryClient = useQueryClient();
  const scheduleQuery = useQuery<VietnameseFilmWeek>({
    queryKey: [...scheduleQueryKey, monday],
    retry: false,
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      const response = await authenticatedFetch(`${endpoint}?date=${monday}`, { signal, cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Could not load the schedule.");
      return body;
    },
  });
  const [term, setTerm] = useState("");
  const [foundFilms, setFoundFilms] = useState<VietnameseFilm[]>([]);
  const [searchMessage, setSearchMessage] = useState("");
  const [searching, setSearching] = useState(false);
  const [dayDrafts, setDayDrafts] = useState<Record<string, string>>({});
  const [weekDraft, setWeekDraft] = useState<string>();
  const [poolAddId, setPoolAddId] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const week = scheduleQuery.data;

  const search = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (searching || term.trim().length < 2) return;
    setSearching(true);
    setSearchMessage("");
    try {
      const { results } = await searchCatalog("movie", term.trim(), 1, "en-US");
      const matches: VietnameseFilm[] = results.flatMap((movie) => {
        const title = movie.original_title || movie.title;
        return title && movie.original_language === "vi" && movie.backdrop_path && !movie.adult
          ? [{
            id: movie.id,
            title,
            backdrop: movie.backdrop_path,
            ...(movie.poster_path ? { poster: movie.poster_path } : {}),
            description: "",
            englishDescription: movie.overview || "",
          }]
          : [];
      });
      setFoundFilms((previous) => [...new Map([...previous, ...matches].map((film) => [film.id, film])).values()]);
      setSearchMessage(matches.length
        ? `Found ${matches.length} ${matches.length === 1 ? "film" : "films"}. Choose a film for the schedule or add it to the pool.`
        : "No Vietnamese-language films with a backdrop found.");
    } catch {
      setSearchMessage("Could not search TMDB. Please try again.");
    } finally {
      setSearching(false);
    }
  };

  const save = async (mutation: ScheduleMutation, success: string) => {
    if (saving) return false;
    setSaving(true);
    setMessage(undefined);
    try {
      const response = await authenticatedFetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mutation),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save the schedule.");
      await queryClient.invalidateQueries({ queryKey: scheduleQueryKey });
      await queryClient.invalidateQueries({ queryKey: ["vietnamese-featured-film"] });
      setMessage({ text: success });
      return true;
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Could not save the schedule.", error: true });
      return false;
    } finally {
      setSaving(false);
    }
  };

  if (!week && scheduleQuery.isPending) return <ScheduleLoading />;
  if (!week) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="text-red-300">Could not load the Vietnamese film schedule.</p>
        <Button variant="outline" onClick={() => void scheduleQuery.refetch()}>Try again</Button>
      </div>
    );
  }

  const optionItems = [
    ...defaultVietnameseFilms, ...Object.values(week.schedule), ...week.pool, ...foundFilms,
    ...Object.values(week.automatic),
    ...(week.weekly ? [week.weekly] : []),
  ];
  const options = new Map(optionItems.map((film) => [film.id, film]));
  const poolIds = new Set(week.pool.map((film) => film.id));
  const poolOptions = [...options.values()].filter((film) => !poolIds.has(film.id));
  const weeklySaved = week.weekly ? String(week.weekly.id) : "";
  const weeklyValue = weekDraft ?? weeklySaved;
  const weeklySelection = options.get(Number(weeklyValue)) ?? null;
  const changedDates = week.dates.filter((date) => dayDrafts[date] !== undefined);
  const selectOptions = [...options.values()].sort((left, right) => left.title.localeCompare(right.title, "vi"));
  const { schedule, automatic } = week;

  function entryForDate(date: string) {
    const daily = dayDrafts[date] === undefined ? schedule[date] : options.get(Number(dayDrafts[date]));
    return resolveVietnameseFilm(date, daily, weeklySelection, automatic[date] ?? null);
  }

  const preview = entryForDate(selectedDate);
  const saveWeek = async (movieId: number | null) => {
    if (await save({ action: "week", date: monday, movieId }, movieId ? "Weekly film saved." : "Weekly override cleared.")) {
      setWeekDraft(undefined);
    }
  };
  const saveDays = async (dates: string[], reset = false) => {
    if (!dates.length) return;
    if (await save(dates.map((date) => ({ date, movieId: !reset && dayDrafts[date] ? Number(dayDrafts[date]) : null })),
      reset ? "Daily override cleared." : `Schedule saved for ${dates.length} ${dates.length === 1 ? "day" : "days"}.`)) {
      setDayDrafts((previous) => Object.fromEntries(Object.entries(previous).filter(([date]) => !dates.includes(date))));
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 md:grid-cols-2">
        <Highlight title="Showing today" entry={week.current} onOpen={onSelectDate} />
        <Highlight title="Next Monday" entry={week.next} onOpen={onSelectDate} />
      </div>
      {scheduleQuery.isError && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-rose-200">Could not refresh the schedule.</p>
          <Button variant="outline" onClick={() => void scheduleQuery.refetch()}>Try again</Button>
        </div>
      )}
      <Card className={scheduleCardClass}>
        <CardContent className={scheduleCardPadding}>
          <form onSubmit={search} className="flex flex-wrap items-end gap-2" role="search" aria-labelledby="film-search-label">
            <label className="min-w-0 flex-1 basis-48 space-y-2 text-sm font-semibold" htmlFor="film-search">
              <span id="film-search-label" className="flex items-center gap-2"><Search aria-hidden="true" className="size-4 text-primary" /> Search TMDB for Vietnamese films</span>
              <Input id="film-search" type="search" className="h-11" value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Enter a film title" />
            </label>
            <Button className="h-11" type="submit" variant="outline" disabled={searching || term.trim().length < 2}>{searching ? "Searching…" : "Find films"}</Button>
            {searchMessage && <p role="status" className="w-full text-sm text-slate-300">{searchMessage}</p>}
          </form>
        </CardContent>
      </Card>
      <section aria-labelledby="weekly-film-title" className={cn("flex flex-col rounded-xl border", scheduleCardClass, scheduleCardPadding)}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="weekly-film-title" className="text-lg font-semibold">Weekly film</h2>
          <ModeLabel mode={weeklySelection ? "week" : "auto"} />
        </div>
        <div className="flex flex-wrap items-center gap-3 [&_button]:min-h-11">
          <FilmPoster film={weeklySelection ?? null} />
          <select aria-label="Weekly film" value={weeklyValue} disabled={saving} className={cn(selectClass, "w-auto flex-1")}
            onChange={(event) => setWeekDraft(event.target.value === weeklySaved ? undefined : event.target.value)}>
            <option value="">Automatic daily picks</option>
            {selectOptions.map((film) => <option key={film.id} value={film.id}>{film.title}</option>)}
          </select>
          <Button disabled={saving || weeklyValue === weeklySaved} onClick={() => void saveWeek(weeklyValue ? Number(weeklyValue) : null)}>Save weekly schedule</Button>
          {week.weekly && <Button variant="outline" disabled={saving} onClick={() => void saveWeek(null)}>Use automatic pick</Button>}
        </div>
      </section>
      <section aria-labelledby="daily-film-title" className={cn("flex flex-col rounded-xl border", scheduleCardClass, scheduleCardPadding)}>
        <h2 id="daily-film-title" className="text-lg font-semibold">Daily schedule</h2>
        <ul className="divide-y divide-slate-800 overflow-hidden rounded-lg border border-slate-800">
          {week.dates.map((date) => {
            const saved = week.schedule[date];
            const value = dayDrafts[date] ?? (saved ? String(saved.id) : "");
            const dateText = dateLabel.format(dateAtMidnight(date));
            const entry = entryForDate(date);
            const fallback = weeklySelection ?? automatic[date];
            return (
              <li key={date} className={cn("grid min-w-0 gap-3 border-l-2 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]",
                date === selectedDate ? "border-l-primary bg-primary/5" : "border-l-transparent bg-slate-900/45")}>
                <button type="button" onClick={() => onSelectDate(date)} aria-pressed={date === selectedDate}
                  className="flex min-w-0 items-center gap-2.5 rounded-md text-left focus-visible:outline-2 focus-visible:outline-teal-300">
                  <FilmPoster film={entry.film} />
                  <div className="grid min-w-0 gap-1">
                    <span className="text-xs text-slate-400">{dateText}{date === week.current.date ? " · Today" : ""}</span>
                    <span className="break-words text-sm font-semibold">{entry.film?.title ?? "No film selected"}</span>
                    <ModeLabel mode={entry.mode} />
                  </div>
                </button>
                <select aria-label={`Choose a film for ${dateText}`} value={value} disabled={saving} className={selectClass}
                  onChange={(event) => {
                    const next = event.target.value;
                    setDayDrafts((previous) => next !== (saved ? String(saved.id) : "")
                      ? { ...previous, [date]: next }
                      : Object.fromEntries(Object.entries(previous).filter(([key]) => key !== date)));
                    setMessage(undefined);
                  }}>
                  <option value="">{`${weeklySelection ? "Use weekly film" : "Automatic"} · ${fallback?.title ?? "Empty film pool"}`}</option>
                  {selectOptions.map((film) => <option key={film.id} value={film.id}>{film.title}</option>)}
                </select>
                <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-1 max-sm:[&_button]:min-h-11">
                  <Button variant="outline" disabled={saving || dayDrafts[date] === undefined} aria-label={`Save ${dateText}`} onClick={() => void saveDays([date])}>Save day</Button>
                  {saved && <Button variant="ghost" disabled={saving} aria-label={`Clear daily override for ${dateText}`} onClick={() => void saveDays([date], true)}>
                    {week.weekly ? "Use weekly film" : "Use automatic pick"}
                  </Button>}
                </div>
              </li>
            );
          })}
        </ul>
        <Button className="self-start" disabled={saving || !changedDates.length} onClick={() => void saveDays(changedDates)}>
          {saving ? "Saving…" : "Save changed days"}
        </Button>
      </section>
      <section aria-labelledby="preview-film-title" className={cn("flex flex-col rounded-xl border", scheduleCardClass, scheduleCardPadding)}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="preview-film-title" className="text-lg font-semibold">Banner preview</h2>
            <span className="text-sm text-slate-400">{dateLabel.format(dateAtMidnight(selectedDate))}</span>
            <ModeLabel mode={preview.mode} />
          </div>
          {preview.film && <PreviewSizeControl value={previewSize} onChange={setPreviewSize} />}
        </div>
        {preview.film
          ? <BannerPreview film={preview.film} size={previewSize} />
          : <p className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-sm text-slate-300">No film is scheduled for this date.</p>}
      </section>
      <section aria-labelledby="automatic-pool-title" className={cn("flex flex-col rounded-xl border", scheduleCardClass, scheduleCardPadding)}>
        <h2 id="automatic-pool-title" className="text-lg font-semibold">Automatic film pool</h2>
        <p className="text-sm text-slate-400">A different film is picked each day until the pool has rotated. Pool changes apply to upcoming picks.</p>
        <div className="flex flex-wrap gap-2 max-sm:[&_button]:min-h-11">
          <select aria-label="Film to add to the pool" value={poolAddId} disabled={saving} className={cn(selectClass, "w-full sm:w-auto sm:flex-1")}
            onChange={(event) => setPoolAddId(event.target.value)}>
            <option value="">Choose a film</option>
            {poolOptions.map((film) => <option key={film.id} value={film.id}>{film.title}</option>)}
          </select>
          <Button disabled={saving || !poolAddId} onClick={async () => {
            if (await save({ action: "pool", operation: "add", movieId: Number(poolAddId) }, "Film added to the pool.")) setPoolAddId("");
          }}><Plus aria-hidden="true" /> Add to pool</Button>
        </div>
        {week.pool.length ? (
          <ul className="grid gap-2 md:grid-cols-2">
            {week.pool.map((film) => (
              <li key={film.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/65 p-2.5">
                <FilmPoster film={film} />
                <span className="flex-1 break-words text-sm font-medium">{film.title}</span>
                <Button variant="ghost" size="icon" disabled={saving} title="Remove from pool" aria-label={`Remove ${film.title} from the pool`}
                  className="size-11 shrink-0 text-slate-400 hover:text-rose-200"
                  onClick={() => void save({ action: "pool", operation: "remove", movieId: film.id }, "Film removed from the pool.")}>
                  <X aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-slate-300">The film pool is empty.</p>}
      </section>
      {message && <p role={message.error ? "alert" : "status"} className={cn("sticky bottom-3 w-fit rounded-lg bg-slate-950 px-3 py-2 text-sm shadow-xl",
        message.error ? "text-rose-200" : "text-teal-200")}>{message.text}</p>}
    </div>
  );
}
