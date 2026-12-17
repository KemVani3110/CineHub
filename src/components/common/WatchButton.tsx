"use client";

import { Button } from "@/components/ui/button";
import { Play } from "lucide-react";
import { useAppRouter as useRouter } from "@/components/mobile/MobileNavigation";

interface WatchButtonProps {
  mediaType: "movie" | "tv";
  movieId: number | null;
  tvId: number | null;
  title: string;
  posterPath: string;
  className?: string;
  isUpcoming?: boolean;
  isDetailView?: boolean;
}

export const WatchButton = ({
  mediaType,
  movieId,
  tvId,
  className,
  isUpcoming = false,
  isDetailView = false,
}: WatchButtonProps) => {
  const router = useRouter();

  // Hide button in detail view for upcoming content
  if (isDetailView && isUpcoming) {
    return null;
  }

  return (
    <Button
      onClick={() => router.push(mediaType === "movie" ? `/watch-movie/${movieId}` : `/watch-tv/${tvId}/season/1/episode/1`)}
      className={className ? className : "flex items-center space-x-2 bg-primary hover:bg-primary/90"}
    >
      <Play className="h-5 w-5" />
      <span>Watch Now</span>
    </Button>
  );
};
