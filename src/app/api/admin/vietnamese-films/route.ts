import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser, isAdmin } from "@/lib/auth-helpers";
import { adminDb, serverTimestamp } from "@/lib/firebase-admin";
import { fetchMovieMetadata } from "@/services/tmdb";
import {
  defaultVietnameseFilms,
  parseScheduleDate,
  vietnamWeekStart,
  weekDates,
  type VietnameseFilm,
} from "@/lib/vietnamese-film-schedule";
import { getVietnameseFilmWeek, vietnameseFilmScheduleRefs } from "@/lib/vietnamese-film-schedule-server";

const scheduleDate = z.string().refine((date) => parseScheduleDate(date) !== null);
const movieId = z.number().int().positive().safe();
const changesSchema = z.array(z.object({
  date: scheduleDate,
  movieId: movieId.nullable(),
})).min(1).max(7).refine((changes) => {
  const firstDay = changes[0] ? parseScheduleDate(changes[0].date) : null;
  if (firstDay === null) return false;
  const dates = weekDates(firstDay);
  return new Set(changes.map(({ date }) => date)).size === changes.length &&
    changes.every(({ date }) => dates.includes(date));
}, "Changes must be for distinct days in the same week.");
const mutationSchema = z.union([
  changesSchema,
  z.discriminatedUnion("action", [
    z.object({ action: z.literal("week"), date: scheduleDate, movieId: movieId.nullable() }),
    z.object({ action: z.literal("pool"), operation: z.enum(["add", "remove"]), movieId }),
  ]),
]);

async function authorize(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) return 401;
  return isAdmin(user) ? user : 403;
}

export async function GET(request: NextRequest) {
  const admin = await authorize(request);
  if (typeof admin === "number") {
    return NextResponse.json({ message: "Admin access required." }, { status: admin });
  }

  const date = scheduleDate.safeParse(request.nextUrl.searchParams.get("date"));
  if (!date.success) {
    return NextResponse.json({ message: "Choose a valid date." }, { status: 400 });
  }

  try {
    const week = await getVietnameseFilmWeek(parseScheduleDate(date.data)!);
    return NextResponse.json(week, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Unable to load the Vietnamese film schedule", error);
    return NextResponse.json({ message: "Unable to load the schedule." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const admin = await authorize(request);
  if (typeof admin === "number") {
    return NextResponse.json({ message: "Admin access required." }, { status: admin });
  }

  const parsed = mutationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose a valid film and schedule." }, { status: 400 });
  }

  const change = parsed.data;
  const ids = Array.isArray(change)
    ? [...new Set(change.flatMap(({ movieId }) => movieId === null ? [] : [movieId]))]
    : change.movieId === null || (change.action === "pool" && change.operation === "remove")
      ? []
      : [change.movieId];
  let films: Map<number, VietnameseFilm | null>;
  try {
    films = new Map<number, VietnameseFilm | null>(await Promise.all(ids.map(async (id) => {
      const preset = defaultVietnameseFilms.find((film) => film.id === id);
      if (preset) return [id, preset] as const;
      const movie = await fetchMovieMetadata(id, "vi-VN");
      if (movie.original_language !== "vi" || !movie.backdrop_path || movie.adult) {
        return [id, null] as const;
      }
      const englishMovie = await fetchMovieMetadata(id, "en-US").catch(() => null);
      return [id, {
        id,
        title: movie.original_title || movie.title,
        backdrop: movie.backdrop_path,
        ...(movie.poster_path ? { poster: movie.poster_path } : {}),
        description: movie.overview ?? "",
        ...(englishMovie?.overview ? { englishDescription: englishMovie.overview } : {}),
      }] as const;
    })));
  } catch (error) {
    console.error("Unable to verify the Vietnamese film selection", error);
    return NextResponse.json({ message: "Could not verify a film on TMDB. Please try again." }, { status: 502 });
  }

  if (ids.some((id) => !films.get(id))) {
    return NextResponse.json({ message: "Select a Vietnamese-language film with a backdrop." }, { status: 400 });
  }

  try {
    const refs = vietnameseFilmScheduleRefs();
    const audit = { updatedBy: admin.id, updatedAt: serverTimestamp() };
    if (!Array.isArray(change)) {
      if (change.action === "week") {
        const ref = refs.weekly(vietnamWeekStart(parseScheduleDate(change.date)!));
        if (change.movieId === null) await ref.delete();
        else await ref.set({ film: films.get(change.movieId)!, ...audit });
      } else {
        const ref = refs.pool.doc(String(change.movieId));
        if (change.operation === "add") {
          await ref.set({ enabled: true, film: films.get(change.movieId)!, ...audit });
        } else if (defaultVietnameseFilms.some((film) => film.id === change.movieId)) {
          await ref.set({ enabled: false, ...audit });
        } else {
          await ref.delete();
        }
      }
      return NextResponse.json({ success: true });
    }

    const batch = adminDb.batch();
    const schedule: Record<string, VietnameseFilm | null> = {};
    for (const { date, movieId } of change) {
      const ref = refs.schedule.doc(date);
      const film = movieId === null ? null : films.get(movieId)!;
      schedule[date] = film;
      if (film) {
        batch.set(ref, { film, ...audit });
      } else {
        batch.delete(ref);
      }
    }
    await batch.commit();
    return NextResponse.json({ schedule });
  } catch (error) {
    console.error("Unable to save the Vietnamese film schedule", error);
    return NextResponse.json({ message: "Could not save the Vietnamese film schedule." }, { status: 500 });
  }
}
