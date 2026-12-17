"use client";

import React from "react";
import Image from "next/image";
import { Star, User, Sparkles } from "lucide-react";
import { getImageUrl } from "@/services/tmdb";
import Link from "@/components/mobile/MobileNavigation";

interface ActorCardProps {
  actor: {
    id: number;
    name: string;
    profile_path: string | null;
    popularity?: number;
    known_for_department?: string;
  };
  showRating?: boolean;
}

const ImageWithFallback = ({
  src,
  alt,
  hasProfilePath,
}: {
  src: string;
  alt: string;
  hasProfilePath: boolean;
}) => {
  const [error, setError] = React.useState(false);

  if (error || !hasProfilePath) {
    return (
      <div className="relative aspect-[2/3] w-full bg-gradient-to-br from-slate-700 to-slate-800 flex items-center justify-center">
        <User className="w-16 h-16 text-slate-400" />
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
        sizes="(max-width: 768px) 60vw, (max-width: 1200px) 40vw, 30vw"
        className="object-cover transition-transform duration-300 group-hover:scale-110"
        onError={() => setError(true)}
      />
    </div>
  );
};

export function ActorCard({ actor, showRating = true }: ActorCardProps) {
  return (
    <Link href={`/actor/${actor.id}`} className="group relative block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-300">
      <div className="relative overflow-hidden rounded-2xl">
        <ImageWithFallback
          src={
            actor.profile_path ? getImageUrl(actor.profile_path, "w500") : ""
          }
          alt={actor.name || "Actor profile"}
          hasProfilePath={!!actor.profile_path}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        <div className="absolute bottom-0 left-0 right-0 hidden translate-y-full p-3 transition-transform duration-300 group-hover:translate-y-0 group-focus-visible:translate-y-0 sm:block">
          {showRating && actor.popularity && (
            <div className="flex items-center gap-2 text-white/90 mb-2">
              <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
              <span>{actor.popularity.toFixed(1)}</span>
            </div>
          )}
          <span className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#4FD1C5] px-2 py-2 text-sm font-semibold text-slate-950">
            <Sparkles className="w-4 h-4" />
            <span>View Profile</span>
          </span>
        </div>
      </div>
      <div className="mt-3 px-2">
        <h3 className="font-semibold text-white line-clamp-1">{actor.name}</h3>
        <div className="flex items-center gap-2 text-gray-400 text-sm">
          <User className="w-4 h-4" />
          <span>{actor.known_for_department || "Actor"}</span>
        </div>
      </div>
      <div className="absolute inset-0 rounded-3xl bg-gradient-to-r from-[#4FD1C5]/0 to-[#4FD1C5]/0 group-hover:from-[#4FD1C5]/10 group-hover:to-[#38B2AC]/10 transition-all duration-500 -z-10 blur-xl" />
    </Link>
  );
}
