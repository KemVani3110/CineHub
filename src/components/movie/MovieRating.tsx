"use client";

import RatingEditor from "@/components/common/RatingEditor";

interface MovieRatingProps {
  movieId: number;
  tmdbRating: number;
  mediaType?: "movie" | "tv";
  title?: string;
}

export default function MovieRating({ movieId, mediaType = "movie", title }: MovieRatingProps) {
  return <RatingEditor key={`${mediaType}:${movieId}`} mediaType={mediaType} mediaId={movieId} title={title} compact />;
}
