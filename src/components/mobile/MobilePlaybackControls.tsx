"use client";

import { useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, ExternalLink, Flag, ListVideo, Maximize, Monitor, RotateCcw, Server } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { StreamingSource } from "@/lib/stream-providers";
import Link from "./MobileNavigation";

export interface MobileEpisodes {
  list: ReactNode;
  previousHref?: string;
  nextHref?: string;
}

const actionClass = "cine-mobile-player-action";
const sheetClass = "cine-mobile-player-sheet";

export default function MobilePlaybackControls({
  sources, selected, episodes, failed, theaterMode, reportForm,
  onSelect, onReload, onFullscreen, onToggleTheater, onToggleReport,
}: {
  sources: StreamingSource[];
  selected?: StreamingSource;
  episodes?: MobileEpisodes;
  failed: boolean;
  theaterMode: boolean;
  reportForm: ReactNode;
  onSelect: (source: StreamingSource) => void;
  onReload: () => void;
  onFullscreen: () => void;
  onToggleTheater?: () => void;
  onToggleReport?: () => void;
}) {
  const [episodesOpen, setEpisodesOpen] = useState(false);

  return (
    <div className="cine-mobile-player-controls">
      <div className="cine-mobile-player-toolbar" aria-label="Playback controls" role="group">
        <Sheet>
          <SheetTrigger asChild>
            <button type="button" className={actionClass + " cine-mobile-player-source"}>
              <Server size={18} aria-hidden="true" />
              <span className="min-w-0 text-left">
                <span className="block">Sources</span>
                <span className="block truncate text-xs font-normal text-text-sub" aria-live="polite">
                  {selected?.name ?? `${sources.length} available`}
                </span>
              </span>
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className={sheetClass}>
            <SheetHeader className="shrink-0 pr-16">
              <SheetTitle className="text-lg">Streaming servers</SheetTitle>
              <SheetDescription>Choose a server or open its link directly.</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 pb-2">
              <ul className="grid gap-2">
                {sources.map((source) => {
                  const direct = /^https?:\/\//i.test(source.url);
                  const active = selected?.url === source.url;
                  return (
                    <li key={`${source.name}:${source.url}`} className="cine-mobile-source-row">
                      {source.type === "external" ? (
                        direct && <a href={source.url} target="_blank" rel="noopener noreferrer" className={actionClass + " col-span-full justify-start"}>
                          <ExternalLink size={16} aria-hidden="true" /><span className="wrap-anywhere">Watch on {source.name}</span>
                        </a>
                      ) : (
                        <>
                          <SheetClose asChild>
                            <button type="button" aria-pressed={active} className={actionClass + " justify-start text-left"} onClick={() => onSelect(source)}>
                              {active ? <Check size={17} aria-hidden="true" /> : <Server size={16} aria-hidden="true" />}
                              <span className="min-w-0 wrap-anywhere">
                                <span className="block">{source.name}</span>
                                {source.healthStatus === "reported" && <span className="block text-xs text-amber-300">{source.healthMessage || "Reported"}</span>}
                              </span>
                            </button>
                          </SheetClose>
                          {direct && <a className={actionClass} href={source.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${source.name}`}>
                            <ExternalLink size={16} aria-hidden="true" /> Open
                          </a>}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                <SheetClose asChild>
                  <button type="button" className={actionClass} onClick={onReload}><RotateCcw size={16} aria-hidden="true" /> Reload</button>
                </SheetClose>
                {onToggleTheater && <SheetClose asChild>
                  <button type="button" className={actionClass} aria-pressed={theaterMode} onClick={onToggleTheater}>
                    <Monitor size={16} aria-hidden="true" /> {theaterMode ? "Exit theater" : "Theater mode"}
                  </button>
                </SheetClose>}
                {onToggleReport && <button type="button" className={actionClass} aria-expanded={Boolean(reportForm)} onClick={onToggleReport}>
                  <Flag size={16} aria-hidden="true" /> Report
                </button>}
              </div>
              {reportForm}
            </div>
          </SheetContent>
        </Sheet>
        <button type="button" className={actionClass + " cine-mobile-player-fullscreen"} onClick={onFullscreen}>
          <Maximize size={19} aria-hidden="true" /> <span>Fullscreen</span>
        </button>
      </div>
      {failed && <p role="alert" className="text-sm text-amber-300">Playback failed. Choose another source or reload.</p>}
      {episodes && (
        <nav aria-label="Episode navigation" className="cine-mobile-episode-nav">
          <EpisodeStep href={episodes.previousHref} direction="previous" />
          <Sheet open={episodesOpen} onOpenChange={setEpisodesOpen}>
            <SheetTrigger asChild>
              <button type="button" className={actionClass}><ListVideo size={19} aria-hidden="true" /> Episodes</button>
            </SheetTrigger>
            <SheetContent side="bottom" className={sheetClass}>
              <SheetHeader className="shrink-0 pr-16">
                <SheetTitle className="text-lg">Seasons &amp; episodes</SheetTitle>
                <SheetDescription className="sr-only">Browse seasons and choose an episode to watch.</SheetDescription>
              </SheetHeader>
              <div className="cine-mobile-episode-sheet-list" onClick={(event) => {
                if (event.target instanceof Element && event.target.closest("a[href]")) setEpisodesOpen(false);
              }}>
                {episodes.list}
              </div>
            </SheetContent>
          </Sheet>
          <EpisodeStep href={episodes.nextHref} direction="next" />
        </nav>
      )}
    </div>
  );
}

function EpisodeStep({ href, direction }: { href?: string; direction: "previous" | "next" }) {
  const previous = direction === "previous";
  const label = previous ? "Previous episode" : "Next episode";
  const Icon = previous ? ChevronLeft : ChevronRight;
  const className = actionClass + " cine-mobile-episode-step";

  return href ? (
    <Link href={href} className={className} aria-label={label} prefetch={false}>
      <Icon size={19} aria-hidden="true" />
    </Link>
  ) : (
    <button type="button" disabled className={className} aria-label={label}>
      <Icon size={19} aria-hidden="true" />
    </button>
  );
}
