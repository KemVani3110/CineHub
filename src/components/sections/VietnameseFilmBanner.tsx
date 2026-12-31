"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Clapperboard } from "lucide-react";
import { Be_Vietnam_Pro } from "next/font/google";
import Image from "next/image";
import Link, { useMobileLayout } from "@/components/mobile/MobileNavigation";
import { cn } from "@/lib/utils";

import { useQuery } from "@tanstack/react-query";
import {
  DAY_MS,
  VIETNAM_OFFSET_MS,
  defaultFilmForDay,
  vietnamDay,
  type VietnameseFilm,
} from "@/lib/vietnamese-film-schedule";

const vietnameseTitleFont = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: "700",
  display: "swap",
  preload: false,
});

export default function VietnameseFilmBanner() {
  const mobile = useMobileLayout();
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
      aria-labelledby="vietnamese-film-title"
      className={cn(
        "scroll-mt-24 overflow-hidden rounded-2xl border border-border bg-bg-card",
        !mobile && "md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
      )}
    >
      <div className={cn(
        "relative aspect-[16/9] bg-bg-main",
        !mobile && "md:col-start-2 md:row-start-1 md:aspect-auto md:min-h-72 lg:min-h-80 xl:min-h-96",
      )}>
        <Image
          src={"https://image.tmdb.org/t/p/original" + featuredFilm.backdrop}
          alt=""
          fill
          sizes={mobile
            ? "(max-width: 720px) calc(100vw - 32px), 688px"
            : "(min-width: 1536px) 900px, (min-width: 768px) 60vw, calc(100vw - 32px)"}
          quality={85}
          className="object-cover object-[center_38%]"
        />
        <div aria-hidden="true" className={cn(
          "absolute inset-x-0 bottom-0 h-14 bg-linear-to-t from-bg-card to-transparent",
          !mobile && "md:inset-y-0 md:right-auto md:h-auto md:w-14 md:bg-linear-to-r",
        )} />
      </div>
      <div className={cn(
        "space-y-3 px-4 pt-1 pb-4",
        !mobile && "md:col-start-1 md:row-start-1 md:self-center md:space-y-4 md:p-7 lg:p-10 xl:p-12",
      )}>
        <p className={cn("flex items-center gap-2 text-xs font-semibold text-cinehub-accent", !mobile && "md:text-sm")}>
          <Clapperboard size={15} aria-hidden="true" /> Vietnamese Film Spotlight
        </p>
        <h2 id="vietnamese-film-title" lang="vi" className={cn(
          vietnameseTitleFont.className,
          "wrap-anywhere text-2xl leading-tight font-bold tracking-tight text-white",
          !mobile && "md:text-3xl lg:text-4xl xl:text-5xl",
        )}>
          {featuredFilm.title}
        </h2>
        {featuredFilm.englishDescription?.trim() && (
          <p className={cn("text-sm leading-relaxed text-text-sub", !mobile && "md:text-base md:text-pretty")}>
            {featuredFilm.englishDescription}
          </p>
        )}
        <Link
          href={`/movie/${featuredFilm.id}`}
          className={cn(
            "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-cinehub-accent px-3 text-sm font-bold text-bg-main hover:bg-cinehub-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinehub-accent",
            !mobile && "md:w-auto md:px-5",
          )}
        >
          View film details <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );

}
