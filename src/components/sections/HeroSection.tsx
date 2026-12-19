"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import {
  Play,
  ChevronLeft,
  ChevronRight,
  Star,
  Clock,
  Calendar,
  Info,
  Shuffle,
} from "lucide-react";
import Link, { useAppRouter as useRouter, useMobileLayout } from "@/components/mobile/MobileNavigation";
import { useQuery } from "@tanstack/react-query";
import {
  fetchMovies,
  fetchTVShows,
  fetchTrendingMovies,
  fetchTrendingTVShows,
  getImageUrl,
  fetchGenres,
  fetchMovieDetails,
  fetchTVShowDetails,
} from "@/services/tmdb";
import {
  TMDBMovie,
  TMDBTVShow,
  TMDBGenre,
  TMDBMovieDetails,
  TMDBTVDetails,
  TMDBResponse,
} from "@/types/tmdb";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import useEmblaCarousel from "embla-carousel-react";
import { Button } from "@/components/ui/button";
import { isFutureDate } from "@/lib/trailer-utils";
import { MobileSkeleton } from "@/components/mobile/MobileSkeleton";
import { webHeroShade } from "@/lib/hero-backdrop";

const MAX_ITEMS = 10;
const webHeroHeight = "h-[clamp(26rem,58svh,38rem)] sm:h-[clamp(31rem,65svh,42rem)] xl:h-[clamp(41rem,84svh,57rem)]";
const webHeroControls = "top-24 md:top-30";
const webHeroTabs = "mx-auto flex max-w-4xl flex-wrap gap-2 px-4 pb-2 sm:gap-3 sm:px-6 xl:absolute xl:inset-x-0 xl:bottom-32 xl:z-20 xl:max-w-[94rem] xl:px-12 xl:pb-0";
const webHeroContent = "p-4 sm:p-6 md:px-8 lg:px-12 xl:pb-46 2xl:px-16";

interface HeroSectionProps {
  onReady?: () => void;
  onBackdropLoad?: (image: HTMLImageElement) => void;
  children?: React.ReactNode;
}

const FALLBACK_HERO_MOVIES: TMDBResponse<TMDBMovie> = {
  page: 1,
  total_pages: 1,
  total_results: 5,
  results: [
    {
      id: 550,
      title: "Fight Club",
      original_title: "Fight Club",
      overview:
        "An insomniac office worker and a soap maker form an underground fight club that evolves into something much more.",
      release_date: "1999-10-15",
      poster_path: "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg",
      backdrop_path: "/hZkgoQYus5vegHoetLkCJzb17zJ.jpg",
      adult: false,
      genre_ids: [18],
      original_language: "en",
      popularity: 80,
      vote_count: 29000,
      vote_average: 8.4,
      video: false,
    },
    {
      id: 27205,
      title: "Inception",
      original_title: "Inception",
      overview:
        "A skilled thief enters dreams to steal secrets and is offered a chance to erase his past.",
      release_date: "2010-07-15",
      poster_path: "/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg",
      backdrop_path: "/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg",
      adult: false,
      genre_ids: [28, 878, 12],
      original_language: "en",
      popularity: 95,
      vote_count: 36000,
      vote_average: 8.4,
      video: false,
    },
    {
      id: 157336,
      title: "Interstellar",
      original_title: "Interstellar",
      overview:
        "A team of explorers travels through a wormhole in space in an attempt to save humanity.",
      release_date: "2014-11-05",
      poster_path: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
      backdrop_path: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
      adult: false,
      genre_ids: [12, 18, 878],
      original_language: "en",
      popularity: 90,
      vote_count: 35000,
      vote_average: 8.5,
      video: false,
    },
    {
      id: 155,
      title: "The Dark Knight",
      original_title: "The Dark Knight",
      overview:
        "Batman faces the Joker, a criminal mastermind who pushes Gotham into chaos.",
      release_date: "2008-07-16",
      poster_path: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
      backdrop_path: "/nMKdUUepR0i5zn0y1T4CsSB5chy.jpg",
      adult: false,
      genre_ids: [18, 28, 80],
      original_language: "en",
      popularity: 100,
      vote_count: 33000,
      vote_average: 8.5,
      video: false,
    },
    {
      id: 496243,
      title: "Parasite",
      original_title: "Gisaengchung",
      overview:
        "A poor family schemes to become employed by a wealthy household, with unexpected consequences.",
      release_date: "2019-05-30",
      poster_path: "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg",
      backdrop_path: "/ApiBzeaa95TNYliSbQ8pJv4Fje7.jpg",
      adult: false,
      genre_ids: [35, 53, 18],
      original_language: "ko",
      popularity: 70,
      vote_count: 18000,
      vote_average: 8.5,
      video: false,
    },
  ],
};

// Available movie categories for random selection
const MOVIE_CATEGORIES = [
  { key: "popular", label: "Popular", fetchFn: fetchMovies },
  { key: "top_rated", label: "Top Rated", fetchFn: fetchMovies },
  { key: "now_playing", label: "Now Playing", fetchFn: fetchMovies },
  { key: "upcoming", label: "Upcoming", fetchFn: fetchMovies },
  { key: "trending", label: "Trending", fetchFn: fetchTrendingMovies },
] as const;

// Available TV show categories for random selection
const TV_CATEGORIES = [
  { key: "popular", label: "Popular", fetchFn: fetchTVShows },
  { key: "top_rated", label: "Top Rated", fetchFn: fetchTVShows },
  { key: "on_the_air", label: "On The Air", fetchFn: fetchTVShows },
  { key: "trending", label: "Trending", fetchFn: fetchTrendingTVShows },
] as const;

type MovieCategory = (typeof MOVIE_CATEGORIES)[number];
type TVCategory = (typeof TV_CATEGORIES)[number];

const HeroSection = ({ onReady, onBackdropLoad, children }: HeroSectionProps) => {
  const mobile = useMobileLayout();
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const carouselRef = useRef<HTMLDivElement>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<"movies" | "tv">("movies");
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    duration: mobile ? 25 : 34,
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  });

  // Random select a movie category on component mount
  const [selectedMovieCategory, setSelectedMovieCategory] = useState<MovieCategory>(() => {
    return MOVIE_CATEGORIES[0];
  });

  // Random select a TV category on component mount
  const [selectedTVCategory, setSelectedTVCategory] = useState<TVCategory>(() => {
    return TV_CATEGORIES[0];
  });

  // Function to randomly select a new movie category
  const randomizeMovieCategory = () => {
    const randomIndex = Math.floor(Math.random() * MOVIE_CATEGORIES.length);
    setSelectedMovieCategory(MOVIE_CATEGORIES[randomIndex]);
  };

  // Function to randomly select a new TV category
  const randomizeTVCategory = () => {
    const randomIndex = Math.floor(Math.random() * TV_CATEGORIES.length);
    setSelectedTVCategory(TV_CATEGORIES[randomIndex]);
  };

  const { data: moviesData, isPlaceholderData: isMoviesPlaceholder } = useQuery({
    queryKey: ["movies", selectedMovieCategory.key],
    queryFn: async () => {
      const data =
        selectedMovieCategory.key === "trending"
          ? await fetchTrendingMovies(1)
          : await fetchMovies(selectedMovieCategory.key as any, 1);

      if (data.results?.length || selectedMovieCategory.key === "popular") {
        return data;
      }

      return fetchMovies("popular", 1);
    },
    enabled: activeTab === "movies",
    placeholderData:
      selectedMovieCategory.key === "popular" ? FALLBACK_HERO_MOVIES : undefined,
    staleTime: 1000 * 60 * 5,
  });

  const { data: tvData } = useQuery({
    queryKey: ["tv", selectedTVCategory.key],
    queryFn: async () => {
      const data =
        selectedTVCategory.key === "trending"
          ? await fetchTrendingTVShows(1)
          : await fetchTVShows(selectedTVCategory.key as any, 1);

      if (data.results?.length || selectedTVCategory.key === "popular") {
        return data;
      }

      return fetchTVShows("popular", 1);
    },
    enabled: activeTab === "tv",
    staleTime: 1000 * 60 * 5,
  });

  const items = (activeTab === "movies" ? moviesData?.results : tvData?.results)?.slice(0, MAX_ITEMS) ?? [];

  const currentItem = items?.[currentIndex];
  const backdrop = currentItem?.backdrop_path || (mobile ? currentItem?.poster_path : null);
  const isUsingPlaceholder =
    activeTab === "movies" && Boolean(isMoviesPlaceholder);

  const { data: movieGenres } = useQuery({
    queryKey: ["movieGenres"],
    queryFn: () => fetchGenres("movie"),
    enabled: activeTab === "movies" && !!items?.length,
    staleTime: 1000 * 60 * 60,
  });

  const { data: tvGenres } = useQuery({
    queryKey: ["tvGenres"],
    queryFn: () => fetchGenres("tv"),
    enabled: activeTab === "tv" && !!items?.length,
    staleTime: 1000 * 60 * 60,
  });

  // Fetch detailed information for the current item
  const { data: currentItemDetails } = useQuery({
    queryKey: [activeTab, currentItem?.id, "details"],
    queryFn: () =>
      activeTab === "movies"
        ? fetchMovieDetails(currentItem?.id as number)
        : fetchTVShowDetails(currentItem?.id as number),
    enabled: !!currentItem?.id && !isUsingPlaceholder,
  });

  const scrollPrev = useCallback(() => {
    emblaApi?.scrollPrev(true);
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    emblaApi?.scrollNext(true);
  }, [emblaApi]);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setCurrentIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  useEffect(() => {
    if (mobile || !emblaApi || items.length < 2) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && !carouselRef.current?.querySelector(":focus-visible")) {
        scrollNext();
      }
    }, 8000);
    return () => window.clearInterval(timer);
  }, [currentIndex, emblaApi, items.length, mobile, scrollNext]);

  useEffect(() => {
    if (currentItem && !isUsingPlaceholder) {
      onReady?.();
    }
  }, [currentItem, isUsingPlaceholder, onReady]);

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return "Coming Soon";

    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return "Coming Soon";

      return date.toLocaleDateString("en-US", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch (error) {
      return "Coming Soon";
    }
  };

  const getGenreNames = (genreIds: number[]) => {
    const genres = activeTab === "movies" ? movieGenres : tvGenres;
    return (
      genreIds
        ?.slice(0, 2)
        .map((id) => genres?.find((genre: TMDBGenre) => genre.id === id)?.name)
        .filter(Boolean) || []
    );
  };

  if (!mobile && !currentItem) {
    return (
      <>
        <div className={`relative w-full overflow-hidden ${webHeroHeight}`}>
          <div className="skeleton w-full h-full bg-gradient-to-br from-bg-card via-border to-bg-card animate-pulse" />
          <div className="absolute inset-0 bg-gradient-to-t from-bg-main/90 via-bg-main/60 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-bg-main/70 via-transparent to-bg-main/40" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-bg-main/60" />

          {/* Navigation Buttons Skeleton */}
          <div className={`absolute left-3 z-20 flex gap-2 sm:left-4 sm:gap-3 lg:left-6 ${webHeroControls}`}>
            <div className="skeleton w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-bg-card via-border to-bg-card" />
            <div className="skeleton w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-bg-card via-border to-bg-card" />
          </div>

          {/* Tab Buttons Skeleton */}
          <div className={`hidden ${webHeroTabs} xl:flex`}>
            <div className="skeleton w-16 h-8 sm:w-20 sm:h-10 rounded-full bg-gradient-to-r from-bg-card to-border" />
            <div className="skeleton w-16 h-8 sm:w-20 sm:h-10 rounded-full bg-gradient-to-r from-bg-card to-border" />
          </div>

          {/* Content Skeleton */}
          <div className={`absolute bottom-0 left-0 right-0 ${webHeroContent}`}>
            <div className="max-w-3xl space-y-4 animate-pulse">
              <div className="skeleton h-8 sm:h-12 w-3/4 rounded-lg bg-gradient-to-r from-bg-card to-border" />
              <div className="flex flex-wrap gap-2 sm:gap-4">
                <div className="skeleton h-6 sm:h-8 w-16 sm:w-20 rounded-full bg-gradient-to-r from-bg-card to-border" />
                <div className="skeleton h-6 sm:h-8 w-20 sm:w-24 rounded-full bg-gradient-to-r from-bg-card to-border" />
                <div className="skeleton h-6 sm:h-8 w-20 sm:w-24 rounded-full bg-gradient-to-r from-bg-card to-border" />
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="skeleton h-6 sm:h-8 w-16 sm:w-20 rounded-full bg-gradient-to-r from-bg-card to-border" />
                <div className="skeleton h-6 sm:h-8 w-20 sm:w-24 rounded-full bg-gradient-to-r from-bg-card to-border" />
              </div>
              <div className="skeleton h-16 sm:h-20 w-full rounded-lg bg-gradient-to-r from-bg-card to-border" />
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="skeleton h-10 sm:h-12 w-full sm:w-32 rounded-full bg-gradient-to-r from-bg-card to-border" />
                <div className="skeleton h-10 sm:h-12 w-full sm:w-32 rounded-full bg-gradient-to-r from-bg-card to-border" />
              </div>
            </div>
          </div>
        </div>
        {children}
      </>
    );
  }

  const contentVariants = {
    hidden: { opacity: 0, x: -48, transition: { duration: 0 } },
    visible: {
      opacity: 1,
      x: 0,
      transition: {
        duration: reduceMotion ? 0 : 0.5,
        ease: "easeOut" as const,
      },
    },
  };

  const renderMobileSlide = (item: TMDBMovie | TMDBTVShow, index: number) => {
    const movie = "title" in item;
    const title = movie ? item.title : item.name;
    const date = movie ? item.release_date : item.first_air_date;
    const detailHref = `/${movie ? "movie" : "tv"}/${item.id}`;
    const watchHref = movie ? `/watch-movie/${item.id}` : `/watch-tv/${item.id}/season/1/episode/1`;

    return (
      <article key={item.id} className="cine-mobile-hero-slide" inert={index !== currentIndex}>
        <motion.div
          className="cine-mobile-hero-copy"
          variants={contentVariants}
          initial={false}
          animate={reduceMotion || index === currentIndex ? "visible" : "hidden"}
        >
          <h1>{title}</h1>
          <ul className="cine-mobile-hero-meta" aria-label="Title information">
            {item.vote_average > 0 && <li><Star size={14} className="fill-current text-warning" aria-hidden="true" />{item.vote_average.toFixed(1)}</li>}
            <li>{formatDate(date)}</li>
            {getGenreNames(item.genre_ids).map((genre) => <li key={genre}>{genre}</li>)}
          </ul>
          {item.overview && <p className="line-clamp-2">{item.overview}</p>}
          <div className="cine-mobile-hero-links">
            {!isFutureDate(date) && (
              <Link href={watchHref} className="cine-mobile-primary">
                <Play size={17} fill="currentColor" aria-hidden="true" /> Watch now
              </Link>
            )}
            <Link href={detailHref} className="cine-mobile-hero-details">
              <Info size={17} aria-hidden="true" /> Details
            </Link>
          </div>
        </motion.div>
      </article>
    );
  };

  const carousel = (
    <div ref={carouselRef} className="relative">
      <div className={mobile ? "overflow-hidden" : `embla overflow-hidden ${webHeroHeight}`} ref={emblaRef}>
        <div className={mobile ? "flex touch-pan-y touch-pinch-zoom" : "embla__container flex h-full"}>
          {mobile ? items.map(renderMobileSlide) : items.map((item, index) => (
            <div
              key={item.id}
              className="embla__slide flex-[0_0_100%] min-w-0 relative h-full group overflow-hidden"
            >
              {/* Play Button */}
              <div className="home-hero-actions absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all duration-300">
                {/* Outer Ring - Subtle Breathing */}
                <div className="absolute inset-0 w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-gradient-to-br from-cinehub-accent/10 via-slate-400/10 to-cinehub-accent/15 animate-pulse -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2" />

                <Button
                  aria-label="View featured title details"
                  onClick={() =>
                    router.push(
                      `/${activeTab === "movies" ? "movie" : "tv"}/${item.id}`
                    )
                  }
                  className="relative w-12 h-12 sm:w-14 sm:h-14 bg-gradient-to-br from-slate-700 via-cinehub-accent to-slate-800 hover:from-cinehub-accent hover:via-slate-600 hover:to-cinehub-accent-hover text-white rounded-full transition-all duration-400 hover:scale-110 cursor-pointer shadow-xl backdrop-blur-sm overflow-hidden group/btn border border-slate-300/20 hover:border-cinehub-accent/50"
                >
                  {/* Dual Color Inner Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-br from-cinehub-accent/30 via-slate-600/20 to-cinehub-accent-hover/30 rounded-full transition-opacity duration-400 group-hover/btn:opacity-80" />

                  {/* Refined Shimmer */}
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent translate-x-[-100%] group-hover/btn:translate-x-[100%] transition-transform duration-800 rounded-full" />

                  {/* Play Icon - Cleaner Animation */}
                  <div className="relative flex items-center justify-center">
                    <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current transition-all duration-400 group-hover/btn:scale-115 group-hover/btn:translate-x-0.5 drop-shadow-md" />
                  </div>

                  {/* Dual Color Glow */}
                  <div className="absolute inset-0 rounded-full bg-gradient-to-br from-cinehub-accent/30 via-slate-400/20 to-cinehub-accent-hover/30 blur-lg scale-0 group-hover/btn:scale-125 transition-all duration-400" />

                  {/* Subtle Inner Light */}
                  <div className="absolute inset-1 rounded-full bg-gradient-to-br from-cinehub-accent/15 via-slate-300/10 to-cinehub-accent/20 scale-0 group-hover/btn:scale-100 transition-all duration-300" />

                  {/* Clean Border Effect */}
                  <div className="absolute inset-0 rounded-full border border-cinehub-accent/30 scale-100 group-hover/btn:scale-110 opacity-0 group-hover/btn:opacity-100 transition-all duration-400" />
                </Button>

                {/* Minimal Floating Dots */}
                <div className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-400">
                  <div
                    className="absolute w-0.5 h-0.5 bg-cinehub-accent rounded-full animate-ping"
                    style={{ top: "25%", left: "75%", animationDelay: "0s" }}
                  />
                  <div
                    className="absolute w-0.5 h-0.5 bg-slate-300 rounded-full animate-ping"
                    style={{ top: "75%", left: "25%", animationDelay: "0.7s" }}
                  />
                </div>
              </div>

              {/* Content */}
              <div className="relative z-10 h-full flex items-end">
                <motion.div
                  variants={contentVariants}
                  initial={false}
                  animate={reduceMotion || index === currentIndex ? "visible" : "hidden"}
                  exit="hidden"
                  className={`w-full ${webHeroContent}`}
                >
                  <div className="max-w-xl">
                    {/* Title */}
                    <motion.div
                      className="mb-3 sm:mb-4"
                    >
                      <h1 className="text-balance text-2xl font-bold leading-tight tracking-tight text-white drop-shadow-lg sm:text-3xl lg:text-4xl 2xl:text-[2.75rem]">
                        {activeTab === "movies"
                          ? (item as TMDBMovie).title
                          : (item as TMDBTVShow).name}
                      </h1>
                    </motion.div>

                    {/* Metadata Row */}
                    <motion.div
                      className="flex flex-wrap items-center gap-2 sm:gap-3 lg:gap-4 mb-3 sm:mb-4"
                    >
                      {/*  Rating */}
                      <motion.div
                        className="flex items-center gap-1.5 sm:gap-2 bg-gradient-to-r from-warning/20 via-warning/10 to-warning/20 backdrop-blur-sm px-2 py-1 sm:px-3 sm:py-1.5 rounded-full border border-warning/30 transition-colors duration-300 group"
                      >
                        <Star className="w-3 h-3 sm:w-4 sm:h-4 text-warning fill-current" />
                        <span className="text-white font-semibold text-xs sm:text-sm lg:text-base">
                          {item.vote_average.toFixed(1)}
                        </span>
                      </motion.div>

                      {/*  Release Date */}
                      <motion.div
                        className="flex items-center gap-1.5 sm:gap-2 bg-gradient-to-r from-cinehub-accent/20 via-cinehub-accent/10 to-cinehub-accent/20 backdrop-blur-sm px-2 py-1 sm:px-3 sm:py-1.5 rounded-full border border-cinehub-accent/30 transition-colors duration-300 group"
                      >
                        <Calendar className="w-3 h-3 sm:w-4 sm:h-4 text-cinehub-accent" />
                        <span className="text-white font-medium text-xs sm:text-sm">
                          {formatDate(
                            activeTab === "movies"
                              ? (item as TMDBMovie).release_date
                              : (item as TMDBTVShow).first_air_date
                          )}
                        </span>
                      </motion.div>

                      {/*  Runtime */}
                      <motion.div
                        className="flex items-center gap-1.5 sm:gap-2 bg-gradient-to-r from-slate-600/20 via-slate-500/10 to-slate-600/20 backdrop-blur-sm px-2 py-1 sm:px-3 sm:py-1.5 rounded-full border border-slate-400/30 transition-colors duration-300 group"
                      >
                        <Clock className="w-3 h-3 sm:w-4 sm:h-4 text-slate-300" />
                        <span className="text-white font-medium text-xs sm:text-sm">
                          {activeTab === "movies"
                            ? `${
                                (currentItemDetails as TMDBMovieDetails)
                                  ?.runtime || 0
                              } min`
                            : (() => {
                                const tvDetails =
                                  currentItemDetails as TMDBTVDetails;
                                const episodeRuntime =
                                  tvDetails?.episode_run_time;

                                if (!tvDetails) {
                                  return "...";
                                }

                                if (
                                  episodeRuntime &&
                                  episodeRuntime.length > 0 &&
                                  episodeRuntime[0] > 0
                                ) {
                                  return `${episodeRuntime[0]} min/ep`;
                                }

                                if (
                                  tvDetails.last_episode_to_air?.runtime &&
                                  tvDetails.last_episode_to_air.runtime > 0
                                ) {
                                  return `${tvDetails.last_episode_to_air.runtime} min/ep`;
                                }

                                const genres = tvDetails.genres || [];
                                const isAnimation = genres.some((g) =>
                                  g.name.toLowerCase().includes("animation")
                                );
                                const isComedy = genres.some((g) =>
                                  g.name.toLowerCase().includes("comedy")
                                );
                                const isDrama = genres.some((g) =>
                                  g.name.toLowerCase().includes("drama")
                                );

                                if (isAnimation) return "~25 min/ep";
                                if (isComedy) return "~30 min/ep";
                                if (isDrama) return "~45 min/ep";

                                return "~40 min/ep";
                              })()}
                        </span>
                      </motion.div>

                      {/*  Genres */}
                      {getGenreNames(item.genre_ids).map((genre, index) => (
                        <motion.span
                          key={index}
                          className="px-2 py-1 sm:px-3 sm:py-1.5 bg-gradient-to-r from-bg-card/40 via-bg-card/20 to-bg-card/40 backdrop-blur-sm border border-border rounded-full text-white font-medium text-xs transition-colors duration-300"
                        >
                          {genre}
                        </motion.span>
                      ))}
                    </motion.div>

                    {/* Description Container */}
                    <motion.div
                      className="hidden sm:block"
                    >
                      <p className="line-clamp-3 max-w-prose text-sm leading-relaxed text-slate-200 md:text-base">{item.overview}</p>
                    </motion.div>
                  </div>
                </motion.div>
              </div>
            </div>
          ))}
        </div>
        {mobile && items.length === 0 && (
          <div className="cine-mobile-hero-loading">
            <MobileSkeleton variant="frame" label="Loading featured titles" />
          </div>
        )}
      </div>

      {mobile ? (
        <div className="cine-mobile-hero-arrows" role="group" aria-label="Browse featured titles">
          <button type="button" aria-label="Previous featured title" onClick={scrollPrev} disabled={items.length < 2}>
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Next featured title" onClick={scrollNext} disabled={items.length < 2}>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={activeTab === "movies" ? "Random movie category" : "Random TV show category"}
            onClick={activeTab === "movies" ? randomizeMovieCategory : randomizeTVCategory}
          >
            <Shuffle size={16} aria-hidden="true" />
          </button>
        </div>
      ) : <div className={`absolute left-3 z-20 flex gap-2 sm:left-4 sm:gap-3 lg:left-6 ${webHeroControls}`}>
        <motion.button
          aria-label="Previous featured title"
          onClick={scrollPrev}
          className="relative bg-gradient-to-br from-bg-card/40 via-bg-card/30 to-bg-card/40 backdrop-blur-md border border-border/50 hover:border-cinehub-accent/60 text-white hover:text-cinehub-accent grid size-11 place-items-center rounded-full transition-all duration-300 hover:shadow-xl cursor-pointer group overflow-hidden sm:size-auto sm:p-2.5"
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
        >
          {/* Inner glow */}
          <div className="absolute inset-0 bg-gradient-to-br from-cinehub-accent/0 to-cinehub-accent/20 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

          <ChevronLeft className="relative w-3 h-3 sm:w-4 sm:h-4 transition-all duration-300 group-hover:-translate-x-0.5 group-hover:drop-shadow-lg" />

          {/* Ripple effect */}
          <div className="absolute inset-0 bg-cinehub-accent/20 rounded-full scale-0 group-hover:scale-100 transition-transform duration-500 opacity-50" />
        </motion.button>

        <motion.button
          aria-label="Next featured title"
          onClick={scrollNext}
          className="relative bg-gradient-to-br from-bg-card/40 via-bg-card/30 to-bg-card/40 backdrop-blur-md border border-border/50 hover:border-cinehub-accent/60 text-white hover:text-cinehub-accent grid size-11 place-items-center rounded-full transition-all duration-300 hover:shadow-xl cursor-pointer group overflow-hidden sm:size-auto sm:p-2.5"
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
        >
          {/* Inner glow */}
          <div className="absolute inset-0 bg-gradient-to-br from-cinehub-accent/0 to-cinehub-accent/20 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

          <ChevronRight className="relative w-3 h-3 sm:w-4 sm:h-4 transition-all duration-300 group-hover:translate-x-0.5 group-hover:drop-shadow-lg" />

          {/* Ripple effect */}
          <div className="absolute inset-0 bg-cinehub-accent/20 rounded-full scale-0 group-hover:scale-100 transition-transform duration-500 opacity-50" />
        </motion.button>

        {/* Random Category Button - Show for both tabs */}
        <motion.button
          onClick={() => {
            if (activeTab === "movies") {
              randomizeMovieCategory();
            } else {
              randomizeTVCategory();
            }
          }}
          className="relative bg-gradient-to-br from-bg-card/40 via-bg-card/30 to-bg-card/40 backdrop-blur-md border border-border/50 hover:border-cinehub-accent/60 text-white hover:text-cinehub-accent grid size-11 place-items-center rounded-full transition-all duration-300 hover:shadow-xl cursor-pointer group overflow-hidden sm:size-auto sm:p-2.5"
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          title={`Random ${
            activeTab === "movies" ? "Movie" : "TV Show"
          } Category`}
        >
          {/* Inner glow */}
          <div className="absolute inset-0 bg-gradient-to-br from-cinehub-accent/0 to-cinehub-accent/20 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

          <svg
            className="relative w-3 h-3 sm:w-4 sm:h-4 transition-all duration-300 group-hover:rotate-180 group-hover:drop-shadow-lg"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fillRule="evenodd"
              d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z"
              clipRule="evenodd"
            />
          </svg>

          {/* Ripple effect */}
          <div className="absolute inset-0 bg-cinehub-accent/20 rounded-full scale-0 group-hover:scale-100 transition-transform duration-500 opacity-50" />
        </motion.button>
      </div>}

      {/* Tab Buttons */}
      <div className={mobile ? "cine-mobile-hero-tabs" : webHeroTabs}>
        <Button
          variant={activeTab === "movies" ? "default" : "outline"}
          aria-pressed={mobile ? activeTab === "movies" : undefined}
          onClick={() => {
            setActiveTab("movies");
            emblaApi?.scrollTo(0, true);
          }}
          className={`min-h-11 px-2.5 py-1.5 sm:min-h-0 sm:px-4 sm:py-2 rounded-full font-medium text-xs sm:text-sm transition-all duration-300 backdrop-blur-sm hover:scale-105 cursor-pointer ${
            activeTab === "movies"
              ? "bg-cinehub-accent text-bg-main hover:bg-cinehub-accent-hover"
              : "bg-bg-card/30 border border-border text-text-main hover:bg-bg-card/50 hover:border-cinehub-accent hover:text-cinehub-accent"
          }`}
        >
          Movies
        </Button>
        <Button
          variant={activeTab === "tv" ? "default" : "outline"}
          aria-pressed={mobile ? activeTab === "tv" : undefined}
          onClick={() => {
            setActiveTab("tv");
            emblaApi?.scrollTo(0, true);
          }}
          className={`min-h-11 px-2.5 py-1.5 sm:min-h-0 sm:px-4 sm:py-2 rounded-full font-medium text-xs sm:text-sm transition-all duration-300 backdrop-blur-sm hover:scale-105 cursor-pointer ${
            activeTab === "tv"
              ? "bg-cinehub-accent text-bg-main hover:bg-cinehub-accent-hover"
              : "bg-bg-card/30 border border-border text-text-main hover:bg-bg-card/50 hover:border-cinehub-accent hover:text-cinehub-accent"
          }`}
        >
          TV Shows
        </Button>
      </div>

      <div
        role="group"
        aria-label="Featured titles"
        className={`grid py-1 ${mobile
          ? "grid-cols-10 gap-1 px-[max(.5rem,env(safe-area-inset-left),env(safe-area-inset-right))] min-[420px]:gap-1.5"
          : "mx-auto max-w-4xl grid-cols-3 gap-3 px-4 min-[416px]:grid-cols-4 sm:grid-cols-5 sm:px-6 xl:absolute xl:inset-x-0 xl:bottom-8 xl:z-20 xl:max-w-[94rem] xl:grid-cols-10 xl:px-12"
        }`}
      >
        {items.map((item, index) => {
          const title = "title" in item ? item.title : item.name;
          const imagePath = item.backdrop_path || item.poster_path;
          const selected = index === currentIndex;

          return (
            <button
              key={item.id}
              type="button"
              title={title}
              aria-label={title}
              aria-current={selected ? "true" : undefined}
              onClick={() => emblaApi?.scrollTo(index, true)}
              className={`relative grid w-full min-w-0 cursor-pointer place-items-center overflow-hidden bg-bg-card text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinehub-accent ${mobile ? "aspect-[4/3] min-h-6 rounded-sm border" : "aspect-video rounded-md border-2"} ${
                selected ? "border-cinehub-accent" : "border-white/20 opacity-80 hover:border-white/70 hover:opacity-100"
              }`}
            >
              {imagePath ? (
                <Image
                  src={getImageUrl(imagePath, item.backdrop_path ? "w300" : "w342")}
                  alt=""
                  fill
                  sizes={mobile ? "(min-width: 720px) 66px, 10vw" : "(min-width: 1280px) 130px, (min-width: 896px) 160px, (min-width: 640px) 20vw, (min-width: 416px) 25vw, 33vw"}
                  className="object-cover"
                />
              ) : (
                <span className="line-clamp-1 px-1 text-[10px]">{title}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className={`home-hero relative isolate w-full overflow-hidden ${mobile ? "cine-mobile-hero" : ""}`}>
      <div aria-hidden="true" className="home-hero-backdrop pointer-events-none absolute inset-0 overflow-hidden">
        <AnimatePresence initial={false}>
          {backdrop && (
            <motion.div
              key={backdrop}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0, delay: reduceMotion ? 0 : 0.3 } }}
              transition={{ duration: reduceMotion ? 0 : 0.3, ease: "easeInOut" }}
              className="absolute inset-0"
            >
              <Image
                src={getImageUrl(backdrop, mobile ? "w780" : "original")}
                alt=""
                fill
                priority={currentIndex === 0}
                loading="eager"
                onLoad={mobile ? undefined : (event) => onBackdropLoad?.(event.currentTarget)}
                sizes={mobile ? "(max-width: 720px) 100vw, 720px" : "100vw"}
                className="object-cover object-top"
              />
            </motion.div>
          )}
        </AnimatePresence>
        {mobile ? (
          <>
            <div className="absolute inset-0 bg-gradient-to-t from-bg-main via-bg-main/75 via-40% to-bg-main/20" />
            <div className="absolute inset-0 bg-gradient-to-r from-bg-main/45 via-transparent to-transparent" />
          </>
        ) : <div className="absolute inset-0" style={{ backgroundImage: webHeroShade }} />}
      </div>
      {carousel}
      {children && <div className="relative">{children}</div>}
    </div>
  );
};

export default HeroSection;
