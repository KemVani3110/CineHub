import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import {
  dayToDate,
  defaultFilmForDay,
  vietnamDay,
  vietnameseFilmScheduleCollection,
  type VietnameseFilm,
} from "@/lib/vietnamese-film-schedule";

export const dynamic = "force-dynamic";

export async function GET() {
  const day = vietnamDay();
  let film = defaultFilmForDay(day);

  try {
    const entry = await adminDb.collection(vietnameseFilmScheduleCollection).doc(dayToDate(day)).get();
    film = (entry.data()?.film as VietnameseFilm | undefined) ?? film;
  } catch (error) {
    console.error("Unable to read the Vietnamese film schedule", error);
  }

  return NextResponse.json({ day, film }, { headers: { "Cache-Control": "no-store" } });
}
