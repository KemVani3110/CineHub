"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { searchMovies } from "@/services/tmdb";
import type { TMDBMovie } from "@/types/tmdb";
import {
  dayToDate,
  defaultFilmForDay,
  defaultVietnameseFilms,
  parseScheduleDate,
  vietnamDay,
  weekDates,
  type VietnameseFilm,
} from "@/lib/vietnamese-film-schedule";

type Schedule = Record<string, VietnameseFilm | null>;
const endpoint = "/api/admin/vietnamese-films";
const dateLabel = new Intl.DateTimeFormat("vi-VN", { dateStyle: "full", timeZone: "UTC" });

export default function VietnameseFilmSchedule({ initialDate }: { initialDate: string }) {
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const day = parseScheduleDate(selectedDate) ?? vietnamDay();
  const dates = weekDates(day);
  const monday = parseScheduleDate(dates[0])!;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-1 py-6 text-white sm:px-4">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Lịch phim Việt</h1>
        <p className="mt-2 text-sm text-slate-400">
          Chọn phim cho banner trang chủ. Lịch đổi lúc 0 giờ Việt Nam. Ngày bỏ trống dùng danh sách luân phiên.
        </p>
      </header>
      <div className="flex flex-wrap items-end gap-2">
        <label className="space-y-1 text-sm font-medium" htmlFor="film-week">
          <span className="block">Chọn một ngày trong tuần</span>
          <Input id="film-week" type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
        </label>
        <Button type="button" variant="outline" onClick={() => setSelectedDate(dayToDate(monday - 7))}>Tuần trước</Button>
        <Button type="button" variant="outline" onClick={() => setSelectedDate(dayToDate(monday + 7))}>Tuần sau</Button>
      </div>
      <WeekSchedule key={dates[0]} dates={dates} />
    </div>
  );
}

function WeekSchedule({ dates }: { dates: string[] }) {
  const queryClient = useQueryClient();
  const queryKey = ["vietnamese-film-schedule", dates[0]];
  const scheduleQuery = useQuery({
    queryKey,
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await authenticatedFetch(endpoint + "?date=" + dates[0], { signal, cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Không tải được lịch.");
      return body.schedule as Schedule;
    },
  });
  const [term, setTerm] = useState("");
  const [foundFilms, setFoundFilms] = useState<Record<number, string>>({});
  const [searchMessage, setSearchMessage] = useState("");
  const [searching, setSearching] = useState(false);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const schedule = scheduleQuery.data;

  const search = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (searching || term.trim().length < 2) return;
    setSearching(true);
    setSearchMessage("");
    try {
      const { results } = await searchMovies(term.trim());
      const matches = (results as TMDBMovie[]).filter((movie) =>
        movie.original_language === "vi" && movie.backdrop_path && !movie.adult
      );
      setFoundFilms((previous) => ({
        ...previous,
        ...Object.fromEntries(matches.map((movie) => [movie.id, movie.original_title || movie.title])),
      }));
      setSearchMessage(matches.length
        ? "Đã thêm " + matches.length + " kết quả vào danh sách chọn phim."
        : "Không tìm thấy phim tiếng Việt có ảnh nền.");
    } catch {
      setSearchMessage("Không tìm kiếm được. Bạn thử lại nhé.");
    } finally {
      setSearching(false);
    }
  };

  const save = async (days: string[]) => {
    if (saving) return;
    const payload = days.map((date) => ({ date, movieId: changes[date] ? Number(changes[date]) : null }));
    setSaving(true);
    setMessage(undefined);
    try {
      await queryClient.cancelQueries({ queryKey });
      const response = await authenticatedFetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Không lưu được lịch.");
      queryClient.setQueryData<Schedule>(queryKey, (current) => ({ ...current, ...body.schedule }));
      setChanges((current) => Object.fromEntries(Object.entries(current).filter(([date]) => !days.includes(date))));
      setMessage({ text: "Đã lưu lịch cho " + days.length + " ngày." });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Không lưu được lịch.", error: true });
    } finally {
      setSaving(false);
    }
  };

  if (scheduleQuery.isPending) return <p role="status" className="text-slate-300">Đang tải lịch…</p>;
  if (!schedule) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="text-red-300">{scheduleQuery.error?.message || "Không tải được lịch."}</p>
        <Button variant="outline" onClick={() => void scheduleQuery.refetch()}>Thử lại</Button>
      </div>
    );
  }

  const options = new Map<number, string>(defaultVietnameseFilms.map(({ id, title }) => [id, title]));
  for (const film of Object.values(schedule)) {
    if (film) options.set(film.id, film.title);
  }
  for (const [id, title] of Object.entries(foundFilms)) options.set(Number(id), title);
  const changedDays = dates.filter((date) => changes[date] !== undefined);

  return (
    <section className="space-y-4">
      <form onSubmit={search} className="flex flex-wrap items-end gap-2" role="search">
        <label className="min-w-0 flex-1 space-y-1 text-sm font-medium" htmlFor="film-search">
          <span className="block">Tìm thêm phim Việt trên TMDB</span>
          <Input id="film-search" type="search" value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Nhập tên phim" />
        </label>
        <Button type="submit" variant="outline" disabled={searching || term.trim().length < 2}>{searching ? "Đang tìm…" : "Tìm phim"}</Button>
      </form>
      {searchMessage && <p role="status" className="text-sm text-slate-300">{searchMessage}</p>}
      <ul className="space-y-2">
        {dates.map((date) => {
          const saved = schedule[date] ? String(schedule[date].id) : "";
          const value = changes[date] ?? saved;
          const dateText = dateLabel.format(new Date(date + "T00:00:00Z"));
          const fallback = defaultFilmForDay(parseScheduleDate(date)!);
          return (
            <li key={date} className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900 p-3 sm:grid-cols-[minmax(9rem,1fr)_minmax(0,2fr)_auto] sm:items-center">
              <label htmlFor={"film-" + date} className="text-sm font-medium">{dateText}</label>
              <select
                id={"film-" + date}
                value={value}
                disabled={saving}
                className="min-h-10 w-full min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-2 text-sm text-white"
                onChange={(event) => {
                  const next = event.target.value;
                  setChanges((current) => {
                    if (next !== saved) return { ...current, [date]: next };
                    return Object.fromEntries(Object.entries(current).filter(([key]) => key !== date));
                  });
                  setMessage(undefined);
                }}
              >
                <option value="">Luân phiên · {fallback.title}</option>
                {[...options].map(([id, title]) => <option key={id} value={id}>{title}</option>)}
              </select>
              <Button type="button" variant="outline" disabled={saving || value === saved} aria-label={"Lưu ngày " + dateText} onClick={() => void save([date])}>
                Lưu ngày
              </Button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" disabled={saving || !changedDays.length} onClick={() => void save(changedDays)}>
          {saving ? "Đang lưu…" : "Lưu lịch tuần"}
        </Button>
        {message && <p role={message.error ? "alert" : "status"} className={message.error ? "text-sm text-red-300" : "text-sm text-emerald-300"}>{message.text}</p>}
      </div>
    </section>
  );
}
