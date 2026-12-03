import { NextResponse } from "next/server";
import {
  dayToDate,
  defaultFilmForDay,
  resolveVietnameseFilm,
  vietnamDay,
} from "@/lib/vietnamese-film-schedule";
import { getFeaturedVietnameseFilm } from "@/lib/vietnamese-film-schedule-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const now = Date.now();
  const headers = { "Cache-Control": "no-store" };
  try {
    return NextResponse.json(await getFeaturedVietnameseFilm(now), { headers });
  } catch (error) {
    console.error("Unable to read the Vietnamese film schedule", error);
    const day = vietnamDay(now);
    const fallback = resolveVietnameseFilm(dayToDate(day), null, null, defaultFilmForDay(day));
    return NextResponse.json({ day, ...fallback }, { headers });
  }
}
