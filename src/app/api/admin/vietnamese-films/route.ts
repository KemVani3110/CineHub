import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser, isAdmin } from "@/lib/auth-helpers";
import { adminDb, serverTimestamp } from "@/lib/firebase-admin";
import { fetchMovieMetadata } from "@/services/tmdb";
import {
  defaultVietnameseFilms,
  parseScheduleDate,
  vietnameseFilmScheduleCollection,
  weekDates,
  type VietnameseFilm,
} from "@/lib/vietnamese-film-schedule";

const scheduleDate = z.string().refine((date) => parseScheduleDate(date) !== null);
const changesSchema = z.array(z.object({
  date: scheduleDate,
  movieId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable(),
})).min(1).max(7).refine((changes) => {
  const firstDay = changes[0] ? parseScheduleDate(changes[0].date) : null;
  if (firstDay === null) return false;
  const dates = weekDates(firstDay);
  return new Set(changes.map(({ date }) => date)).size === changes.length &&
    changes.every(({ date }) => dates.includes(date));
}, "Changes must be for distinct days in the same week.");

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
    const dates = weekDates(parseScheduleDate(date.data)!);
    const collection = adminDb.collection(vietnameseFilmScheduleCollection);
    const docs = await adminDb.getAll(...dates.map((day) => collection.doc(day)));
    const schedule = Object.fromEntries(docs.flatMap((doc) => {
      const film = doc.data()?.film as VietnameseFilm | undefined;
      return film ? [[doc.id, film]] : [];
    }));
    return NextResponse.json({ schedule }, { headers: { "Cache-Control": "no-store" } });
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

  const parsed = changesSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose up to seven distinct dates in the same week." }, { status: 400 });
  }

  const ids = [...new Set(parsed.data.flatMap(({ movieId }) => movieId === null ? [] : [movieId]))];
  let films: Map<number, VietnameseFilm | null>;
  try {
    films = new Map(await Promise.all(ids.map(async (id) => {
      const preset = defaultVietnameseFilms.find((film) => film.id === id);
      if (preset) return [id, preset] as const;
      const movie = await fetchMovieMetadata(id, "vi-VN");
      if (movie.original_language !== "vi" || !movie.backdrop_path || movie.adult) {
        return [id, null] as const;
      }
      return [id, {
        id,
        title: movie.original_title || movie.title,
        backdrop: movie.backdrop_path,
        description: movie.overview ?? "",
      }] as const;
    })));
  } catch (error) {
    console.error("Unable to verify the Vietnamese film selection", error);
    return NextResponse.json({ message: "Unable to verify a film on TMDB. Check the selection and try again." }, { status: 502 });
  }

  if (ids.some((id) => !films.get(id))) {
    return NextResponse.json({ message: "Select a Vietnamese-language film with a backdrop." }, { status: 400 });
  }

  try {
    const batch = adminDb.batch();
    const collection = adminDb.collection(vietnameseFilmScheduleCollection);
    const schedule: Record<string, VietnameseFilm | null> = {};
    for (const { date, movieId } of parsed.data) {
      const ref = collection.doc(date);
      const film = movieId === null ? null : films.get(movieId)!;
      schedule[date] = film;
      if (film) {
        batch.set(ref, { film, updatedBy: admin.id, updatedAt: serverTimestamp() });
      } else {
        batch.delete(ref);
      }
    }
    await batch.commit();
    return NextResponse.json({ schedule });
  } catch (error) {
    console.error("Unable to save the Vietnamese film schedule", error);
    return NextResponse.json({ message: "Unable to save the schedule." }, { status: 500 });
  }
}
