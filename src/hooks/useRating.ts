import { useCallback, useEffect, useRef } from 'react';
import useRatingStore from '@/store/ratingStore';
import { Rating } from '@/types/review';
import { useAuth } from '@/hooks/useAuth';
import { authenticatedFetch } from '@/lib/firebase-auth-api';

interface RatingResponse {
  id: number;
  user_id: number;
  movie_id: number | null;
  tv_id: number | null;
  media_type: 'movie' | 'tv';
  rating: number;
  created_at: Date;
  updated_at: Date;
  review: string | null;
  review_id: number | null;
}

export function useRating(
  movieId?: number,
  tvId?: number,
  mediaType: 'movie' | 'tv' = 'movie',
  { synchronize = true }: { synchronize?: boolean } = {},
) {
  const { user, loading: authLoading } = useAuth();
  const { 
    setUserRating, 
    setUserReview, 
    setLoadingAndError,
    clearRatingAndReview,
    userRating,
    userReview,
    isLoading
  } = useRatingStore();
  
  // Keep track of the current media ID to detect changes
  const currentMediaId = useRef<string>('');

  const fetchRating = useCallback(async () => {
    if (!user) {
      clearRatingAndReview();
      return;
    }

    try {
      setLoadingAndError(true, null);
      const response = await authenticatedFetch(
        `/api/ratings?${mediaType}Id=${mediaType === 'movie' ? movieId : tvId}&mediaType=${mediaType}`
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to fetch rating');
      }

      const data: RatingResponse | null = await response.json();
         
      if (data) {
        const rating: Rating = {
          id: data.id.toString(),
          userId: data.user_id.toString(),
          movieId: data.movie_id || undefined,
          tvId: data.tv_id || undefined,
          mediaType: data.media_type,
          rating: data.rating,
          createdAt: new Date(data.created_at),
          updatedAt: new Date(data.updated_at),
        };

        setUserRating(rating);

        if (data.review) {
          const review = {
            id: data.review_id!.toString(),
            userId: data.user_id.toString(),
            movieId: data.movie_id || undefined,
            tvId: data.tv_id || undefined,
            mediaType: data.media_type,
            content: data.review,
            rating: data.rating,
            isEdited: false,
            createdAt: new Date(data.created_at),
            updatedAt: new Date(data.updated_at),
          };

          setUserReview(review);
        } else {
      
          setUserReview(null);
        }
      } else {
        
        clearRatingAndReview();
      }
    } catch (error) {
      console.error('Error fetching rating:', error);
      setLoadingAndError(false, error instanceof Error ? error.message : 'Failed to fetch rating');
      clearRatingAndReview();
    } finally {
      setLoadingAndError(false, null);
    }
  }, [user, movieId, tvId, mediaType, setUserRating, setUserReview, setLoadingAndError, clearRatingAndReview]);

  const submitRating = useCallback(async (rating: number, review?: string) => {
    if (!user) {
      throw new Error('You must be logged in to submit a rating');
    }

    try {
      setLoadingAndError(true, null);
      const response = await authenticatedFetch('/api/ratings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          movieId,
          tvId,
          mediaType,
          rating,
          review,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to submit rating');
      }

      const data: RatingResponse = await response.json();
      
      const ratingData: Rating = {
        id: data.id.toString(),
        userId: data.user_id.toString(),
        movieId: data.movie_id || undefined,
        tvId: data.tv_id || undefined,
        mediaType: data.media_type,
        rating: data.rating,
        createdAt: new Date(data.created_at),
        updatedAt: new Date(data.updated_at),
      };

      setUserRating(ratingData);

      if (data.review) {
        setUserReview({
          id: data.review_id!.toString(),
          userId: data.user_id.toString(),
          movieId: data.movie_id || undefined,
          tvId: data.tv_id || undefined,
          mediaType: data.media_type,
          content: data.review,
          rating: data.rating,
          isEdited: false,
          createdAt: new Date(data.created_at),
          updatedAt: new Date(data.updated_at),
        });
      } else {
        setUserReview(null);
      }

      return ratingData;
    } catch (error) {
      console.error('Error submitting rating:', error);
      setLoadingAndError(false, error instanceof Error ? error.message : 'Failed to submit rating');
      throw error;
    } finally {
      setLoadingAndError(false, null);
    }
  }, [user, movieId, tvId, mediaType, setUserRating, setUserReview, setLoadingAndError]);

  const deleteRating = useCallback(async () => {
    if (!user) {
      throw new Error('You must be logged in to delete a rating');
    }

    try {
      setLoadingAndError(true, null);
      const response = await authenticatedFetch(
        `/api/ratings?${mediaType}Id=${mediaType === 'movie' ? movieId : tvId}&mediaType=${mediaType}`,
        { method: 'DELETE' }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to delete rating');
      }

      clearRatingAndReview();
    } catch (error) {
      console.error('Error deleting rating:', error);
      setLoadingAndError(false, error instanceof Error ? error.message : 'Failed to delete rating');
      throw error;
    } finally {
      setLoadingAndError(false, null);
    }
  }, [user, movieId, tvId, mediaType, setLoadingAndError, clearRatingAndReview]);

  // Check if media ID has changed and clear state if needed
  useEffect(() => {
    if (!synchronize) return;
    const newMediaId = `${mediaType}-${movieId || tvId}`;
    if (currentMediaId.current && currentMediaId.current !== newMediaId) {
      // Media has changed, clear the previous rating/review
    
      clearRatingAndReview();
    }
    currentMediaId.current = newMediaId;
  }, [movieId, tvId, mediaType, clearRatingAndReview, synchronize]);

  // Clear rating store when component unmounts or media changes
  useEffect(() => {
    if (!synchronize) return;
    return () => {
      // Clear the store when the component unmounts
     
      clearRatingAndReview();
    };
  }, [clearRatingAndReview, synchronize]);

  // Fetch rating when component mounts or when dependencies change
  useEffect(() => {
    if (!synchronize) return;
  
    if (user) {
      fetchRating();
    } else {
      
      clearRatingAndReview();
    }
  }, [user, fetchRating, clearRatingAndReview, synchronize]);

  // Clear store when user changes
  useEffect(() => {
    if (!synchronize) return;
    const currentUserId = user?.id;
    if (currentUserId && userRating && userRating.userId !== currentUserId.toString()) {
      
      clearRatingAndReview();
    }
  }, [user?.id, userRating, clearRatingAndReview, synchronize]);

  return {
    fetchRating,
    submitRating,
    deleteRating,
    isLoading,
    userRating,
    userReview,
    user,
    authLoading,
  };
} 
