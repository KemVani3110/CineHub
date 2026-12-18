"use client";

import Image from "next/image";
import { ArrowRight, Film, Play } from "lucide-react";
import Link from "@/components/mobile/MobileNavigation";
import { useRecentHistoryQuery } from "@/hooks/useRecentWatches";
import { getImageUrl } from "@/services/tmdb";
import { MobileSkeleton } from "./MobileSkeleton";

export default function MobileContinueWatching() {
  const history = useRecentHistoryQuery();
  const items = history.data?.filter((item) => !item.hidden_from_continue && !item.marked_watched).slice(0, 5);

  if (history.isLoading) return <MobileSkeleton variant="panel" label="Loading watch history" />;
  if (history.isError) return (
    <p className="cine-mobile-status" role="alert">
      Watch history is unavailable. <button type="button" onClick={() => void history.refetch()}>Retry</button>
    </p>
  );
  if (!items?.length) return null;

  return (
    <section className="cine-mobile-section" aria-labelledby="mobile-resume">
      <div className="cine-mobile-section-heading">
        <h2 id="mobile-resume">Continue watching</h2>
        <Link href="/history">History <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
      <ul className="cine-mobile-resume">
        {items.map((item) => {
          const isMovie = item.media_type === "movie";
          const season = item.current_season ?? 1;
          const episode = item.current_episode ?? 1;
          const href = isMovie ? `/watch-movie/${item.movie_id}` : `/watch-tv/${item.tv_id}/season/${season}/episode/${episode}`;
          return (
            <li key={`${item.media_type}:${item.id}`}>
              <Link href={href}>
                <span className="cine-mobile-resume-image">
                  {item.poster_path ? <Image src={getImageUrl(item.poster_path)} alt="" fill sizes="74px" /> : <Film size={20} aria-hidden="true" />}
                </span>
                <span className="cine-mobile-resume-title"><strong>{item.title}</strong><small>{isMovie ? "Movie" : `Season ${season} · Episode ${episode}`}</small></span>
                <span className="cine-mobile-play-icon"><Play size={17} fill="currentColor" aria-hidden="true" /></span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
