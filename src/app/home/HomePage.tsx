"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Tv,
  Film,
  Star,
  PlayCircle,
  Sparkles,
  Flame,
  Trophy,
  Clock3,
  Search,
  ChevronRight,
} from "lucide-react";
import {
  Header,
  Footer,
  PopularMovies,
  TopRatedMovies,
  NowPlayingMovies,
  UpcomingMovies,
  PopularTVShows,
  TopRatedTVShows,
  OnTheAirTVShows,
  HotTVShows,
  withLazyLoading,
  MovieCard,
} from "@/components/lazy";
import CatalogBackdrop, { catalogBackdropScope } from "@/components/sections/CatalogBackdrop";
import { useCatalogBackdrops } from "@/hooks/useCatalogBackdrops";
import ContinueWatching from "@/components/sections/ContinueWatching";
import HeroSection, { type WebHeroSeed } from "@/components/sections/HeroSection";
import VietnameseFilmBanner from "@/components/sections/VietnameseFilmBanner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import BackToTop from "@/components/common/BackToTop";
import Loading from "@/components/common/Loading";
import Link, { useMobileLayout } from "@/components/mobile/MobileNavigation";
import MobileContinueWatching from "@/components/mobile/MobileContinueWatching";
import { Recommendations } from "@/components/common/Recommendations";

// Wrap components with lazy loading
const LazyHeader = withLazyLoading(Header, "Loading header...");
const LazyFooter = withLazyLoading(Footer, "Loading footer...");
const LazyRecommendations = withLazyLoading(
  Recommendations,
  "Loading recommendations..."
);
const LazyPopularMovies = withLazyLoading(
  PopularMovies,
  "Loading popular movies..."
);
const LazyTopRatedMovies = withLazyLoading(
  TopRatedMovies,
  "Loading top rated movies..."
);
const LazyNowPlayingMovies = withLazyLoading(
  NowPlayingMovies,
  "Loading now playing movies..."
);
const LazyUpcomingMovies = withLazyLoading(
  UpcomingMovies,
  "Loading upcoming movies..."
);
const LazyPopularTVShows = withLazyLoading(
  PopularTVShows,
  "Loading popular TV shows..."
);
const LazyTopRatedTVShows = withLazyLoading(
  TopRatedTVShows,
  "Loading top rated TV shows..."
);
const LazyOnTheAirTVShows = withLazyLoading(
  OnTheAirTVShows,
  "Loading on the air TV shows..."
);
const LazyHotTVShows = withLazyLoading(
  HotTVShows,
  "Loading hot TV shows..."
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30, // 30 minutes
    },
  },
});

const PageBackdrop = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    <div className="absolute left-10 top-20 h-32 w-32 rounded-full bg-[#4FD1C5]/8 blur-3xl" />
    <div className="absolute right-20 top-40 h-24 w-24 rounded-full bg-[#63B3ED]/8 blur-2xl" />
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,#4FD1C5_1px,transparent_0)] bg-[length:50px_50px] opacity-[0.03]" />
  </div>
);

const SectionDivider = ({ className = "my-12 sm:my-16" }: { className?: string }) => (
  <div aria-hidden="true" className={"home-section-divider mx-auto flex w-full max-w-3xl items-center " + className}>
    <span className="h-px flex-1 bg-gradient-to-r from-transparent to-teal-300/25" />
    <span className="flex items-center gap-2 rounded-full border border-teal-300/15 bg-[#0D1B2A] px-6 py-2">
      <span className="size-2 rounded-full bg-teal-300/65" />
      <span className="size-1.5 rounded-full bg-sky-300/60" />
      <span className="size-2 rounded-full bg-teal-300/65" />
    </span>
    <span className="h-px flex-1 bg-gradient-to-l from-transparent to-teal-300/25" />
  </div>
);

const SectionTitle = ({
  children,
  icon: Icon,
  subtitle,
  gradient = false,
}: {
  children: React.ReactNode;
  icon: React.ElementType;
  subtitle?: string;
  gradient?: boolean;
}) => (
  <div className="home-section-title mb-12 group">
    <div className="flex items-center gap-6 md:gap-8 mb-4">
      <div className="relative flex-shrink-0">
        <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-[#4FD1C5] to-[#63B3ED] shadow-lg shadow-[#4FD1C5]/20 group-hover:shadow-[#4FD1C5]/40 transition-all duration-500 group-hover:scale-110">
          <Icon className="w-7 h-7 text-white drop-shadow-sm" />
        </div>
        <div className="absolute -inset-2 bg-gradient-to-r from-[#4FD1C5] to-[#63B3ED] rounded-2xl blur opacity-20 group-hover:opacity-40 transition-all duration-500"></div>
        {/* Floating ring effect */}
        <div className="absolute -inset-4 border border-[#4FD1C5]/10 rounded-2xl animate-pulse"></div>
      </div>
      <div className="flex-1 min-w-0">
        <h2
          className={`text-3xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight ${
            gradient
              ? "bg-gradient-to-r from-[#4FD1C5] via-[#63B3ED] to-[#4FD1C5] bg-clip-text text-transparent"
              : "text-white drop-shadow-sm group-hover:text-[#4FD1C5]"
          } transition-all duration-500`}
        >
          {children}
        </h2>
        {subtitle && (
          <p className="text-[#9aafc3] text-sm sm:text-base mt-2 font-medium tracking-wide opacity-80 group-hover:opacity-100 transition-opacity duration-300">
            {subtitle}
          </p>
        )}
      </div>
    </div>
    <div className="relative">
      <div className="h-1.5 w-24 sm:w-32 bg-gradient-to-r from-[#4FD1C5] via-[#63B3ED] to-[#4FD1C5] rounded-full group-hover:w-36 sm:group-hover:w-40 transition-all duration-700 shadow-lg shadow-[#4FD1C5]/30" />
      <div className="absolute top-0 left-0 h-1.5 w-12 sm:w-16 bg-gradient-to-r from-white/60 to-transparent rounded-full animate-pulse" />
      {/* Glow effect */}
      <div className="absolute -inset-1 bg-gradient-to-r from-[#4FD1C5]/20 to-[#63B3ED]/20 rounded-full blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
    </div>
  </div>
);

const ToggleButton = ({
  active,
  onClick,
  icon: Icon,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ElementType;
  label: string;
  count?: string;
}) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`group relative flex items-center gap-3 sm:gap-4 px-4 sm:px-6 lg:px-8 py-4 sm:py-5 rounded-2xl transition-all duration-500 cursor-pointer transform hover:scale-[1.03] min-w-[140px] sm:min-w-[160px] flex-1 sm:flex-initial overflow-hidden ${
      active
        ? "bg-gradient-to-br from-[#4FD1C5] to-[#38B2AC] text-white shadow-2xl shadow-[#4FD1C5]/30"
        : "bg-[#1B263B]/90 text-gray-300 hover:bg-[#2D3748]/90 hover:text-white border border-[#2D3748]/50 hover:border-[#4FD1C5]/40 backdrop-blur-md"
    }`}
  >
    {/* Animated background */}
    {active && (
      <div className="absolute inset-0 bg-gradient-to-r from-[#4FD1C5]/10 to-[#38B2AC]/10 animate-pulse" />
    )}

    {/* Icon container */}
    <div
      className={`home-catalog-icon relative flex items-center justify-center w-10 h-10 rounded-xl transition-all duration-500 ${
        active
          ? "bg-white/20 text-white shadow-lg"
          : "bg-[#4FD1C5]/15 text-[#4FD1C5] group-hover:bg-[#4FD1C5]/25 group-hover:scale-110"
      }`}
    >
      <Icon className="w-5 h-5 drop-shadow-sm" />
    </div>

    {/* Text content */}
    <div className="text-left flex-1 relative z-10 min-w-0">
      <div
        className={`font-bold text-base sm:text-lg leading-tight truncate ${
          active
            ? "text-white drop-shadow-sm"
            : "text-gray-200 group-hover:text-white"
        }`}
      >
        {label}
      </div>
      {count && (
        <div
          className={`text-xs sm:text-sm leading-tight mt-1 truncate ${
            active ? "text-white/90" : "text-gray-400 group-hover:text-gray-300"
          }`}
        >
          {count}
        </div>
      )}
    </div>

    {/* Hover glow effect */}
    <div className="absolute -inset-1 bg-gradient-to-r from-[#4FD1C5]/0 via-[#4FD1C5]/20 to-[#4FD1C5]/0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-sm" />

    {/* Active shimmer effect */}
    {active && (
      <div className="absolute inset-0 -skew-x-12 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" />
    )}
  </button>
);

// Update MovieCard usage to include prefetching
const MovieCardWithPrefetch = ({ movie }: { movie: any }) => {
  return (
    <Link
      href={`/movie/${movie.id}`}
      prefetch={true}
      className="block transform transition-all duration-300 hover:scale-105"
    >
      <MovieCard movie={movie} />
    </Link>
  );
};

const catalogShelves = {
  movies: [
    { title: "Trending Movies", icon: Flame, subtitle: "Discover what everyone's watching right now", List: LazyPopularMovies },
    { title: "Top Rated Movies", icon: Trophy, subtitle: "Critically acclaimed and audience favorites", List: LazyTopRatedMovies },
    { title: "Now Playing", icon: PlayCircle, subtitle: "Currently playing in theaters", List: LazyNowPlayingMovies },
    { title: "Upcoming Releases", icon: Clock3, subtitle: "Coming soon to theaters", List: LazyUpcomingMovies },
  ],
  tv: [
    { title: "Trending TV Shows", icon: Sparkles, subtitle: "Discover what everyone's watching right now", List: LazyPopularTVShows },
    { title: "Top Rated TV Shows", icon: Star, subtitle: "Critically acclaimed and audience favorites", List: LazyTopRatedTVShows },
    { title: "Hot TV Shows", icon: Flame, subtitle: "What's trending right now", List: LazyHotTVShows },
    { title: "On The Air TV Shows", icon: Star, subtitle: "Currently airing on TV", List: LazyOnTheAirTVShows },
  ],
};

function CatalogShelves({ activeSection }: { activeSection: "movies" | "tv" }) {
  const paths = useCatalogBackdrops(activeSection === "movies" ? "movie" : "tv");

  return catalogShelves[activeSection].map(({ title, icon, subtitle, List }, index) => (
    <React.Fragment key={title}>
      {index > 0 && <SectionDivider className="my-6 sm:my-9" />}
      <section className={catalogBackdropScope + " home-catalog-shelf relative isolate overflow-clip py-7 sm:py-12"}>
        <CatalogBackdrop path={paths[index]} />
        <div className="container mx-auto px-4">
          <SectionTitle icon={icon} subtitle={subtitle}>{title}</SectionTitle>
          <List />
        </div>
      </section>
      {activeSection === "movies" && index === 0 && (
        <>
          <SectionDivider className="my-6 sm:my-9" />
          <div className="container mx-auto px-4">
            <VietnameseFilmBanner />
          </div>
        </>
      )}
    </React.Fragment>
  ));
}

export default function HomePage({ initialHero }: { initialHero?: WebHeroSeed } = {}) {
  const mobile = useMobileLayout();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<"movies" | "tv">("movies");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const webHero = useRef<HTMLDivElement>(null);
  const [heroImage, setHeroImage] = useState<HTMLImageElement | null>(null);
  const [pastHero, setPastHero] = useState(false);
  const [canLoadBelowFold, setCanLoadBelowFold] = useState(false);

  useEffect(() => {
    const hero = webHero.current;
    if (!hero) return;

    const observer = new IntersectionObserver(([entry]) => {
      setPastHero(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, [mobile]);

  useEffect(() => {
    const fallbackTimer = window.setTimeout(() => {
      setCanLoadBelowFold(true);
    }, 2500);

    return () => window.clearTimeout(fallbackTimer);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <div
        className={`min-h-screen relative overflow-x-clip ${mobile ? "" : "grid grid-cols-1"}`}
        style={{ backgroundColor: "var(--bg-main)", color: "var(--text-main)" }}
      >
        <PageBackdrop />

        {!mobile && <LazyHeader
          appearance="home"
          transparent={!pastHero}
          heroImage={heroImage}
          onSidebarChange={(open: boolean) => setIsSidebarOpen(open)}
        />}
        {/*Mobile Sidebar */}
        {isMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setIsMenuOpen(false)}
            ></div>
            <div
              className="fixed left-0 top-0 h-full w-80 p-6 shadow-2xl border-r border-[#2D3748]/50"
              style={{ backgroundColor: "#1B263B" }}
            >
              <div className="space-y-6">
                <div className="border-b border-[#2D3748] pb-4">
                  <h2 className="text-2xl font-bold bg-gradient-to-r from-[#4FD1C5] to-[#63B3ED] bg-clip-text text-transparent">
                    CineHub Menu
                  </h2>
                  <p className="text-[#9aafc3] text-sm mt-1">
                    Explore movies & TV shows
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main
          className={`home-content relative z-10 transition-all duration-300 ${
            isSidebarOpen ? "ml-70" : ""
          } ${mobile ? "" : "col-start-1 row-start-1 min-w-0"}`}
        >
          <div ref={mobile ? undefined : webHero}>
            <HeroSection initialHero={initialHero} onReady={() => setCanLoadBelowFold(true)} onBackdropLoad={setHeroImage}>
              {mobile ? (
                <div className="home-intro container mx-auto">
                  <Link href="/search" className="cine-mobile-search-link">
                    <Search size={19} aria-hidden="true" />
                    <span>Search movies, TV shows, actors</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                  <MobileContinueWatching />
                  <div className="h-3" aria-hidden="true" />
                </div>
              ) : (
                <div className="container mx-auto px-4 pt-8 pb-12 sm:pt-12 sm:pb-16">
                  {canLoadBelowFold && <ContinueWatching />}
                </div>
              )}
            </HeroSection>
          </div>

          <div className="container mx-auto px-4">
            {canLoadBelowFold && (
              <>
                <SectionDivider className="mt-0! mb-12 sm:mb-16" />

                {/* Recommendations Section */}
                <section className="home-recommendations mb-20">
                  <SectionTitle
                    icon={Star}
                    subtitle="Personalized picks from your watchlist and recent history"
                  >
                    Recommended for You
                  </SectionTitle>
                  <React.Suspense
                    fallback={
                      <Loading
                        message="Loading recommendations..."
                        showBackdrop={false}
                      />
                    }
                  >
                    <LazyRecommendations />
                  </React.Suspense>
                </section>

                <SectionDivider />
              </>
            )}
          </div>

          {canLoadBelowFold && (
            <section
              id="catalog"
              aria-label="Browse movies and TV shows"
              className="scroll-mt-24 pb-8"
            >
              <div className="container mx-auto px-4">
                {/* Enhanced Section Toggle - Mobile Responsive */}
                <div className="home-catalog-controls flex flex-col lg:flex-row gap-4 lg:gap-8 mb-20 justify-center items-center px-2">
                  <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 lg:gap-6 w-full max-w-md lg:max-w-none">
                    <ToggleButton
                      active={activeSection === "movies"}
                      onClick={() => setActiveSection("movies")}
                      icon={Film}
                      label="Movies"
                      count="Latest blockbusters"
                    />
                    <ToggleButton
                      active={activeSection === "tv"}
                      onClick={() => setActiveSection("tv")}
                      icon={Tv}
                      label="TV Shows"
                      count="Trending series"
                    />
                  </div>
                </div>
              </div>
              <CatalogShelves activeSection={activeSection} />
            </section>
          )}
        </main>

        <LazyFooter isSidebarOpen={isSidebarOpen} />
        <BackToTop />
      </div>
    </QueryClientProvider>
  );
}
