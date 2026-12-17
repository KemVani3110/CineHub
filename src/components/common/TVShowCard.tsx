"use client";

import React from "react";
import Image from "next/image";
import { Star, Play, Calendar, Film } from "lucide-react";
import { getImageUrl } from "@/services/tmdb";
import Link from "@/components/mobile/MobileNavigation";
import { format } from "date-fns";
import type { TMDBEpisode, TMDBTVShow } from "@/types/tmdb";

interface TVShowCardProps {
  show: Omit<TMDBTVShow, "next_episode_to_air"> & {
    next_episode_to_air?: TMDBTVShow["next_episode_to_air"] | TMDBEpisode | null;
  };
  showRating?: boolean;
  showCharacter?: boolean;
  priority?: boolean;
}

const ImageWithFallback = ({
  src,
  alt,
  hasImage,
  priority,
}: {
  src: string;
  alt: string;
  hasImage: boolean;
  priority: boolean;
}) => {
  const [isMounted, setIsMounted] = React.useState(false);
  const [error, setError] = React.useState(false);

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted || error || !hasImage) {
    return (
      <div className="relative aspect-[2/3] w-full bg-gradient-to-br from-slate-700 to-slate-800 flex items-center justify-center">
        <Film className="w-16 h-16 text-slate-400" />
      </div>
    );
  }

  return (
    <div className="relative aspect-[2/3] w-full">
      <div className="absolute inset-0 bg-[#1B263B]" />
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        sizes="(max-width: 768px) 60vw, (max-width: 1200px) 40vw, 30vw"
        className="object-cover transition-transform duration-300 group-hover:scale-110"
        onError={() => setError(true)}
      />
    </div>
  );
};

export function TVShowCard({
  show,
  showRating = true,
  showCharacter = false,
  priority = false,
}: TVShowCardProps) {
  const title = show.name;
  const releaseDate = show.first_air_date;
  const year = releaseDate?.slice(0, 4);
  const rating = show.vote_average;
  const isCurrentlyAiring = Boolean(show.next_episode_to_air);

  return (
    <Link href={`/tv/${show.id}`} className="group relative block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-300">
      <div className="relative overflow-hidden rounded-2xl">
        <ImageWithFallback
          src={show.poster_path ? getImageUrl(show.poster_path, "w500") : ""}
          alt={title || "TV Show poster"}
          hasImage={!!show.poster_path}
          priority={priority}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        <div className="absolute bottom-0 left-0 right-0 hidden translate-y-full p-3 transition-transform duration-300 group-hover:translate-y-0 group-focus-visible:translate-y-0 sm:block">
          {showRating && rating > 0 && (
            <div className="flex items-center gap-2 text-white/90 mb-2">
              <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
              <span>{rating.toFixed(1)}</span>
            </div>
          )}
          {releaseDate && (
            <div className="flex items-center gap-2 text-white/90 mb-2">
              <Calendar className="w-4 h-4" />
              <span>{format(new Date(releaseDate), "MMM d, yyyy")}</span>
            </div>
          )}
          <span className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#4FD1C5] px-2 py-2 text-sm font-semibold text-slate-950">
            <Play className="w-4 h-4" />
            <span>View details</span>
          </span>
        </div>
      </div>
      <div className="mt-3 px-2">
        <h3 className="font-semibold text-white line-clamp-1">{title}</h3>
        <div className="flex items-center gap-2 text-gray-400 text-sm">
          <Film className="w-4 h-4" />
          <span>TV Series{year ? ` · ${year}` : ""}</span>
          {isCurrentlyAiring && (
            <span className="text-[#4FD1C5]">• Currently Airing</span>
          )}
        </div>
        {showCharacter && show.character && (
          <p className="text-text-sub text-xs leading-tight line-clamp-2">
            as {show.character}
          </p>
        )}
      </div>
      <div className="absolute inset-0 rounded-3xl bg-gradient-to-r from-[#4FD1C5]/0 to-[#4FD1C5]/0 group-hover:from-[#4FD1C5]/10 group-hover:to-[#38B2AC]/10 transition-all duration-500 -z-10 blur-xl" />
    </Link>
  );
}
