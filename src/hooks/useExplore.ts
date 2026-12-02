import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { discoverMovies, discoverTVShows, fetchGenres } from '@/services/tmdb';
import { useExploreStore, type ExploreFilters } from '@/store/exploreStore';

const getDiscoverParams = (
  activeTab: 'movie' | 'tv',
  filters: ExploreFilters,
  page: number = 1
) => {
  const sortFields = {
    popularity: 'popularity',
    rating: 'vote_average',
    date: activeTab === 'movie' ? 'primary_release_date' : 'first_air_date',
    title: activeTab === 'movie' ? 'title' : 'name',
  };
  const params: Record<string, string | number | boolean> = {
    page,
    sort_by: `${sortFields[filters.sortBy]}.${filters.sortOrder}`,
    'vote_average.gte': filters.rating,
    include_adult: false,
    include_video: false,
    language: 'en-US',
  };

  if (filters.genres.length > 0) {
    params.with_genres = filters.genres.join(',');
  }

  if (filters.originalLanguage) {
    params.with_original_language = filters.originalLanguage;
  }

  if (activeTab === 'movie') {
    if (filters.year) {
      params.primary_release_year = filters.year;
    }
    if (filters.runtime.min) {
      params['with_runtime.gte'] = filters.runtime.min;
    }
    if (filters.runtime.max) {
      params['with_runtime.lte'] = filters.runtime.max;
    }
    if (filters.releaseDate.from) {
      params['primary_release_date.gte'] = filters.releaseDate.from;
    }
    if (filters.releaseDate.to) {
      params['primary_release_date.lte'] = filters.releaseDate.to;
    }
  } else {
    if (filters.year) {
      params.first_air_date_year = filters.year;
    }
    if (filters.runtime.min) {
      params['with_runtime.gte'] = filters.runtime.min;
    }
    if (filters.runtime.max) {
      params['with_runtime.lte'] = filters.runtime.max;
    }
    if (filters.releaseDate.from) {
      params['first_air_date.gte'] = filters.releaseDate.from;
    }
    if (filters.releaseDate.to) {
      params['first_air_date.lte'] = filters.releaseDate.to;
    }
  }

  return params;
};

export const useExplore = () => {
  const { activeTab, filters } = useExploreStore();

  const { data: genres } = useQuery({
    queryKey: ['genres', activeTab],
    queryFn: () => fetchGenres(activeTab),
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  const {
    data: movieData,
    fetchNextPage: fetchNextMoviePage,
    hasNextPage: hasNextMoviePage,
    isFetchingNextPage: isFetchingNextMoviePage,
    isLoading: isMovieLoading,
    isError: isMovieError,
    isFetchNextPageError: isMovieNextPageError,
    refetch: refetchMovies
  } = useInfiniteQuery({
    queryKey: ['discover', 'movie', filters],
    queryFn: ({ pageParam = 1 }) => {
      const params = getDiscoverParams('movie', filters, pageParam as number);
      return discoverMovies(params, true);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      if (lastPage.page && lastPage.page < Math.min(lastPage.total_pages ?? 0, 500)) {
        return lastPage.page + 1;
      }
      return undefined;
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    enabled: activeTab === 'movie',
    refetchOnWindowFocus: false,
    refetchOnMount: true,
    refetchOnReconnect: false,
  });

  const {
    data: tvData,
    fetchNextPage: fetchNextTVPage,
    hasNextPage: hasNextTVPage,
    isFetchingNextPage: isFetchingNextTVPage,
    isLoading: isTVLoading,
    isError: isTVError,
    isFetchNextPageError: isTVNextPageError,
    refetch: refetchTV
  } = useInfiniteQuery({
    queryKey: ['discover', 'tv', filters],
    queryFn: ({ pageParam = 1 }) => {
      const params = getDiscoverParams('tv', filters, pageParam as number);
      return discoverTVShows(params, true);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      if (lastPage.page && lastPage.page < Math.min(lastPage.total_pages ?? 0, 500)) {
        return lastPage.page + 1;
      }
      return undefined;
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    enabled: activeTab === 'tv',
    refetchOnWindowFocus: false,
    refetchOnMount: true,
    refetchOnReconnect: false,
  });

  const results = activeTab === 'movie' 
    ? movieData?.pages.flatMap((page) => page.results) || []
    : tvData?.pages.flatMap((page) => page.results) || [];

  // Deduplicate results based on ID
  const uniqueResults = results.filter((item, index, self) => 
    item && index === self.findIndex((t) => t && t.id === item.id)
  );

  return {
    data: uniqueResults,
    genres,
    isLoading: activeTab === 'movie' ? isMovieLoading : isTVLoading,
    isError: activeTab === 'movie' ? isMovieError : isTVError,
    pageError: activeTab === 'movie' ? isMovieNextPageError : isTVNextPageError,
    refetch: activeTab === 'movie' ? refetchMovies : refetchTV,
    loadMore: activeTab === 'movie' ? fetchNextMoviePage : fetchNextTVPage,
    hasMore: activeTab === 'movie' ? hasNextMoviePage : hasNextTVPage,
    isFetchingMore: activeTab === 'movie' ? isFetchingNextMoviePage : isFetchingNextTVPage,
  };
};
