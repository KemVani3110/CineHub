import { TMDBReviews } from "@/types/tmdb";
import MediaReviews from "@/components/common/MediaReviews";

interface MovieReviewsProps {
  reviews: TMDBReviews;
  movieId: number;
  title?: string;
}

export default function MovieReviews({ reviews, movieId, title }: MovieReviewsProps) {
  return <MediaReviews reviews={reviews} mediaId={movieId} mediaType="movie" title={title} />;
}
