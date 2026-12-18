"use client";

import { useMobileLayout } from "@/components/mobile/MobileNavigation";
import { MobileSkeleton } from "@/components/mobile/MobileSkeleton";
import MobileSimilarTitles from "@/components/mobile/MobileSimilarTitles";
import { useParams } from "next/navigation";
import { useAppRouter as useRouter } from "@/components/mobile/MobileNavigation";
import { useEffect, useState } from "react";
import { fetchTVShowDetails } from "@/services/tmdb";
import { TMDBTVDetails } from "@/types/tmdb";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CalendarDays,
  CheckCircle2,
  Hourglass,
  ScrollText,
  Share2,
  Star,
  Clock,
  Calendar,
  Tv,
  Users,
  Video,
} from "lucide-react";
import { getImageUrl } from "@/services/tmdb";
import { TMDBGenre } from "@/types/tmdb";
import { WatchlistButton } from "@/components/common/WatchlistButton";
import { WatchButton } from "@/components/common/WatchButton";
import { FollowSeriesButton } from "@/components/tv/FollowSeriesButton";
import { TrailerActionButton } from "@/components/common/TrailerActionButton";
import Image from "next/image";
import { isFutureDate } from "@/lib/trailer-utils";
import DetailTabsNav, { DetailTabItem } from "@/components/common/DetailTabsNav";

import {
  TVShowOverview,
  TVShowCast,
  TVShowReviews,
  TVShowSeasons,
  TrailersAndClips,
  SimilarTVShows,
} from "@/components/lazy";
import TVShowRating from "@/components/tv/TVShowRating";
import { useDetailTabs } from "@/hooks/useDetailTabs";
import DetailParallaxHero from "@/components/common/DetailParallaxHero";
import DetailSkeleton from "@/components/common/DetailSkeleton";

const tvTabs: DetailTabItem[] = [
  { value: "overview", label: "Overview", icon: ScrollText },
  { value: "cast", label: "Cast & Crew", icon: Users },
  { value: "seasons", label: "Seasons", icon: CalendarDays },
  { value: "reviews", label: "Reviews", icon: Star },
  { value: "media", label: "Trailers & Clips", icon: Video },
  { value: "similar", label: "Similar Shows", icon: Tv },
];

export default function TVShowDetail() {
  const mobile = useMobileLayout();
  const { id } = useParams();
  const router = useRouter();
  const [tvShow, setTVShow] = useState<TMDBTVDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const { activeTab, handleTabChange } = useDetailTabs(id, !loading && tvShow?.id === Number(id), true);

  useEffect(() => {
    const loadTVShow = async () => {
      try {
        const data = await fetchTVShowDetails(Number(id));
        setTVShow(data);
      } catch (error) {
        console.error("Error loading TV show:", error);
      } finally {
        setLoading(false);
      }
    };

    loadTVShow();
  }, [id]);

  if (mobile && loading) return <MobileSkeleton variant="detail" />;
  if (loading) {
    return <DetailSkeleton type="tv" />;
  }

  if (!tvShow) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
        <div className="text-center">
          <h1 className="text-xl sm:text-2xl font-bold text-red-500">
            Error loading TV show
          </h1>
          <p className="text-slate-400 text-sm sm:text-base">
            Please try again later
          </p>
        </div>
      </div>
    );
  }

  const handleShare = async () => {
    try {
      await navigator.share({
        title: tvShow.name,
        text: `Check out ${tvShow.name} on CineHub!`,
        url: window.location.href,
      });
    } catch (error) {
      console.error("Error sharing:", error);
    }
  };

  const formatRuntime = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  };

  const formatReleaseDate = (dateString: string) => {
    return new Date(dateString).getFullYear();
  };

  const isUpcoming = isFutureDate(tvShow.first_air_date);
  const releaseLabel = tvShow.first_air_date
    ? new Date(`${tvShow.first_air_date}T00:00:00Z`).toLocaleDateString(
        "en-US",
        {
          month: "short",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC",
        }
      )
    : "Air date unknown";

  return (
    <Tabs
      value={activeTab}
      onValueChange={handleTabChange}
      className="block min-h-screen bg-slate-950 text-white"
    >
      <DetailParallaxHero
        backdropUrl={tvShow.backdrop_path ? getImageUrl(tvShow.backdrop_path, "original") : undefined}
        mobileBackdropUrl={tvShow.backdrop_path ? getImageUrl(tvShow.backdrop_path, "w780") : undefined}
      >
        {/* Content Container */}
        <div className="cine-detail-content relative z-10 container mx-auto flex items-center px-4 sm:min-h-screen sm:px-6 lg:px-8">
          <div className="cine-detail-grid grid w-full max-w-7xl grid-cols-1 gap-4 pb-10 pt-18 sm:gap-8 sm:pb-20 sm:pt-24 lg:grid-cols-12 lg:gap-12 lg:pt-28">
            {/* TV Show Poster */}
            <div className="cine-detail-poster lg:col-span-4 xl:col-span-3 flex justify-center lg:justify-start order-1 lg:order-1">
              <div className="relative group w-full mx-auto max-w-36 min-[400px]:max-w-40 sm:max-w-sm lg:mx-0 lg:sticky lg:top-8 lg:self-start transition-all duration-300">
                {/* Gradient border effect */}
                <div className="absolute -inset-1 bg-gradient-to-r from-[#4fd1c5] to-[#38b2ac] rounded-2xl blur opacity-25 group-hover:opacity-75 transition duration-1000 group-hover:duration-200"></div>

                {/* Poster container with explicit aspect ratio and sticky behavior */}
                <div className="relative w-full aspect-[2/3] rounded-xl overflow-hidden shadow-2xl border border-slate-700/50 bg-slate-800 transform transition-transform duration-300 hover:scale-[1.02]">
                  {tvShow.poster_path ? (
                    <Image
                      src={`https://image.tmdb.org/t/p/w500${tvShow.poster_path}`}
                      alt={tvShow.name}
                      fill
                      sizes="(max-width: 639px) 160px, (max-width: 1024px) 50vw, 25vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                      priority
                      unoptimized={false}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-400">
                      <div className="text-center">
                        <Tv className="mx-auto mb-2 h-10 w-10" />
                        <div className="text-sm">No Poster</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* TV Show Information */}
            <div className="cine-detail-info flex min-w-0 flex-col gap-3 text-center sm:gap-8 lg:col-span-8 xl:col-span-9 lg:text-left order-2 lg:order-2 lg:min-h-[calc(100vh-4rem)]">
              {/* Title and Basic Info */}
              <div className="space-y-2 sm:space-y-4">
                <div className="space-y-2">
                  <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-bold leading-tight text-white tracking-tight">
                    {tvShow.name}
                  </h1>
                  {tvShow.tagline && (
                    <p className="text-sm sm:text-lg md:text-xl lg:text-2xl text-slate-300 italic font-light">
                      "{tvShow.tagline}"
                    </p>
                  )}
                </div>

                {/* TV Show Meta Info */}
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 sm:gap-4 md:gap-6 text-slate-300">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-[#4fd1c5]" />
                    <span className="text-base sm:text-lg font-medium">
                      {formatReleaseDate(tvShow.first_air_date)}
                    </span>
                  </div>
                  {tvShow.episode_run_time && tvShow.episode_run_time[0] && (
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-[#4fd1c5]" />
                      <span className="text-base sm:text-lg font-medium">
                        {formatRuntime(tvShow.episode_run_time[0])}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 sm:w-5 sm:h-5 text-[#4fd1c5] fill-current" />
                    <span className="text-base sm:text-lg font-medium">
                      {tvShow.vote_average.toFixed(1)}/10
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="cine-detail-actions grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-2 sm:order-last sm:flex sm:flex-wrap sm:gap-5 md:gap-7">
                {isUpcoming ? (
                  <TrailerActionButton
                    videos={tvShow.videos}
                    title={tvShow.name}
                    className="cursor-pointer max-sm:col-span-2 max-sm:h-12"
                  />
                ) : (
                  <WatchButton
                    mediaType="tv"
                    movieId={null}
                    tvId={tvShow.id}
                    title={tvShow.name}
                    posterPath={tvShow.poster_path || ""}
                    className="flex items-center justify-center col-span-2 h-12 w-full rounded-full font-bold sm:h-14 sm:min-w-[190px] sm:flex-1 lg:w-[210px] lg:flex-none text-base px-6 transition-all duration-300 bg-gradient-to-r from-[#4fd1c5] to-[#38b2ac] hover:from-[#38b2ac] hover:to-[#319795] text-slate-900 shadow-none border-none cursor-pointer"
                    isDetailView={true}
                  />
                )}
                <Button
                  variant="outline"
                  size="lg"
                  className="flex items-center justify-center w-full sm:min-w-[190px] sm:flex-1 lg:flex-none lg:w-[210px] h-11 rounded-full px-2 text-sm font-semibold sm:h-14 sm:px-6 sm:text-base border-2 border-slate-600 text-white hover:bg-slate-800 hover:border-[#4fd1c5] hover:text-[#4fd1c5] transition-all duration-300 shadow-none bg-slate-900/40 cursor-pointer"
                  onClick={handleShare}
                >
                  <Share2 className="mr-1 size-4 sm:mr-2 sm:size-5" />
                  <span>Share</span>
                </Button>
                <WatchlistButton
                  id={tvShow.id}
                  mediaType="tv"
                  title={tvShow.name}
                  posterPath={tvShow.poster_path || ""}
                  className="flex items-center justify-center w-full sm:min-w-[190px] sm:flex-1 lg:flex-none lg:w-[210px] h-11 rounded-full px-2 text-sm font-semibold sm:h-14 sm:px-6 sm:text-base border-2 border-slate-600 text-white hover:bg-slate-800 hover:border-[#4fd1c5] hover:text-[#4fd1c5] transition-all duration-300 shadow-none bg-slate-900/40 cursor-pointer"
                />
                <FollowSeriesButton id={tvShow.id} title={tvShow.name} />
              </div>

              {/* Genre Tags */}
              <div className="flex flex-wrap gap-2 sm:gap-3 justify-center lg:justify-start">
                {tvShow.genres.slice(0, 4).map((genre: TMDBGenre) => (
                  <Badge
                    key={genre.id}
                    className="px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold bg-slate-800/80 border border-[#4fd1c5]/30 text-[#4fd1c5] backdrop-blur-sm"
                  >
                    {genre.name.toUpperCase()}
                  </Badge>
                ))}
                {tvShow.genres.length > 4 && (
                  <Badge className="px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold bg-slate-800/80 border border-slate-600 text-slate-300">
                    +{tvShow.genres.length - 4} more
                  </Badge>
                )}
              </div>

              <div
                className={`rounded-2xl border p-3 backdrop-blur-md sm:p-4 ${
                  isUpcoming
                    ? "border-amber-400/30 bg-amber-400/10"
                    : "border-emerald-400/30 bg-emerald-400/10"
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3 text-left">
                    <div
                      className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                        isUpcoming
                          ? "bg-amber-400/15 text-amber-300"
                          : "bg-emerald-400/15 text-emerald-300"
                      }`}
                    >
                      {isUpcoming ? (
                        <Hourglass className="h-5 w-5" />
                      ) : (
                        <CheckCircle2 className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <p className="font-bold text-white">
                        {isUpcoming ? "Coming soon" : "Available to watch"}
                      </p>
                      <p className="mt-1 text-sm leading-6 text-slate-300">
                        {isUpcoming
                          ? `This show starts on ${releaseLabel}. Trailer playback is available when TMDB has a trailer.`
                          : `First aired on ${releaseLabel}. You can start watching from season 1 episode 1.`}
                      </p>
                    </div>
                  </div>
                  {isUpcoming && (
                    <div className="flex w-fit items-center gap-2 rounded-full border border-amber-300/25 bg-slate-950/35 px-3 py-2 text-sm font-semibold text-amber-200">
                      <Video className="h-4 w-4" />
                      Trailer mode
                    </div>
                  )}
                </div>
              </div>

              {/* Rating Section */}
              <div className="bg-slate-900/40 backdrop-blur-sm rounded-xl p-4 border border-slate-700/30">
                <TVShowRating
                  title={tvShow.name}
                  tvShowId={tvShow.id}
                  tmdbRating={tvShow.vote_average}
                />
              </div>
            </div>
          </div>
        </div>
        <div className="relative z-10 container mx-auto -mt-6 px-4 pb-4 sm:-mt-12 sm:px-6 lg:px-8">
          <DetailTabsNav tabs={tvTabs} value={activeTab} />
        </div>
      </DetailParallaxHero>

      <div className="bg-gradient-to-b from-slate-950 to-slate-900">
        <div className="container mx-auto px-4 pt-4 pb-20 sm:px-6 sm:pt-6 lg:px-8">
          {/* Tab Content */}
          <div className="bg-slate-900/30 backdrop-blur-sm rounded-2xl border border-slate-700/30 p-4 sm:p-6 md:p-8">
            <TabsContent value="overview" className="mt-0">
              <TVShowOverview tvShow={tvShow} />
            </TabsContent>

            <TabsContent value="cast" className="mt-0">
              <TVShowCast tvShow={tvShow} isLoading={loading} />
            </TabsContent>

            <TabsContent value="seasons" className="mt-0">
              <TVShowSeasons tvShow={tvShow} />
            </TabsContent>

            <TabsContent value="reviews" className="mt-0">
              <div id="reviews" className="scroll-mt-24">
                <TVShowReviews
                  reviews={
                    tvShow.reviews || {
                      page: 1,
                      results: [],
                      total_pages: 0,
                      total_results: 0,
                    }
                  }
                  tvShowId={tvShow.id}
                />
              </div>
            </TabsContent>

            <TabsContent value="media" className="mt-0">
              <TrailersAndClips
                videos={tvShow.videos}
                title={tvShow.name}
              />
            </TabsContent>

            <TabsContent value="similar" className="mt-0">
              {mobile ? <MobileSimilarTitles key={tvShow.id} media={tvShow} /> : <SimilarTVShows tvShow={tvShow} />}
            </TabsContent>
          </div>
        </div>
      </div>
    </Tabs>
  );
}
