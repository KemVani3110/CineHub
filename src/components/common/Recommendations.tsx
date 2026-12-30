"use client";

import { ChevronLeft, ChevronRight, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { useRecommendations } from "@/hooks/useRecommendations";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MovieCard } from "./MovieCard";
import { TVShowCard } from "./TVShowCard";
import styles from "./Recommendations.module.css";

const RECOMMENDATION_REFRESH_MS = 10 * 60 * 1000;
const AUTOPLAY_INTERVAL_MS = 5500;
const controlClass = "size-11 hover:bg-cinehub-accent/10";

export function Recommendations() {
  const { recommendations, isLoading, error, mode, refreshRecommendations } = useRecommendations();
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    align: "start",
    containScroll: "trimSnaps",
    slidesToScroll: 1,
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  });
  const [navigation, setNavigation] = useState({ index: 0, previous: false, next: false });

  useEffect(() => {
    if (!emblaApi) return;
    const updateNavigation = () => setNavigation({
      index: emblaApi.selectedScrollSnap(),
      previous: emblaApi.canScrollPrev(),
      next: emblaApi.canScrollNext(),
    });

    updateNavigation();
    emblaApi.on("select", updateNavigation).on("reInit", updateNavigation);
    return () => {
      emblaApi.off("select", updateNavigation).off("reInit", updateNavigation);
    };
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi || !navigation.next || isLoading) return;

    const viewport = emblaApi.rootNode();
    const region = viewport.closest('[data-slot="card"]') ?? viewport;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hover = window.matchMedia("(hover: hover)");
    let dragging = false;
    const startDrag = () => { dragging = true; };
    const endDrag = () => { dragging = false; };
    emblaApi.on("pointerDown", startDrag).on("pointerUp", endDrag);

    const timer = window.setInterval(() => {
      if (motion.matches || document.hidden || dragging || region.querySelector(":focus-visible")) return;
      if (hover.matches && region.matches(":hover")) return;
      const { top, bottom } = viewport.getBoundingClientRect();
      if (top < window.innerHeight && bottom > 0) emblaApi.scrollNext();
    }, AUTOPLAY_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
      emblaApi.off("pointerDown", startDrag).off("pointerUp", endDrag);
    };
  }, [emblaApi, isLoading, navigation.index, navigation.next]);

  useEffect(() => {
    if (!recommendations.length || isLoading) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && emblaApi?.selectedScrollSnap() === 0) void refreshRecommendations();
    }, RECOMMENDATION_REFRESH_MS);

    return () => window.clearInterval(timer);
  }, [emblaApi, recommendations.length, isLoading, refreshRecommendations]);

  if (error && !recommendations.length) {
    return (
      <Card className="bg-card-custom border-custom">
        <CardContent role="status" className="text-sm text-red-300">
          Could not load recommendations.{" "}
          <Button variant="outline" onClick={() => void refreshRecommendations()}>Try again</Button>
        </CardContent>
      </Card>
    );
  }

  if (isLoading && !recommendations.length) {
    return (
      <Card className="bg-card-custom border-custom">
        <CardContent role="status" className="text-sm text-slate-300">
          Loading recommendations…
        </CardContent>
      </Card>
    );
  }

  if (!recommendations.length) {
    const emptyCopy = {
      guest: {
        title: "Sign in for personal picks",
        description:
          "Log in so CineHub can recommend movies and shows from your watchlist and recent history.",
      },
      empty: {
        title: "No personal signals yet",
        description:
          "Add titles to your watchlist or watch something first, then CineHub can build better picks for you.",
      },
      fallback: {
        title: "Popular picks are warming up",
        description:
          "CineHub could not build personal picks yet, so try refreshing for trending titles.",
      },
      personalized: {
        title: "No recommendations yet",
        description:
          "Add more movies and TV shows to your watchlist to unlock stronger recommendations.",
      },
    }[mode];

    return (
      <Card className="bg-card-custom border-custom backdrop-blur-sm">
        <CardContent className="p-8">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-cinehub-accent/20 to-cinehub-accent/5 flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-cinehub-accent" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-medium text-slate-200">
                {emptyCopy.title}
              </h3>
              <p className="text-slate-400 max-w-md mx-auto">
                {emptyCopy.description}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card-custom border-custom gap-4 py-4 sm:py-5">
      <CardHeader className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 sm:px-6">
        <div className="min-w-0 space-y-1">
          <CardTitle className="text-base text-slate-200 md:text-lg">Recommended for You</CardTitle>
          <p className="text-sm text-slate-400">
            {recommendations.length} {mode === "fallback" ? "trending picks" : "personalized picks"}
          </p>
        </div>

        <div className="flex items-center gap-1" role="group" aria-label="Recommendation controls">
          {(navigation.previous || navigation.next) && (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => emblaApi?.scrollPrev()}
                disabled={!navigation.previous}
                className={controlClass}
                aria-label="Previous recommendations"
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => emblaApi?.scrollNext()}
                disabled={!navigation.next}
                className={controlClass}
                aria-label="Next recommendations"
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              emblaApi?.scrollTo(0, true);
              void refreshRecommendations({ randomize: true });
            }}
            disabled={isLoading}
            className={controlClass}
            aria-label="Shuffle recommendations"
            title="Shuffle recommendations"
          >
            <RefreshCw aria-hidden="true" className={isLoading ? "motion-safe:animate-spin" : undefined} />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="min-w-0 px-4 sm:px-6" aria-busy={isLoading}>
        <div ref={emblaRef} className={styles.viewport}>
          <div className={styles.track}>
            {recommendations.map(({ movie, tvShow, reason }) => (
              <div key={movie ? `movie:${movie.id}` : `tv:${tvShow?.id}`} className={styles.slide}>
                {movie ? <MovieCard movie={movie} /> : tvShow && <TVShowCard show={tvShow} />}
                <p className="flex flex-1 items-start gap-1.5 rounded-lg border border-border/65 bg-bg-main/25 p-2 text-xs leading-relaxed text-slate-300">
                  <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-cinehub-accent" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{reason}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
        {error && <p role="status" className="mt-3 text-xs text-slate-300">Could not refresh recommendations.</p>}
      </CardContent>
    </Card>
  );
}
