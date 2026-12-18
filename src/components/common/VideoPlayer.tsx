"use client";

import { useState } from "react";
import {
  Check,
  ExternalLink,
  Flag,
  RefreshCw,
  RotateCcw,
  Server,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";
import { useRecordOpenedTitle } from "@/hooks/useHistory";
import { useMobileLayout } from "@/components/mobile/MobileNavigation";
import MobilePlaybackControls, { type MobileEpisodes } from "@/components/mobile/MobilePlaybackControls";
import { MobileSkeleton } from "@/components/mobile/MobileSkeleton";
import type { StreamingSource } from "@/lib/stream-providers";

interface VideoPlayerProps {
  videoUrl?: string;
  sources?: StreamingSource[];
  posterUrl?: string;
  title: string;
  duration?: number; // Duration in minutes from TMDB
  mediaType?: "movie" | "tv";
  mediaId?: number | string;
  seasonNumber?: number | string;
  episodeNumber?: number | string;
  theaterMode: boolean;
  frameClassName?: string;
  historyPosterPath?: string;
  mobileEpisodes?: MobileEpisodes;
  onMobileToggleTheater?: () => void;
}

type MobileVideoElement = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
};

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape") => Promise<void>;
};

export async function enterMobileStreamFullscreen() {
  const player = document.getElementById("stream-player");
  if (!player) return false;

  try {
    if (typeof player.requestFullscreen === "function") {
      await player.requestFullscreen();
    } else {
      const video = player.querySelector("video") as MobileVideoElement | null;
      if (!video?.webkitEnterFullscreen) return false;
      video.webkitEnterFullscreen();
    }

    const orientation = screen.orientation as LockableOrientation | undefined;
    await orientation?.lock?.("landscape").catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}

export function VideoPlayer({
  videoUrl,
  sources = [],
  posterUrl,
  title,
  duration,
  mediaType,
  mediaId,
  seasonNumber,
  episodeNumber,
  theaterMode,
  frameClassName,
  historyPosterPath,
  mobileEpisodes,
  onMobileToggleTheater,
}: VideoPlayerProps) {
  const mobile = useMobileLayout();
  const [sourceUrl, setSourceUrl] = useState("");
  const [reload, setReload] = useState(0);
  const [showReport, setShowReport] = useState(false);
  const [isReportingSource, setIsReportingSource] = useState(false);
  const [reportNote, setReportNote] = useState("");
  const [reason, setReason] = useState("not_working");
  const [failed, setFailed] = useState(false);
  const playableSources = sources.filter((source) => source.type !== "external");
  const selectedSource =
    playableSources.find((source) => source.url === sourceUrl) ?? playableSources[0];
  const [loadedKey, setLoadedKey] = useState("");
  const playbackKey = JSON.stringify([mediaType, mediaId, seasonNumber, episodeNumber, selectedSource?.url || videoUrl, reload]);
  const { toast } = useToast();
  useRecordOpenedTitle({
    ready: loadedKey === playbackKey && !failed,
    mediaType,
    mediaId,
    title,
    posterPath: historyPosterPath,
    season: seasonNumber,
    episode: episodeNumber,
  });

  const reportReasons = [
    { value: "wrong_title", label: "Wrong movie/show" },
    { value: "wrong_episode", label: "Wrong episode" },
    { value: "not_working", label: "Not working" },
    { value: "poor_quality", label: "Poor quality" },
    { value: "other", label: "Other issue" },
  ];

  const reportSource = async (reason: string) => {
    if (!selectedSource || !mediaType || !mediaId) {
      toast({
        title: "Report unavailable",
        description: "Missing media or source information.",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsReportingSource(true);
      const response = await authenticatedFetch("/api/source-reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mediaType,
          mediaId,
          seasonNumber,
          episodeNumber,
          title,
          sourceName: selectedSource.name,
          sourceUrl: selectedSource.url,
          reason,
          notes: reportNote.trim(),
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "Failed to submit report");
      }

      toast({
        title: "Report sent",
        description: "Thanks. Admin will review this source.",
      });
      setReportNote("");
      setShowReport(false);
    } catch (error) {
      toast({
        title: "Report failed",
        description:
          error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      });
    } finally {
      setIsReportingSource(false);
    }
  };

  function selectSource(source: StreamingSource) {
    setFailed(false);
    setSourceUrl(source.url);
    setShowReport(false);
    setReportNote("");
  }

  function reloadSource() {
    setFailed(false);
    setReload((value) => value + 1);
  }

  const reportForm = showReport ? (
    <form
      className="flex flex-wrap items-center gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void reportSource(reason);
      }}
    >
      <select
        aria-label="Report reason"
        className="min-h-11 w-full rounded-lg bg-slate-800 p-2 text-base sm:min-h-0 sm:w-auto sm:text-sm"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      >
        {reportReasons.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
      <input
        className="min-h-11 min-w-0 flex-1 rounded-lg bg-slate-800 p-2 text-base sm:min-h-0 sm:text-sm"
        aria-label="Optional report note"
        placeholder="Optional note"
        maxLength={240}
        value={reportNote}
        onChange={(event) => setReportNote(event.target.value)}
      />
      <Button disabled={isReportingSource} type="submit" className="min-h-11 sm:min-h-0">
        Send report
      </Button>
    </form>
  ) : null;

  return (
    <div className={mobile ? "cine-mobile-player" : "space-y-4"}>
      <div
        id="stream-player"
        className={cn(
          "watch-player-frame relative aspect-video w-full overflow-hidden rounded-xl border border-slate-700/50 bg-black shadow-2xl sm:aspect-[21/9] sm:rounded-2xl",
          frameClassName,
        )}
      >
        {selectedSource?.type === "iframe" ? (
          <iframe
            onLoad={() => setLoadedKey(playbackKey)}
            key={playbackKey}
            src={selectedSource.url}
            title={title + " · " + selectedSource.name}
            className="block h-full w-full"
            allowFullScreen
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          />
        ) : (
          <video
            onLoadedData={() => setLoadedKey(playbackKey)}
            key={playbackKey}
            controls
            playsInline
            poster={posterUrl}
            src={selectedSource?.url || videoUrl}
            onError={() => setFailed(true)}
            className="block h-full w-full"
          />
        )}
        {loadedKey !== playbackKey && !failed && (mobile ? (
          <div className="pointer-events-none absolute inset-0"><MobileSkeleton variant="frame" label="Loading video" /></div>
        ) : (
          <div
            role="status"
            className="cine-player-loading pointer-events-none absolute inset-0 bg-black/30 flex items-center justify-center"
          >
            <div className="flex flex-col items-center space-y-4 text-center">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-slate-600 border-t-teal-400 rounded-full animate-spin"></div>
                <RefreshCw className="w-8 h-8 text-cinehub-accent absolute inset-0 m-auto animate-pulse" />
              </div>
              <div className="space-y-2">
                <p className="text-white text-lg font-semibold">
                  Loading Stream
                </p>
                <p className="text-slate-300 text-sm">
                  Please wait a moment...
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
      {mobile ? (
        <MobilePlaybackControls
          sources={sources}
          selected={selectedSource}
          episodes={mobileEpisodes}
          failed={failed}
          theaterMode={theaterMode}
          reportForm={reportForm}
          onSelect={selectSource}
          onReload={reloadSource}
          onFullscreen={async () => {
            if (!(await enterMobileStreamFullscreen())) {
              toast({ title: "Fullscreen unavailable", description: "Use the video player controls or open the source directly." });
            }
          }}
          onToggleTheater={onMobileToggleTheater}
          onToggleReport={selectedSource && mediaId && mediaType ? () => setShowReport((open) => !open) : undefined}
        />
      ) : <section
        className={`space-y-4 rounded-xl border border-slate-700/50 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4 shadow-xl transition-opacity duration-500 sm:rounded-2xl sm:p-6 ${
          theaterMode ? "invisible pointer-events-none" : "opacity-100"
        }`}
      >
        <div>
          <div>
            <h2 className="font-semibold text-white">{title}</h2>
            <p aria-live="polite" className="mt-1 text-sm text-slate-400">
              {[
                selectedSource?.name,
                selectedSource?.quality,
                duration ? duration + " min" : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        <div className="border-t border-white/10 pt-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Server size={16} /> Streaming servers
          </h3>
          <div className="flex flex-wrap gap-2">
            {sources.map((source) => source.type === "external" ? (
              <a
                key={`${source.name}:${source.url}`}
                className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm sm:min-h-0 text-slate-300 hover:border-teal-400"
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={15} aria-hidden="true" />
                Watch on {source.name}
              </a>
            ) : (
              <div key={`${source.name}:${source.url}`} className="contents">
                <button
                  type="button"
                  aria-pressed={source.url === selectedSource?.url}
                  className="inline-flex min-h-11 max-w-full flex-wrap items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-left text-sm text-slate-300 hover:border-teal-400 aria-pressed:border-teal-400 aria-pressed:bg-teal-400/10 aria-pressed:text-teal-200"
                  onClick={() => selectSource(source)}
                >
                  {source.url === selectedSource?.url && <Check size={15} aria-hidden="true" />}
                  <span className="min-w-0 wrap-anywhere">{source.name}</span>
                  {source.healthStatus === "reported" && (
                    <span className="text-xs text-amber-300">
                      {source.healthMessage || "Reported"}
                    </span>
                  )}
                </button>
              </div>
            ))}
          </div>
          {failed && (
            <p role="alert" className="mt-2 text-amber-300">
              Playback failed. Try another server or reload.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-300 sm:gap-4">
          <button
            className="flex min-h-11 items-center gap-2 rounded-lg px-2 hover:bg-white/5 sm:min-h-0 sm:px-0"
            onClick={reloadSource}
          >
            <RotateCcw size={15} />
            Reload
          </button>
          {selectedSource && (
            <a
              className="flex min-h-11 items-center gap-2 rounded-lg px-2 hover:bg-white/5 sm:min-h-0 sm:px-0"
              href={selectedSource.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={15} />
              Open server
            </a>
          )}
          {mediaId && mediaType && (
            <button
              aria-expanded={showReport}
              className="flex min-h-11 items-center gap-2 rounded-lg px-2 hover:bg-white/5 sm:min-h-0 sm:px-0"
              onClick={() => setShowReport(!showReport)}
            >
              <Flag size={15} />
              Report source
            </button>
          )}
        </div>
        {reportForm}
      </section>}
    </div>
  );
}
