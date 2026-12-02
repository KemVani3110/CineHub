import { TMDBReviews } from '@/types/tmdb';
import MediaReviews from '@/components/common/MediaReviews';

interface TVShowReviewsProps {
  reviews: TMDBReviews;
  tvShowId: number;
  title?: string;
}

export default function TVShowReviews({ reviews, tvShowId, title }: TVShowReviewsProps) {
  return <MediaReviews reviews={reviews} mediaId={tvShowId} mediaType="tv" title={title} />;
}
