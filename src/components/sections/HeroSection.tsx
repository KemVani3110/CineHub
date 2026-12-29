"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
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
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  fetchMovies,
  fetchTVShows,
  fetchTrendingMovies,
  fetchTrendingTVShows,
  getImageUrl,
  fetchGenres,
  fetchTitleLogo,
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
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform, type MotionStyle } from "framer-motion";
import useEmblaCarousel from "embla-carousel-react";
import { Button } from "@/components/ui/button";
import { isFutureDate } from "@/lib/trailer-utils";
import { MobileSkeleton } from "@/components/mobile/MobileSkeleton";
import { getHeroLogoEdge, webHeroShade } from "@/lib/hero-backdrop";

const MAX_ITEMS = 10;
const webHeroHeight = "h-[clamp(26rem,58svh,38rem)] sm:h-[clamp(31rem,65svh,42rem)] xl:h-[clamp(41rem,84svh,57rem)]";
const webHeroControls = "top-24 md:top-30";
const webHeroTabs = "mx-auto flex max-w-4xl flex-wrap gap-2 px-4 pb-2 sm:gap-3 sm:px-6 xl:absolute xl:inset-x-0 xl:bottom-32 xl:z-20 xl:max-w-[94rem] xl:px-12 xl:pb-0";
const webHeroContent = "p-4 sm:p-6 md:px-8 lg:px-12 xl:pb-46 2xl:px-16";
const heroLogoSizes = "(min-width: 1024px) 384px, 288px";

function heroLogoUrl(path: string) {
  return getImageUrl(path, path.endsWith(".svg") ? "original" : "w500");
}

interface HeroSectionProps {
  initialHero?: WebHeroSeed;
  onReady?: () => void;
  onBackdropLoad?: (image: HTMLImageElement | null) => void;
  children?: React.ReactNode;
}

export type WebHeroSeed = {
  movies: TMDBResponse<TMDBMovie>;
  tv: TMDBResponse<TMDBTVShow>;
  movieLogo?: string | null;
  tvLogo?: string | null;
};

const webBackdropDuration = 0.48;
// A landscape backdrop covering a tall hero needs more pixels than the viewport width.
const heroBackdropSizes = "(min-width: 1280px) max(100vw, 150svh), max(100vw, 180svh)";

type BackdropPreview = { path: string; opacity: number };
type HeroTouch = {
  id: number;
  x: number;
  y: number;
  startedAt: number;
  index: number;
  axis?: "horizontal" | "vertical";
};

function heroBackdropPath(item: TMDBMovie | TMDBTVShow | undefined, mobile: boolean) {
  return item?.backdrop_path || (mobile ? item?.poster_path : null);
}

function WebHeroParallax({ heroRef, children }: {
  heroRef: React.RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
}) {
  const { scrollYProgress } = useScroll({
    target: heroRef,
    layoutEffect: false,
    offset: ["start start", "end start"],
  });
  const backdropY = useTransform(scrollYProgress, [0, 1], ["0px", "32px"]);

  return (
    <motion.div
      className="absolute inset-0 motion-safe:lg:-top-8 motion-safe:lg:[translate:0_var(--home-hero-parallax-y)]"
      style={{ "--home-hero-parallax-y": backdropY } as MotionStyle}
    >
      {children}
    </motion.div>
  );
}

function HeroBackdrop({
  heroRef,
  backdrop: requestedBackdrop,
  initialBackdrop,
  fallbackBackdrop,
  preloadBackdrop,
  preview,
  ready,
  mobile,
  reduceMotion,
  onBackdropLoad,
  onPresented,
}: {
  heroRef: React.RefObject<HTMLDivElement | null>;
  backdrop: string | null | undefined;
  initialBackdrop?: string | null;
  fallbackBackdrop?: string | null;
  preloadBackdrop?: string | null;
  preview: BackdropPreview | null;
  ready: boolean;
  mobile: boolean;
  reduceMotion: boolean | null;
  onBackdropLoad?: (image: HTMLImageElement | null) => void;
  onPresented: () => void;
}) {
  const [visible, setVisible] = useState<string | null>(initialBackdrop ?? null);
  const [failedBackdrop, setFailedBackdrop] = useState<string | null>(null);
  const [failedMobileBackdrops, setFailedMobileBackdrops] = useState<Set<string>>(() => new Set());
  const canUsePoster = mobile && fallbackBackdrop && fallbackBackdrop !== requestedBackdrop;
  const backdrop = canUsePoster && requestedBackdrop && failedMobileBackdrops.has(requestedBackdrop)
    ? fallbackBackdrop
    : requestedBackdrop;
  const incomingImage = useRef<HTMLImageElement>(null);
  const reportedImage = useRef<HTMLImageElement | null>(null);
  const duration = reduceMotion ? 0 : webBackdropDuration;
  const layers = [...new Set([visible, preview?.path, backdrop, preloadBackdrop])].filter(
    (path): path is string => Boolean(path),
  );

  const reveal = useCallback((image: HTMLImageElement) => {
    if (!ready || !backdrop || !image.naturalWidth) return;
    if (backdrop !== visible) setVisible(backdrop);
    if (onBackdropLoad && reportedImage.current !== image) {
      reportedImage.current = image;
      onBackdropLoad(image);
    }
  }, [backdrop, onBackdropLoad, ready, visible]);

  useEffect(() => {
    if (!backdrop) {
      setVisible(null);
      onBackdropLoad?.(null);
      return;
    }
    const image = incomingImage.current;
    if (image?.complete) reveal(image);
  }, [backdrop, onBackdropLoad, reveal]);

  useEffect(() => {
    if (ready && (!backdrop || visible === backdrop || failedBackdrop === backdrop)) onPresented();
  }, [backdrop, failedBackdrop, onPresented, ready, visible]);

  const images = (
    <AnimatePresence initial={false}>
      {layers.map((path) => {
        const showing = path === visible;
        const incoming = path === backdrop;
        const previewing = path === preview?.path && !showing;

        return (
          <motion.div
            key={path}
            initial={{ opacity: 0 }}
            animate={{ opacity: showing ? 1 : previewing ? preview.opacity : 0 }}
            exit={{ opacity: showing ? 1 : 0, transition: { duration: showing ? 0 : Math.min(duration, 0.18), delay: showing ? duration : 0 } }}
            transition={{ duration: previewing ? 0 : duration, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
          >
            <Image
              ref={incoming ? incomingImage : undefined}
              src={getImageUrl(path, "original")}
              alt=""
              fill
              loading="eager"
              fetchPriority={!incoming && !previewing ? "low" : visible ? "auto" : "high"}
              onLoad={incoming ? (event) => reveal(event.currentTarget) : undefined}
              onError={incoming ? () => {
                if (canUsePoster && path === requestedBackdrop) {
                  setFailedMobileBackdrops((previous) => new Set(previous).add(path));
                  return;
                }
                setFailedBackdrop(path);
                setVisible(null);
                onBackdropLoad?.(null);
              } : undefined}
              sizes={heroBackdropSizes}
              quality={85}
              className="object-cover object-top"
            />
          </motion.div>
        );
      })}
    </AnimatePresence>
  );

  return (
    <>
      {mobile ? images : <WebHeroParallax heroRef={heroRef}>{images}</WebHeroParallax>}
      {mobile ? (
        <>
          <div className="absolute inset-0 bg-gradient-to-t from-bg-main via-bg-main/75 via-40% to-bg-main/20" />
          <div className="absolute inset-0 bg-gradient-to-r from-bg-main/45 via-transparent to-transparent" />
        </>
      ) : <div className="absolute inset-0" style={{ backgroundImage: webHeroShade }} />}
    </>
  );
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

const HeroSection = ({ initialHero, onReady, onBackdropLoad, children }: HeroSectionProps) => {
  const heroRef = useRef<HTMLDivElement>(null);
  const mobile = useMobileLayout();
  const initialItem = initialHero?.movies.results?.[0];
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const carouselRef = useRef<HTMLDivElement>(null);
  const mobileRailRef = useRef<HTMLDivElement>(null);
  const dragStartIndex = useRef<number | null>(null);
  const heroTouch = useRef<HeroTouch | null>(null);
  const ignoreTouchClickUntil = useRef(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [presentedSlide, setPresentedSlide] = useState<{ item: TMDBMovie | TMDBTVShow; logo: string | null } | undefined>(() =>
    initialItem && initialHero?.movieLogo !== undefined
      ? { item: initialItem, logo: initialHero.movieLogo }
      : undefined,
  );
  const [preview, setPreview] = useState<BackdropPreview | null>(null);
  const [logoLoads, setLogoLoads] = useState<Record<string, ReturnType<typeof getHeroLogoEdge> | false>>({});
  const [logoWaitExpired, setLogoWaitExpired] = useState<string>();
  const [activeTab, setActiveTab] = useState<"movies" | "tv">("movies");
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    duration: mobile ? 25 : 34,
    watchDrag: mobile ? (_api, event) => event.type === "mousedown" : true,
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
    initialData: selectedMovieCategory.key === "popular" && initialItem ? initialHero?.movies : undefined,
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
    initialData: selectedTVCategory.key === "popular" && initialHero?.tv.results?.length ? initialHero.tv : undefined,
    staleTime: 1000 * 60 * 5,
  });

  const results = activeTab === "movies" ? moviesData?.results : tvData?.results;
  const items = useMemo(() => results?.slice(0, MAX_ITEMS) ?? [], [results]);

  const currentItem = items?.[currentIndex];
  const displayItem = mobile ? currentItem : presentedSlide?.item;
  const mobileSlideLoading = mobile && !currentItem;
  const hideMobileSkeleton = mobileSlideLoading && Boolean(presentedSlide);
  const initialWebTitle = !mobile && Boolean(initialItem && displayItem === initialItem);
  const displayTab = displayItem && "title" in displayItem ? "movies" : "tv";
  const displayTitle = displayItem && ("title" in displayItem ? displayItem.title : displayItem.name);
  const backdrop = heroBackdropPath(currentItem, mobile);
  const isUsingPlaceholder =
    activeTab === "movies" && Boolean(isMoviesPlaceholder);

  const logoKey = currentItem && `${"title" in currentItem ? "movie" : "tv"}:${currentItem.id}`;
  const logoCandidates = !currentItem ? [] : [...new Set([
    currentItem,
    items[(currentIndex + 1) % items.length],
    items[(currentIndex - 1 + items.length) % items.length],
  ])];
  const logoQueries = useQueries({
    queries: logoCandidates.map((item) => {
      const type = "title" in item ? "movie" : "tv";
      return {
        queryKey: ["hero-title-logo", type, item.id],
        queryFn: () => fetchTitleLogo(type, item.id),
        initialData: type === "movie" && item.id === initialItem?.id
          ? initialHero?.movieLogo
          : type === "tv" && item.id === initialHero?.tv.results?.[0]?.id
            ? initialHero?.tvLogo
            : undefined,
        staleTime: 1000 * 60 * 30,
        retry: false,
      };
    }),
  });
  const selectedLogo = logoQueries[0];
  const pendingLogos = [...new Set([initialHero?.tvLogo, ...logoQueries.map((query) => query.data)])]
    .filter((path): path is string => typeof path === "string" && path !== presentedSlide?.logo && logoLoads[path] === undefined);
  const requestedLogo = selectedLogo?.data;
  const loadedLogo = requestedLogo && logoLoads[requestedLogo] ? requestedLogo : null;
  const logoPath = mobile ? loadedLogo : presentedSlide?.logo;
  let readyLogo: string | null | undefined;
  if (presentedSlide && presentedSlide.item === currentItem) {
    readyLogo = presentedSlide.logo;
  } else if (requestedLogo && logoLoads[requestedLogo] !== undefined) {
    readyLogo = logoLoads[requestedLogo] ? requestedLogo : null;
  } else if (requestedLogo === null || selectedLogo?.isError || (logoKey && logoKey === logoWaitExpired)) {
    readyLogo = null;
  }

  useEffect(() => {
    if (mobile || !logoKey || readyLogo !== undefined) return;
    const timer = window.setTimeout(() => setLogoWaitExpired(logoKey), 2400);
    return () => window.clearTimeout(timer);
  }, [logoKey, mobile, readyLogo]);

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
    queryKey: [displayTab, displayItem?.id, "details"],
    queryFn: () =>
      displayTab === "movies"
        ? fetchMovieDetails(displayItem?.id as number)
        : fetchTVShowDetails(displayItem?.id as number),
    enabled: !mobile && !!displayItem?.id && !isUsingPlaceholder,
  });

  const presentCurrentItem = useCallback(() => {
    if (!currentItem || (!mobile && readyLogo === undefined)) return;
    setPresentedSlide((previous) => previous?.item === currentItem ? previous : { item: currentItem, logo: mobile ? null : readyLogo ?? null });
    if (dragStartIndex.current === null) setPreview(null);
  }, [currentItem, mobile, readyLogo]);

  const scrollPrev = useCallback(() => {
    emblaApi?.scrollPrev(true);
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    emblaApi?.scrollNext(true);
  }, [emblaApi]);

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    if (!emblaApi || items.length < 2 || event.touches.length !== 1 || !touch) {
      cancelTouch();
      return;
    }
    const index = emblaApi.selectedScrollSnap();
    heroTouch.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY, startedAt: Date.now(), index };
    dragStartIndex.current = index;
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    const gesture = heroTouch.current;
    const touch = event.touches[0];
    if (!gesture || event.touches.length !== 1 || touch.identifier !== gesture.id) return;

    const dx = touch.clientX - gesture.x;
    const dy = touch.clientY - gesture.y;
    if (!gesture.axis && Math.max(Math.abs(dx), Math.abs(dy)) >= 8) {
      gesture.axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? "horizontal" : "vertical";
    }
    if (gesture.axis !== "horizontal" || reduceMotion) return;
    const step = dx < 0 ? 1 : -1;
    const path = heroBackdropPath(items[(gesture.index + step + items.length) % items.length], true);
    const opacity = Math.min(0.8, Math.round(Math.abs(dx) / event.currentTarget.clientWidth * 100) / 100);
    setPreview(path && opacity >= 0.02 ? { path, opacity } : null);
  };

  const cancelTouch = () => {
    if (!heroTouch.current) return;
    heroTouch.current = null;
    dragStartIndex.current = null;
    setPreview(null);
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const gesture = heroTouch.current;
    const touch = Array.from(event.changedTouches).find(({ identifier }) => identifier === gesture?.id);
    if (!gesture || !touch) return;
    if (items.length < 2) {
      cancelTouch();
      return;
    }

    const dx = touch.clientX - gesture.x;
    const dy = touch.clientY - gesture.y;
    const distance = Math.abs(dx);
    const threshold = Math.min(54, Math.max(32, event.currentTarget.clientWidth * 0.12));
    const quickSwipe = distance >= 24 && Date.now() - gesture.startedAt <= 180;
    const horizontal = gesture.axis === "horizontal" || (!gesture.axis && distance > Math.abs(dy) * 1.15);
    if (horizontal && distance >= 18) ignoreTouchClickUntil.current = Date.now() + 350;
    if (horizontal && (distance >= threshold || quickSwipe)) {
      heroTouch.current = null;
      dragStartIndex.current = null;
      const step = dx < 0 ? 1 : -1;
      const target = (gesture.index + step + items.length) % items.length;
      setPreview((previous) => previous?.path === heroBackdropPath(items[target], true) ? previous : null);
      emblaApi?.scrollTo(target, true);
    } else {
      cancelTouch();
    }
  };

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
    if (!emblaApi || reduceMotion || items.length < 2) return;

    const start = () => {
      dragStartIndex.current = emblaApi.selectedScrollSnap();
    };
    const move = () => {
      const index = dragStartIndex.current;
      if (index === null) return;
      const viewport = emblaApi.rootNode().getBoundingClientRect();
      const slide = emblaApi.slideNodes()[index]?.getBoundingClientRect();
      if (!slide || !viewport.width) return;

      const offset = (slide.left - viewport.left) / viewport.width;
      const step = offset < 0 ? 1 : -1;
      const path = heroBackdropPath(items[(index + step + items.length) % items.length], mobile);
      const opacity = Math.min(0.8, Math.round(Math.abs(offset) * 100) / 100);
      setPreview((previous) => {
        if (!path || opacity < 0.02) return null;
        return previous?.path === path && previous.opacity === opacity ? previous : { path, opacity };
      });
    };
    const stop = () => {
      const index = dragStartIndex.current;
      const selectedIndex = emblaApi.selectedScrollSnap();
      dragStartIndex.current = null;
      setPreview((previous) => previous && selectedIndex !== index && previous.path === heroBackdropPath(items[selectedIndex], mobile)
        ? previous
        : null);
    };

    emblaApi.on("pointerDown", start).on("scroll", move).on("pointerUp", stop);
    return () => {
      dragStartIndex.current = null;
      emblaApi.off("pointerDown", start).off("scroll", move).off("pointerUp", stop);
    };
  }, [emblaApi, items, mobile, reduceMotion]);

  useEffect(() => {
    if (mobile || !emblaApi || items.length < 2) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && dragStartIndex.current === null && !carouselRef.current?.querySelector(":focus-visible")) {
        scrollNext();
      }
    }, 8000);
    return () => window.clearInterval(timer);
  }, [currentIndex, emblaApi, items.length, mobile, scrollNext]);

  useEffect(() => {
    if (!mobile || !emblaApi || reduceMotion || items.length < 2 || !currentItem || presentedSlide?.item !== currentItem) return;
    const timer = window.setInterval(() => {
      const { top, bottom, height } = emblaApi.rootNode().getBoundingClientRect();
      const visibleHeight = Math.min(window.innerHeight, bottom) - Math.max(0, top);
      if (!document.hidden && visibleHeight >= height / 2 && dragStartIndex.current === null && !carouselRef.current?.querySelector(":focus-visible")) {
        scrollNext();
      }
    }, 8000);
    return () => window.clearInterval(timer);
  }, [currentItem, emblaApi, items.length, mobile, presentedSlide, reduceMotion, scrollNext]);

  useEffect(() => {
    if (currentItem && !isUsingPlaceholder) {
      onReady?.();
    }
  }, [currentItem, isUsingPlaceholder, onReady]);

  useEffect(() => {
    const rail = mobileRailRef.current;
    const selected = rail?.querySelector('button[aria-current="true"]');
    if (!rail || !selected) return;

    const area = rail.getBoundingClientRect();
    const thumbnail = selected.getBoundingClientRect();
    const offset = thumbnail.left < area.left
      ? thumbnail.left - area.left - 8
      : Math.max(0, thumbnail.right - area.right + 8);
    if (offset) rail.scrollBy({ left: offset, behavior: reduceMotion ? "instant" : "smooth" });
  }, [currentIndex, items, reduceMotion]);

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

  const getGenreNames = (genreIds: number[], tab = activeTab) => {
    const genres = tab === "movies" ? movieGenres : tvGenres;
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
    hidden: { opacity: 0, x: mobile ? -14 : -22, transition: { duration: 0 } },
    visible: {
      opacity: 1,
      x: 0,
      transition: {
        duration: reduceMotion ? 0 : 0.5,
        delay: reduceMotion || mobile ? 0 : 0.1,
        ease: "easeOut" as const,
      },
    },
  };

  const renderMobileSlide = (item: TMDBMovie | TMDBTVShow) => {
    const movie = "title" in item;
    const date = movie ? item.release_date : item.first_air_date;
    const detailHref = `/${movie ? "movie" : "tv"}/${item.id}`;
    const watchHref = movie ? `/watch-movie/${item.id}` : `/watch-tv/${item.id}/season/1/episode/1`;

    return (
      <article key={item.id} className="cine-mobile-hero-slide">
        <div className="cine-mobile-hero-copy">
          <div aria-hidden="true" className="relative h-16 w-full max-w-56">
            {logoPath && (
              <Image
                src={heroLogoUrl(logoPath)}
                alt=""
                fill
                sizes={heroLogoSizes}
                loading="eager"
                data-logo-edge={logoLoads[logoPath] || "mixed"}
                className="home-hero-logo object-contain object-left-bottom"
              />
            )}
          </div>
          <ul className="cine-mobile-hero-meta" aria-label="Title information">
            {item.vote_average > 0 && <li><Star size={14} className="fill-current text-warning" aria-hidden="true" />{item.vote_average.toFixed(1)}</li>}
            <li>{formatDate(date)}</li>
            {getGenreNames(item.genre_ids, movie ? "movies" : "tv").map((genre) => <li key={genre}>{genre}</li>)}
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
        </div>
      </article>
    );
  };

  const renderWebSlide = (item: TMDBMovie | TMDBTVShow) => (
    <div
      key={item.id}
      className="group absolute inset-0 overflow-hidden"
    >
      {/* Play Button */}
      <div className="home-hero-actions absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all duration-300">
        {/* Outer Ring - Subtle Breathing */}
        <div className="absolute inset-0 w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-gradient-to-br from-cinehub-accent/10 via-slate-400/10 to-cinehub-accent/15 animate-pulse -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2" />

        <Button
          aria-label="View featured title details"
          onClick={() =>
            router.push(
              `/${displayTab === "movies" ? "movie" : "tv"}/${item.id}`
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
          initial={initialWebTitle ? false : "hidden"}
          animate="visible"
          exit="hidden"
          className={`w-full ${webHeroContent}`}
        >
          <div className="max-w-xl">
            <div aria-hidden="true" className="mb-4 flex min-h-15 items-end sm:min-h-20 xl:min-h-28">
              {logoPath && logoLoads[logoPath] !== false ? (
                <div className="relative h-15 w-full max-w-72 sm:h-20 lg:max-w-96 xl:h-28">
                  <Image
                    src={heroLogoUrl(logoPath)}
                    alt=""
                    fill
                    sizes={heroLogoSizes}
                    priority={initialWebTitle}
                    loading={initialWebTitle ? undefined : "eager"}
                    data-logo-edge={logoLoads[logoPath] || "mixed"}
                    className="home-hero-logo object-contain object-left-bottom"
                    onLoad={(event) => {
                      if (logoLoads[logoPath] === undefined) {
                        const edge = getHeroLogoEdge(event.currentTarget);
                        setLogoLoads((previous) => ({ ...previous, [logoPath]: edge }));
                      }
                    }}
                    onError={() => setLogoLoads((previous) => ({ ...previous, [logoPath]: false }))}
                  />
                </div>
              ) : (
                <span className="text-balance text-2xl font-bold leading-tight tracking-tight text-white drop-shadow-lg sm:text-3xl lg:text-4xl 2xl:text-[2.75rem]">
                  {displayTitle}
                </span>
              )}
            </div>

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
                    displayTab === "movies"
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
                  {displayTab === "movies"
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
              {getGenreNames(item.genre_ids, displayTab).map((genre, index) => (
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
  );

  const carousel = (
    <div ref={carouselRef} className="relative">
      <div
        className={mobile ? "relative overflow-hidden touch-pan-y touch-pinch-zoom" : `embla relative overflow-hidden touch-pan-y ${webHeroHeight}`}
        ref={emblaRef}
        onTouchStart={mobile ? handleTouchStart : undefined}
        onTouchMove={mobile ? handleTouchMove : undefined}
        onTouchEnd={mobile ? handleTouchEnd : undefined}
        onTouchCancel={mobile ? cancelTouch : undefined}
        onClickCapture={mobile ? (event) => {
          if (Date.now() >= ignoreTouchClickUntil.current) return;
          event.preventDefault();
          event.stopPropagation();
        } : undefined}
      >
        {mobile ? (
          <>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex">
              {items.map((item) => <div key={item.id} className="min-w-0 flex-[0_0_100%]" />)}
            </div>
            {mobileSlideLoading ? (
              <div className={`cine-mobile-hero-slide ${hideMobileSkeleton ? "invisible" : ""}`}>
                <MobileSkeleton variant="hero" label="Loading featured title" />
              </div>
            ) : displayItem && renderMobileSlide(displayItem)}
          </>
        ) : (
          <>
            <div aria-hidden="true" className="embla__container pointer-events-none flex h-full">
              {items.map((item) => <div key={item.id} className="min-w-0 flex-[0_0_100%]" />)}
            </div>
            {displayItem && renderWebSlide(displayItem)}
          </>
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

      <div className={mobile ? "relative" : "pointer-events-none mx-auto max-w-4xl px-4 sm:px-6 xl:absolute xl:inset-x-0 xl:bottom-8 xl:z-20 xl:max-w-[94rem] xl:px-12"}>
        {mobileSlideLoading && (
          <div aria-hidden="true" className={`cine-mobile-skeleton-block mb-1 ml-auto mr-[var(--mobile-gutter)] h-4 w-28 ${hideMobileSkeleton ? "invisible" : ""}`} />
        )}
        {displayTitle && (
          <motion.h1
            key={displayTitle}
            variants={contentVariants}
            initial={mobile || initialWebTitle ? false : "hidden"}
            animate="visible"
            className={mobile
              ? "mb-1 px-[var(--mobile-gutter)] text-right text-sm font-semibold leading-snug text-white [text-shadow:0_1px_6px_var(--bg-main)]"
              : "mb-2 ml-auto max-w-xl text-right text-balance text-lg font-semibold leading-tight text-white [text-shadow:0_1px_6px_var(--bg-main)] sm:text-xl xl:text-2xl"}
          >
            {displayTitle}
          </motion.h1>
        )}
        <div
          role="group"
          aria-label="Featured titles"
          ref={mobile ? mobileRailRef : undefined}
          className={`grid py-1 ${mobile
            ? "grid-flow-col auto-cols-[clamp(3.25rem,17vw,4.25rem)] gap-2 overflow-x-auto overscroll-x-contain px-[max(.5rem,env(safe-area-inset-left),env(safe-area-inset-right))]"
            : "pointer-events-auto grid-cols-3 gap-3 min-[416px]:grid-cols-4 sm:grid-cols-5 xl:grid-cols-10"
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
          {mobile && !items.length && Array.from({ length: 6 }, (_, index) => (
            <div key={index} aria-hidden="true" className={`cine-mobile-skeleton-block aspect-[4/3] rounded-sm ${hideMobileSkeleton ? "invisible" : ""}`} />
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div ref={heroRef} className={`home-hero relative isolate w-full overflow-hidden ${mobile ? "cine-mobile-hero" : ""}`}>
      {pendingLogos.length > 0 && (
        <div aria-hidden="true" className="invisible pointer-events-none absolute inset-0">
          {pendingLogos.map((path) => (
            <Image
              key={path}
              src={heroLogoUrl(path)}
              alt=""
              fill
              sizes={heroLogoSizes}
              loading="eager"
              fetchPriority={path === requestedLogo ? "high" : "low"}
              onLoad={(event) => {
                const edge = getHeroLogoEdge(event.currentTarget);
                setLogoLoads((previous) => ({ ...previous, [path]: edge }));
              }}
              onError={() => setLogoLoads((previous) => ({ ...previous, [path]: false }))}
            />
          ))}
        </div>
      )}
      <div aria-hidden="true" className="home-hero-backdrop pointer-events-none absolute inset-0 overflow-hidden">
        <HeroBackdrop
          heroRef={heroRef}
          backdrop={backdrop}
          initialBackdrop={initialWebTitle ? initialItem?.backdrop_path : undefined}
          fallbackBackdrop={mobile ? currentItem?.poster_path : undefined}
          preloadBackdrop={mobile && items.length > 1 && !mobileSlideLoading
            ? heroBackdropPath(items[(currentIndex + 1) % items.length], true)
            : undefined}
          preview={preview}
          ready={mobile || readyLogo !== undefined}
          mobile={mobile}
          reduceMotion={reduceMotion}
          onBackdropLoad={mobile ? undefined : onBackdropLoad}
          onPresented={presentCurrentItem}
        />
      </div>
      {carousel}
      {children && <div className="relative">{children}</div>}
    </div>
  );
};

export default HeroSection;
