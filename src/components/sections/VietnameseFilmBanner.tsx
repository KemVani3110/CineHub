"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "@/components/mobile/MobileNavigation";

import { useQuery } from "@tanstack/react-query";
import {
  DAY_MS,
  VIETNAM_OFFSET_MS,
  defaultFilmForDay,
  vietnamDay,
  type VietnameseFilm,
} from "@/lib/vietnamese-film-schedule";

export default function VietnameseFilmBanner() {
  const [day, setDay] = useState(() => vietnamDay(Date.now()));
  const { data } = useQuery({
    queryKey: ["vietnamese-featured-film", day],
    staleTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/featured-vietnamese-film", { signal, cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load the featured film");
      return (await response.json()) as { day: number; film: VietnameseFilm | null };
    },
  });
  const featuredFilm = data?.day === day ? data.film : defaultFilmForDay(day);

  useEffect(() => {
    let timer: number | undefined;

    const updateFilm = () => {
      window.clearTimeout(timer);
      const now = Date.now();
      const currentDay = vietnamDay(now);
      const nextMidnight = (currentDay + 1) * DAY_MS - VIETNAM_OFFSET_MS;

      setDay(currentDay);
      timer = window.setTimeout(updateFilm, nextMidnight - now);
    };

    updateFilm();
    document.addEventListener("visibilitychange", updateFilm);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", updateFilm);
    };
  }, []);

  if (!featuredFilm) return null;

  return (
    <section
      id="phim-viet"
      lang="vi"
      aria-labelledby="vietnamese-film-title"
      className="relative isolate flex min-h-72 scroll-mt-24 items-end overflow-clip rounded-2xl border border-amber-200/15 bg-[#171d18] text-white sm:min-h-80"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-20">
        <Image
          src={"https://image.tmdb.org/t/p/original" + featuredFilm.backdrop}
          alt=""
          fill
          sizes="(min-width: 1536px) 1500px, 100vw"
          className="object-cover object-[62%_45%] sm:object-[center_32%]"
        />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-[#111712]/95 via-[#111712]/65 to-[#111712]/5 sm:bg-gradient-to-r sm:from-[#111712]/95 sm:via-[#111712]/65 sm:to-[#111712]/10" />
      <div className="max-w-xl space-y-3 p-6 sm:p-9 lg:p-12">
        <h2 id="vietnamese-film-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Phim Việt đáng xem
        </h2>
        <p className="text-sm leading-relaxed text-stone-200 sm:text-base">
          <span className="font-semibold text-amber-200">{featuredFilm.title}</span>
          {" · "}{featuredFilm.description}
        </p>
        <Link
          href={"/movie/" + featuredFilm.id}
          aria-label={"Xem chi tiết phim " + featuredFilm.title}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-amber-100 px-4 text-sm font-semibold text-stone-950 transition-colors hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-200"
        >
          Xem chi tiết <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
