"use client";

import { MobileSkeleton } from "@/components/mobile/MobileSkeleton";
import MobileSimilarTitles from "@/components/mobile/MobileSimilarTitles";
import { useParams } from "next/navigation";
import { useAppRouter as useRouter, useMobileLayout } from "@/components/mobile/MobileNavigation";
import MobileWatchHeader from "@/components/mobile/MobileWatchHeader";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  fetchEpisodeVideos,
  fetchSeasonDetails,
  fetchTVShowDetails,
} from "@/services/tmdb";
import { TMDBTVDetails, TMDBSeasonDetails } from "@/types/tmdb";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Star,
  Play,
  Globe,
  ArrowRight,
  Monitor,
  Maximize,
} from "lucide-react";
import {
  enterMobileStreamFullscreen,
  VideoPlayer,
} from "@/components/common/VideoPlayer";
import { EpisodeActions } from "@/components/watch/EpisodeActions";
import SimilarTVShows from "@/components/tv/SimilarTVShows";
import { EpisodesList, EpisodesListSkeleton } from "@/components/watch/EpisodesList";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/use-toast";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { createTrailerSource, isFutureDate } from "@/lib/trailer-utils";
import { withFallbackStreamingSources, type StreamingSource } from "@/lib/stream-providers";

const watchLayoutClass = "mx-auto w-full max-w-[132rem] px-3 sm:px-5 lg:px-6 2xl:px-8";
const episodeGridClass =
  "lg:grid lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-x-6 xl:grid-cols-[minmax(0,1fr)_clamp(30rem,34vw,34rem)] 2xl:grid-cols-[minmax(0,1fr)_clamp(34.5rem,34vw,42rem)] 2xl:gap-x-8";
const episodeColumnClass = "mt-4 lg:relative lg:col-start-2 lg:row-start-1 lg:mt-0";
const watchCardClass = "gap-0 rounded-2xl border-slate-700/55 bg-slate-900/50 py-0 shadow-none";
const watchCardPadding = "p-4 sm:p-6";
const episodeInfoLayout = "grid items-start gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] xl:gap-8";

interface StreamingResponse {
  success: boolean;
  sources: StreamingSource[];
  tvShowInfo: any;
  episodeInfo: any;
  streamingInfo: any;
}

export default function WatchTVEpisodePage() {
  const mobile = useMobileLayout();
  const { id, seasonNumber, episodeNumber } = useParams();
  const router = useRouter();
  const [tvShow, setTVShow] = useState<TMDBTVDetails | null>(null);
  const [season, setSeason] = useState<TMDBSeasonDetails | null>(null);
  const [streamingSources, setStreamingSources] = useState<StreamingSource[]>(
    [],
  );
  const [episodeInfo, setEpisodeInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [theaterRequested, setIsTheaterMode] = useState(false);
  const [trailerNotice, setTrailerNotice] = useState<string | null>(null);
  const streamKey = `${id}:${seasonNumber}:${episodeNumber}`;
  const [loadedStreamKey, setLoadedStreamKey] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const loadEpisode = async () => {
      try {
        setLoading(true);
        setTVShow(null);
        setSeason(null);
        setEpisodeInfo(null);
        setStreamingSources([]);
        setTrailerNotice(null);
        setLoadedStreamKey(null);
        const [tvShowData, seasonData] = await Promise.all([
          fetchTVShowDetails(Number(id)),
          fetchSeasonDetails(Number(id), Number(seasonNumber)),
        ]);
        if (controller.signal.aborted) return;
        setTVShow(tvShowData);
        setSeason(seasonData);

        const currentEpisode = seasonData.episodes?.find(
          (episode: any) => episode.episode_number === Number(episodeNumber),
        );
        if (currentEpisode) {
          setEpisodeInfo(currentEpisode);
        }

        if (isFutureDate(currentEpisode?.air_date)) {
          const episodeVideos = await fetchEpisodeVideos(
            Number(id),
            Number(seasonNumber),
            Number(episodeNumber),
          );
          if (controller.signal.aborted) return;
          const trailerSource =
            createTrailerSource(episodeVideos, "Episode Trailer") ||
            createTrailerSource(tvShowData.videos, "Official Trailer");

          if (trailerSource) {
            setStreamingSources([trailerSource]);
            setLoadedStreamKey(streamKey);
            setTrailerNotice(
              `${tvShowData.name} S${seasonNumber}E${episodeNumber} has not aired yet. Playing the trailer instead.`,
            );
          }
          return;
        }
        const stream: StreamingResponse | null = await authenticatedFetch(
          `/api/stream/tv/${id}/season/${seasonNumber}/episode/${episodeNumber}`,
          { signal: controller.signal },
        ).then((response) => response.ok ? response.json() : null).catch(() => null);
        if (controller.signal.aborted) return;

        const resolved = stream?.success ? stream.sources : undefined;
        const playableEpisode = stream?.success ? stream.episodeInfo ?? currentEpisode : currentEpisode;
        if (playableEpisode) {
          setEpisodeInfo(playableEpisode);
          setStreamingSources(withFallbackStreamingSources({
            mediaType: "tv",
            tmdbId: String(tvShowData.id),
            seasonNumber: playableEpisode.season_number,
            episodeNumber: playableEpisode.episode_number,
          }, resolved));
        } else if (resolved) {
          setStreamingSources(resolved);
        }
        setLoadedStreamKey(streamKey);
      } catch (error) {
        if (!controller.signal.aborted) console.error("Error loading TV show:", error);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void loadEpisode();
    return () => controller.abort();
  }, [id, seasonNumber, episodeNumber, streamKey]);

  const handleShare = async () => {
    if (!tvShow || !episodeInfo) return;
    try {
      if (!navigator.share) {
        await navigator.clipboard.writeText(window.location.href);
        toast({ title: "Watch link copied" });
        return;
      }
      await navigator.share({
        title: `${tvShow.name} - S${seasonNumber}E${episodeNumber}`,
        text: `Watch ${tvShow.name} Season ${seasonNumber} Episode ${episodeNumber} on CineHub!`,
        url: window.location.href,
      });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast({
          title: "Could not share link",
          description: window.location.href,
        });
      }
    }
  };

  const hasPlayer = loadedStreamKey === streamKey && streamingSources.length > 0;
  const isTheaterMode = hasPlayer && theaterRequested;

  if (mobile && loading) return <MobileSkeleton variant="episode" />;
  if (loading) {
    return <WatchPageSkeleton showEpisodes={!isTheaterMode} />;
  }

  if (!tvShow) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-main px-4">
        <Card className="w-full max-w-md bg-card-custom border-custom">
          <CardContent className="p-8 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-danger/20 flex items-center justify-center">
              <Play className="h-8 w-8 text-danger" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-danger mb-2">
              Episode Not Found
            </h1>
            <p className="text-sub mb-6">
              The episode you're looking for could not be loaded.
            </p>
            <Button
              onClick={() => router.push("/")}
              className="btn-primary w-full"
            >
              Back to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const episodeTitle = episodeInfo?.name || `Episode ${episodeNumber}`;
  const showTitle = `${tvShow.name} - S${seasonNumber}E${episodeNumber}`;
  const frameRatio = isTheaterMode ? "aspect-video sm:aspect-[21/9]" : "aspect-video sm:aspect-video";
  const episodeArtwork = episodeInfo?.still_path || tvShow.backdrop_path || tvShow.poster_path;
  const episodeList = season && (
    <EpisodesList
      key={`${id}-${season.season_number}`}
      showId={Number(id)}
      seasons={tvShow.seasons ?? []}
      currentSeason={season}
      currentEpisodeNumber={Number(episodeNumber)}
    />
  );
  const episodePath = `/watch-tv/${id}/season/${seasonNumber}/episode`;
  const episodeIndex = season?.episodes.findIndex((item) => item.episode_number === Number(episodeNumber)) ?? -1;
  const previous = episodeIndex > 0 ? season?.episodes[episodeIndex - 1] : undefined;
  const next = episodeIndex >= 0 ? season?.episodes[episodeIndex + 1] : undefined;

  return (
    <div
      className={cn(
        "min-h-screen text-foreground transition-all duration-500",
        isTheaterMode ? "bg-black" : "bg-main",
      )}
    >
      {/* Header with Back Button and Episode Title */}
      {mobile ? <MobileWatchHeader
        title={tvShow.name}
        description={`S${seasonNumber} E${episodeNumber} · ${episodeTitle}`}
        backHref={`/tv/${id}`}
      /> : <div
        className={cn(
          "cine-watch-header fixed top-0 left-0 right-0 z-40 backdrop-blur-sm border-b transition-all duration-500",
          isTheaterMode
            ? "bg-black/95 border-slate-800/50"
            : "bg-main/95 border-custom",
        )}
      >
        <div className={cn(watchLayoutClass, "py-2 sm:py-4")}>
          <div className="flex items-center gap-2 sm:gap-4">
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 shrink-0 cursor-pointer rounded-full sm:h-10 sm:w-10 text-foreground transition-all duration-200 hover:scale-105 hover:bg-accent/20 hover:text-accent"
              onClick={() => router.push(`/tv/${id}`)}
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 sm:gap-4">
                <h1 className="text-base sm:text-xl lg:text-2xl font-bold text-foreground truncate">
                  {tvShow.name}
                </h1>

                <div className="hidden sm:flex items-center gap-4 shrink-0">
                  <div className="flex items-center gap-2 bg-foreground/5 backdrop-blur-sm px-3 py-1.5 rounded-full border border-foreground/10">
                    <span className="text-sm font-medium text-foreground">
                      S{seasonNumber}E{episodeNumber}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 bg-foreground/5 backdrop-blur-sm px-3 py-1.5 rounded-full border border-foreground/10">
                    <Calendar className="h-4 w-4 text-accent" />
                    <span className="text-sm font-medium text-foreground">
                      {new Date(tvShow.first_air_date).getFullYear()}
                    </span>
                  </div>

                  {episodeInfo?.runtime && (
                    <div className="flex items-center gap-2 bg-foreground/5 backdrop-blur-sm px-3 py-1.5 rounded-full border border-foreground/10">
                      <Clock className="h-4 w-4 text-accent" />
                      <span className="text-sm font-medium text-foreground">
                        {episodeInfo.runtime} min
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Episode title and mobile info */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 mt-1">
                {episodeInfo?.name && (
                  <p className="text-sm text-foreground/80 font-medium truncate">
                    {episodeInfo.name}
                  </p>
                )}

                <div className="flex sm:hidden items-center gap-1.5">
                  <div className="flex items-center gap-1 bg-foreground/5 backdrop-blur-sm px-2 py-0.5 rounded-full border border-foreground/10">
                    <span className="text-xs font-medium text-foreground">
                      S{seasonNumber}E{episodeNumber}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 bg-foreground/5 backdrop-blur-sm px-2 py-0.5 rounded-full border border-foreground/10">
                    <Calendar className="h-2.5 w-2.5 text-accent" />
                    <span className="text-xs font-medium text-foreground">
                      {new Date(tvShow.first_air_date).getFullYear()}
                    </span>
                  </div>

                  {episodeInfo?.runtime && (
                    <div className="flex items-center gap-1 bg-foreground/5 backdrop-blur-sm px-2 py-0.5 rounded-full border border-foreground/10">
                      <Clock className="h-2.5 w-2.5 text-accent" />
                      <span className="text-xs font-medium text-foreground">
                        {episodeInfo.runtime}m
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {hasPlayer && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  aria-pressed={isTheaterMode}
                  aria-label={isTheaterMode ? "Exit theater mode" : "Theater mode"}
                  onClick={() => setIsTheaterMode((current) => !current)}
                  className="shrink-0 border-foreground/15 bg-foreground/5"
                >
                  <Monitor className="h-4 w-4 sm:mr-2" />
                  <span className="hidden lg:inline">
                    {isTheaterMode ? "Exit theater" : "Theater mode"}
                  </span>
                </Button>

                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Fullscreen landscape"
                  onClick={async () => {
                    if (!(await enterMobileStreamFullscreen())) {
                      toast({
                        title: "Fullscreen unavailable",
                        description:
                          "Your mobile browser does not support this mode.",
                      });
                    }
                  }}
                  className="watch-fullscreen size-11 shrink-0 border-foreground/15 bg-foreground/5"
                >
                  <Maximize className="h-4 w-4" />
                </Button>
              </>
            )}

            {/* Episode Navigation */}
            <div className="flex shrink-0 gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11 cursor-pointer rounded-full sm:h-10 sm:w-10 text-foreground transition-all duration-200 hover:bg-accent/20 hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => {
                  const newEpisode = Number(episodeNumber) - 1;
                  router.push(
                    `/watch-tv/${id}/season/${seasonNumber}/episode/${newEpisode}`,
                  );
                }}
                disabled={Number(episodeNumber) <= 1}
              >
                <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11 cursor-pointer rounded-full sm:h-10 sm:w-10 text-foreground transition-all duration-200 hover:bg-accent/20 hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => {
                  const newEpisode = Number(episodeNumber) + 1;
                  router.push(
                    `/watch-tv/${id}/season/${seasonNumber}/episode/${newEpisode}`,
                  );
                }}
                disabled={
                  !season || Number(episodeNumber) >= season.episodes.length
                }
              >
                <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
            </div>
          </div>
        </div>
      </div>}

      {/* Main Content */}
      <div className="cine-watch-content pt-20 pb-8 sm:pt-24">
        {/* Video Player Section */}
        <div className="w-full">
          <div
            className={mobile ? "cine-mobile-watch-stage" : cn(
              watchLayoutClass,
              "py-4",
              isTheaterMode ? "max-w-7xl" : hasPlayer && season && episodeGridClass,
            )}
          >
            {hasPlayer && (
              <div className="relative w-full min-w-0">
                <VideoPlayer
                  sources={streamingSources}
                  posterUrl={
                    episodeInfo?.still_path
                      ? `https://image.tmdb.org/t/p/original${episodeInfo.still_path}`
                      : tvShow.backdrop_path
                        ? `https://image.tmdb.org/t/p/original${tvShow.backdrop_path}`
                        : undefined
                  }
                  title={trailerNotice ? `${showTitle} - Trailer` : showTitle}
                  duration={
                    episodeInfo?.runtime || tvShow.episode_run_time?.[0]
                  }
                  mediaType={trailerNotice ? undefined : "tv"}
                  mediaId={trailerNotice ? undefined : (id as string)}
                  historyPosterPath={trailerNotice ? undefined : tvShow.poster_path || ""}
                  seasonNumber={
                    trailerNotice ? undefined : (seasonNumber as string)
                  }
                  episodeNumber={
                    trailerNotice ? undefined : (episodeNumber as string)
                  }
                  theaterMode={isTheaterMode}
                  frameClassName={frameRatio}
                  onMobileToggleTheater={() => setIsTheaterMode((current) => !current)}
                  mobileEpisodes={mobile && episodeList ? {
                    list: episodeList,
                    previousHref: previous && !isFutureDate(previous.air_date) ? `${episodePath}/${previous.episode_number}` : undefined,
                    nextHref: next && !isFutureDate(next.air_date) ? `${episodePath}/${next.episode_number}` : undefined,
                  } : undefined}
                />
              </div>
            )}
            {trailerNotice && (
              <div
                className={cn(
                  "mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100 transition-opacity duration-500",
                  mobile && "mx-4",
                  isTheaterMode && !mobile ? "invisible" : "opacity-100",
                )}
              >
                {trailerNotice}
              </div>
            )}
            {!isTheaterMode && episodeList && (!mobile || !hasPlayer) && (
              <div className={hasPlayer ? episodeColumnClass : "max-w-3xl"}>
                <div className={hasPlayer ? "lg:absolute lg:inset-0" : "max-h-[36rem] overflow-y-auto"}>
                  {episodeList}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Content Section - Dimmed in Theater Mode */}
        <div
          className={cn(
            watchLayoutClass,
            "mt-6 transition-opacity duration-500 sm:mt-8",
            isTheaterMode ? (mobile ? "hidden" : "opacity-0 pointer-events-none") : "opacity-100",
          )}
        >
          {mobile && !isTheaterMode && <MobileSimilarTitles key={tvShow.id} media={tvShow} />}
          <div className={cn("grid gap-y-6", episodeGridClass)}>
            <div className="min-w-0 space-y-6">
              <Card className={watchCardClass}>
                <CardContent className={cn(watchCardPadding, episodeInfoLayout)}>
                  <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-800">
                    {episodeArtwork ? (
                      <Image
                        src={`https://image.tmdb.org/t/p/w500${episodeArtwork}`}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 24vw, (min-width: 640px) 32vw, 100vw"
                        className="object-cover"
                      />
                    ) : (
                      <Play aria-hidden="true" className="absolute inset-0 m-auto size-10 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-3">
                    <p className="text-sm font-medium text-teal-300">
                      {tvShow.name} · Season {seasonNumber}, Episode {episodeNumber}
                    </p>
                    <h2 className="break-words text-2xl leading-tight font-semibold tracking-tight text-white xl:text-4xl">
                      {episodeTitle}
                    </h2>
                    {episodeInfo?.overview && (
                      <p className="max-w-prose text-base leading-relaxed text-slate-200">
                        {episodeInfo.overview}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-200">
                      {episodeInfo?.vote_average > 0 && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 px-2.5 py-1 text-amber-200">
                          <Star aria-hidden="true" className="size-3.5 fill-current" />
                          {episodeInfo.vote_average.toFixed(1)}/10
                        </span>
                      )}
                      {tvShow.spoken_languages?.[0]?.english_name && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 px-2.5 py-1">
                          <Globe aria-hidden="true" className="size-3.5 text-teal-300" />
                          {tvShow.spoken_languages[0].english_name}
                        </span>
                      )}
                      {tvShow.genres?.slice(0, 4).map((genre) => (
                        <Badge key={genre.id} variant="outline" className="border-slate-700 px-2.5 py-1 text-sm text-slate-300">
                          {genre.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className={watchCardClass}>
                <CardContent className={watchCardPadding}>
                  <h3 className="mb-4 text-lg font-semibold text-white">Episode Actions</h3>
                  <EpisodeActions
                    hideEpisodeNavigation={mobile}
                    showRating={tvShow.vote_average}
                    showTitle={tvShow.name}
                    episodeTitle={
                      episodeInfo?.name || `Episode ${episodeNumber}`
                    }
                    onShare={handleShare}
                    showId={tvShow.id}
                    seasonNumber={Number(seasonNumber)}
                    episodeNumber={Number(episodeNumber)}
                    posterPath={tvShow.poster_path || ""}
                    voteAverage={episodeInfo?.vote_average || 0}
                    voteCount={episodeInfo?.vote_count || 0}
                    popularity={tvShow.popularity}
                    runtime={
                      episodeInfo?.runtime || tvShow.episode_run_time?.[0] || 0
                    }
                    airDate={episodeInfo?.air_date || ""}
                    seasons={tvShow.seasons}
                    onSeasonChange={(newSeason: string) =>
                      router.push(
                        `/watch-tv/${id}/season/${newSeason}/episode/1`,
                      )
                    }
                    onEpisodeChange={(direction: "next" | "prev") => {
                      const newEpisode =
                        direction === "next"
                          ? Number(episodeNumber) + 1
                          : Number(episodeNumber) - 1;
                      router.push(
                        `/watch-tv/${id}/season/${seasonNumber}/episode/${newEpisode}`,
                      );
                    }}
                    hasNextEpisode={
                      !!season?.episodes.some(
                        (e) => e.episode_number === Number(episodeNumber) + 1,
                      )
                    }
                    nextEpisodeAirDate={
                      season?.episodes.find(
                        (e) => e.episode_number === Number(episodeNumber) + 1,
                      )?.air_date
                    }
                    hasPreviousEpisode={Number(episodeNumber) > 1}
                  />
                </CardContent>
              </Card>
            </div>

            <aside className="min-w-0">
              <Card className={watchCardClass}>
                <CardContent className={cn(watchCardPadding, "divide-y divide-slate-700/60")}>
                  <WatchStats
                    title="Episode Details"
                    items={[
                      ["Air Date", episodeInfo?.air_date && new Date(episodeInfo.air_date).toLocaleDateString()],
                      ["Duration", episodeInfo?.runtime && `${episodeInfo.runtime} min`],
                      ["Season", seasonNumber],
                      ["Episode", episodeNumber],
                      ["Votes", episodeInfo?.vote_count > 0 ? episodeInfo.vote_count.toLocaleString() : undefined],
                    ]}
                  />
                  <WatchStats
                    title="Show Details"
                    items={[
                      ["First Aired", tvShow.first_air_date ? new Date(tvShow.first_air_date).getFullYear() : undefined],
                      ["Seasons", tvShow.number_of_seasons || undefined],
                      ["Episodes", tvShow.number_of_episodes || undefined],
                      ["Show Rating", tvShow.vote_average > 0 ? `${tvShow.vote_average.toFixed(1)}/10` : undefined],
                      ["Networks", tvShow.networks?.slice(0, 3).map((network) => network.name).join(", ")],
                    ]}
                  />
                </CardContent>
              </Card>
            </aside>
          </div>
          {!mobile && !!tvShow.similar?.length && (
            <Card className={cn(watchCardClass, "mt-8 sm:mt-10")}>
              <CardContent className={watchCardPadding}>
                <SimilarTVShows tvShow={tvShow} />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function WatchStats({
  title,
  items,
}: {
  title: string;
  items: [string, string | number | undefined][];
}) {
  const visibleItems = items.filter(([, value]) => value !== undefined && value !== "");
  if (!visibleItems.length) return null;

  return (
    <section className="py-5 first:pt-0 last:pb-0">
      <h3 className="mb-3 text-lg font-semibold text-white">{title}</h3>
      <dl className="divide-y divide-slate-800">
        {visibleItems.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-3 py-2.5 text-sm sm:text-base">
            <dt className="text-slate-400">{label}</dt>
            <dd className="break-words text-right font-medium text-slate-100">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function WatchPageSkeleton({ showEpisodes }: { showEpisodes: boolean }) {
  return (
    <div className="min-h-screen bg-main">
      {/* Header Skeleton */}
      <div className="fixed top-0 left-0 right-0 z-40 bg-main/95 backdrop-blur-md border-b border-custom">
        <div className={cn(watchLayoutClass, "py-2 sm:py-4")}>
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="skeleton w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-slate-700 via-slate-600 to-slate-800 animate-pulse" />
            <div className="flex-1 space-y-1 sm:space-y-2">
              <div className="skeleton h-4 sm:h-6 w-32 sm:w-48 rounded-lg bg-gradient-to-r from-slate-700 to-slate-600 animate-pulse" />
              <div className="flex gap-1 sm:gap-2">
                <div className="skeleton h-3 sm:h-4 w-14 sm:w-20 rounded-full bg-gradient-to-r from-slate-700 to-slate-600 animate-pulse" />
                <div className="skeleton h-3 sm:h-4 w-12 sm:w-16 rounded-full bg-gradient-to-r from-slate-700 to-slate-600 animate-pulse" />
                <div className="skeleton h-3 sm:h-4 w-10 sm:w-20 rounded-full bg-gradient-to-r from-slate-700 to-slate-600 animate-pulse" />
              </div>
            </div>
            <div className="flex gap-1">
              <div className="skeleton w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-slate-700 via-slate-600 to-slate-800 animate-pulse" />
              <div className="skeleton w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-slate-700 via-slate-600 to-slate-800 animate-pulse" />
            </div>
          </div>
        </div>
      </div>

      <div className="pt-20 pb-8 sm:pt-24">
        <div className={cn(watchLayoutClass, "py-4", showEpisodes ? episodeGridClass : "max-w-7xl")}>
          <div aria-hidden="true" className="min-w-0 space-y-4 motion-safe:animate-pulse">
            <div className={cn("aspect-video w-full rounded-xl border border-slate-700/50 bg-slate-900 shadow-2xl sm:rounded-2xl", !showEpisodes && "sm:aspect-[21/9]")} />
            <div
              className={cn(
                "space-y-4 rounded-xl border border-slate-700/50 bg-slate-900 p-4 sm:rounded-2xl sm:p-6",
                !showEpisodes && "invisible",
              )}
            >
              <div className="space-y-2">
                <div className="h-5 w-1/3 rounded bg-slate-700" />
                <div className="h-3 w-1/4 rounded bg-slate-800" />
              </div>
              <div className="space-y-3 border-t border-white/10 pt-4">
                <div className="h-4 w-28 rounded bg-slate-700" />
                <div className="flex gap-2">
                  <div className="h-9 w-20 rounded-lg bg-slate-800" />
                  <div className="h-9 w-20 rounded-lg bg-slate-800" />
                </div>
              </div>
              <div className="h-4 w-24 rounded bg-slate-800" />
            </div>
          </div>
          {showEpisodes && (
            <div className={episodeColumnClass}>
              <div className="lg:absolute lg:inset-0">
                <EpisodesListSkeleton />
              </div>
            </div>
          )}
        </div>

        <div aria-hidden="true" className={cn(watchLayoutClass, episodeGridClass, "mt-6 grid gap-y-6 motion-safe:animate-pulse sm:mt-8")}>
          <div className="min-w-0 space-y-6">
            <Card className={watchCardClass}>
              <CardContent className={cn(watchCardPadding, episodeInfoLayout)}>
                <div className="aspect-video rounded-xl bg-slate-800" />
                <div className="space-y-3">
                  <div className="h-4 w-1/2 rounded bg-slate-800" />
                  <div className="h-8 w-3/4 rounded bg-slate-700" />
                  <div className="h-4 w-full rounded bg-slate-800" />
                  <div className="h-4 w-4/5 rounded bg-slate-800" />
                  <div className="h-7 w-24 rounded-full bg-slate-800" />
                </div>
              </CardContent>
            </Card>
            <Card className={watchCardClass}>
              <CardContent className={cn(watchCardPadding, "space-y-4")}>
                <div className="h-6 w-32 rounded bg-slate-700" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="h-10 rounded-xl bg-slate-800" />
                  <div className="h-10 rounded-xl bg-slate-800" />
                </div>
              </CardContent>
            </Card>
          </div>
          <Card className={cn(watchCardClass, "self-start")}>
            <CardContent className={cn(watchCardPadding, "divide-y divide-slate-700/60")}>
              {[4, 5].map((rowCount) => (
                <div key={rowCount} className="space-y-3 py-5 first:pt-0 last:pb-0">
                  <div className="h-6 w-28 rounded bg-slate-700" />
                  {Array.from({ length: rowCount }, (_, index) => (
                    <div key={index} className="flex justify-between gap-4 py-1.5">
                      <div className="h-4 w-20 rounded bg-slate-800" />
                      <div className="h-4 w-12 rounded bg-slate-800" />
                    </div>
                  ))}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
