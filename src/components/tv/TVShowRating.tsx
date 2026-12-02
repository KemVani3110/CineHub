"use client";

import RatingEditor from "@/components/common/RatingEditor";

interface TVShowRatingProps {
  tvShowId: number;
  tmdbRating: number;
  mediaType?: "movie" | "tv";
  title?: string;
}

export default function TVShowRating({ tvShowId, mediaType = "tv", title }: TVShowRatingProps) {
  return <RatingEditor key={`${mediaType}:${tvShowId}`} mediaType={mediaType} mediaId={tvShowId} title={title} compact />;
}
