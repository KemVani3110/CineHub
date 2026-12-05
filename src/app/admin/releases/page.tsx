import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import ReleaseCalendar from "@/components/admin/ReleaseCalendar";
import { vietnamDay } from "@/lib/vietnamese-film-schedule";

export const metadata: Metadata = { title: "Release Calendar | CineHub Admin" };

export default function ReleaseCalendarPage() {
  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-5 py-2 sm:space-y-6 sm:py-4">
      <header className="relative isolate overflow-hidden rounded-3xl border border-teal-300/20 bg-[radial-gradient(ellipse_at_top_right,#1a4b50,transparent_67%),linear-gradient(135deg,#111f35,#0a101e)] p-5 sm:p-8">
        <CalendarDays aria-hidden="true" className="pointer-events-none absolute -right-8 -top-10 -z-10 size-44 -rotate-12 text-teal-200/10 sm:right-8 sm:size-56" />
        <div className="max-w-lg">
          <span className="mb-3 inline-grid size-10 place-items-center rounded-xl border border-teal-300/25 bg-teal-300/10 text-teal-200"><CalendarDays aria-hidden="true" className="size-5" /></span>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Release Calendar</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">Upcoming movie releases and TV premieres from TMDB.</p>
        </div>
      </header>
      <ReleaseCalendar today={vietnamDay()} />
    </div>
  );
}
