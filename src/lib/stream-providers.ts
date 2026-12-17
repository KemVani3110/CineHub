export type MediaType = "movie" | "tv";

export interface StreamingSource {
  name: string;
  url: string;
  quality: string;
  type: "iframe" | "video" | "external";
  embed: boolean;
  healthStatus?: "healthy" | "reported";
  reportCount?: number;
  reportReasons?: string[];
  healthMessage?: string | null;
}

export interface StreamProviderLookupInput {
  mediaType: MediaType;
  tmdbId: string;
  imdbId?: string | null;
  title: string;
  originalTitle?: string | null;
  releaseDate?: string | null;
  seasonNumber?: string | number | null;
  episodeNumber?: string | number | null;
  requireExactEpisode?: boolean;
}

type ProviderName = "KKPhim" | "NguonC" | "VSMov" | "OPhim";

type MovieLike = {
  name?: string;
  title?: string;
  origin_name?: string;
  original_name?: string;
  slug?: string;
  year?: string | number;
  quality?: string;
  tmdb?: {
    id?: string | number | null;
    type?: string | null;
    season?: string | number | null;
  };
  imdb?: {
    id?: string | null;
  };
  episodes?: EpisodeServer[];
};

type EpisodeServer = {
  server_name?: string;
  server_data?: EpisodeItem[];
  items?: EpisodeItem[];
};

type EpisodeItem = {
  name?: string;
  slug?: string;
  filename?: string;
  link_embed?: string;
  link_m3u8?: string;
  embed?: string;
};

type DetailResponse = {
  status?: boolean | string;
  movie?: MovieLike;
  data?: {
    item?: MovieLike & { episodes?: EpisodeServer[] };
  };
  episodes?: EpisodeServer[];
};

type SearchResponse = {
  items?: MovieLike[];
  data?: {
    items?: MovieLike[];
  };
};

const LEGACY_STREAMING_SERVICES = {
  movies111: {
    movie: (id: string) => `https://111movies.net/movie/${id}`,
    tv: (id: string, season: string, episode: string) =>
      `https://111movies.net/tv/${id}/${season}/${episode}`,
  },
  // videasy: {
  //   movie: (id: string) => `https://videasy.xyz/movie/${id}`,
  //   tv: (id: string, season: string, episode: string) =>
  //   `https://videasy.xyz/tv/${id}/${season}/${episode}`,
  // },
  multiembed: {
    movie: (id: string) => `https://multiembed.mov/?video_id=${id}&tmdb=1`,
    tv: (id: string, season: string, episode: string) =>
      `https://multiembed.mov/?video_id=${id}&tmdb=1&s=${season}&e=${episode}`,
  },
  embed2: {
    movie: (id: string) => `https://www.2embed.cc/embed/${id}`,
    tv: (id: string, season: string, episode: string) =>
      `https://www.2embed.cc/embedtv/${id}&s=${season}&e=${episode}`,
  },
};

// Full films published by the Vietnam Film Institute, indexed by TMDB movie ID.
const VIETNAM_FILM_INSTITUTE_VIDEOS: Readonly<Partial<Record<string, string>>> = {
  "229557": "0ydYmbQxfjQ", // Đừng đốt
  "276689": "EekirrxwHWQ", // Mùa ổi
  "405114": "-Wu55EY9Cj0", // Cuộc đời của Yến
  "997613": "5QnUoIiWKAk", // Nhà Tiên Tri
};

const PROVIDERS: Array<{
  name: ProviderName;
  baseUrl: string;
  searchPath: (keyword: string) => string;
  detailPath: (slug: string) => string;
  directTmdbPath?: (mediaType: MediaType, tmdbId: string) => string;
}> = [
  {
    name: "KKPhim",
    baseUrl: "https://phimapi.com",
    searchPath: (keyword) => `/v1/api/tim-kiem?keyword=${keyword}&limit=10`,
    detailPath: (slug) => `/v1/api/phim/${slug}`,
    directTmdbPath: (mediaType, tmdbId) => `/tmdb/${mediaType}/${tmdbId}`,
  },
  {
    name: "NguonC",
    baseUrl: "https://phim.nguonc.com/api",
    searchPath: (keyword) => `/films/search?keyword=${keyword}`,
    detailPath: (slug) => `/film/${slug}`,
  },
  {
    name: "VSMov",
    baseUrl: "https://vsmov.com/api",
    searchPath: (keyword) => `/tim-kiem?keyword=${keyword}&limit=10`,
    detailPath: (slug) => `/phim/${slug}`,
  },
  {
    name: "OPhim",
    baseUrl: "https://ophim1.com",
    searchPath: (keyword) => `/v1/api/tim-kiem?keyword=${keyword}&limit=10`,
    detailPath: (slug) => `/v1/api/phim/${slug}`,
  },
];

function normalizeText(value?: string | number | null) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function releaseYear(date?: string | null) {
  const match = String(date || "").match(/\d{4}/);
  return match?.[0] || null;
}

function episodeNumberValue(value?: string | number | null) {
  if (value === undefined || value === null || value === "") return null;
  const match = String(value).match(/\d+/);
  return match ? Number(match[0]) : null;
}

async function fetchJson<T>(url: string, timeoutMs = 8000): Promise<T | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      headers: { accept: "application/json" },
      signal: controller.signal,
      next: { revalidate: 1800 },
    });

    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function buildUrl(baseUrl: string, path: string) {
  return `${baseUrl}${path}`;
}

function responseMovie(detail: DetailResponse) {
  return detail.movie || detail.data?.item || null;
}

function responseEpisodes(detail: DetailResponse) {
  return (
    detail.episodes ||
    detail.movie?.episodes ||
    detail.data?.item?.episodes ||
    []
  );
}

function searchItems(response: SearchResponse | null) {
  return response?.items || response?.data?.items || [];
}

function matchesInput(movie: MovieLike, input: StreamProviderLookupInput) {
  const tmdbId = movie.tmdb?.id ? String(movie.tmdb.id) : null;
  const tmdbType = movie.tmdb?.type || null;
  const imdbId = movie.imdb?.id || null;

  if (input.requireExactEpisode) {
    return tmdbId === input.tmdbId && tmdbType === "tv" &&
      movie.tmdb?.season != null &&
      String(movie.tmdb.season) === String(input.seasonNumber);
  }

  if (tmdbId === input.tmdbId && (!tmdbType || tmdbType === input.mediaType)) {
    return true;
  }

  if (input.imdbId && imdbId === input.imdbId) {
    return true;
  }

  const inputYear = releaseYear(input.releaseDate);
  const movieYear = movie.year ? String(movie.year) : null;
  const inputNames = [input.title, input.originalTitle]
    .map(normalizeText)
    .filter(Boolean);
  const movieNames = [
    movie.name,
    movie.title,
    movie.origin_name,
    movie.original_name,
  ]
    .map(normalizeText)
    .filter(Boolean);
  const nameMatches = inputNames.some((name) => movieNames.includes(name));

  return nameMatches && (!inputYear || !movieYear || inputYear === movieYear);
}

function pickSearchMatch(items: MovieLike[], input: StreamProviderLookupInput) {
  return items.find((item) => matchesInput(item, input)) || null;
}

// function episodeMatches(item: EpisodeItem, input: StreamProviderLookupInput) {
//   if (input.mediaType === "movie") return true;

//   const wanted = episodeNumberValue(input.episodeNumber);
//   if (!wanted) return true;

//   return [item.name, item.slug, item.filename].some((value) => {
//     const normalized = normalizeText(value);
//     return (
//       normalized === String(wanted) ||
//       normalized === `tap ${wanted}` ||
//       normalized.includes(`tap ${wanted}`)
//     );
//   });
// }

function episodeMatches(item: EpisodeItem, input: StreamProviderLookupInput) {
  if (input.mediaType === "movie") return true;

  const wanted = episodeNumberValue(input.episodeNumber);
  if (!wanted) return true;

  return [item.name, item.slug, item.filename].some((value) => {
    const n = normalizeText(value);
    const m = n.match(/tap (\d+)/) || n.match(/^(\d+)$/);
    return m ? Number(m[1]) === wanted : false;
  });
}

function extractSources(
  providerName: ProviderName,
  detail: DetailResponse,
  input: StreamProviderLookupInput,
): StreamingSource[] {
  const movie = responseMovie(detail);
  const quality = movie?.quality || "HD";
  const episodes = responseEpisodes(detail);
  const sources: StreamingSource[] = [];

  episodes.forEach((server) => {
    const items = server.server_data || server.items || [];
    const entry = items.find((item) => episodeMatches(item, input));
    const embedUrl = entry?.link_embed || entry?.embed;
    const m3u8 = entry?.link_m3u8;
    const url =
      embedUrl ||
      (m3u8
        ? `https://player.phimapi.com/player/?url=${encodeURIComponent(m3u8)}`
        : null);

    if (!entry || !url) return;

    const serverName = server.server_name ? ` ${server.server_name}` : "";
    sources.push({
      name: `${providerName}${serverName}`,
      url,
      quality,
      type: "iframe",
      embed: true,
    });
  });

  return sources;
}

async function resolveProviderSources(
  provider: (typeof PROVIDERS)[number],
  input: StreamProviderLookupInput,
) {
  if (provider.directTmdbPath) {
    const directDetail = await fetchJson<DetailResponse>(
      buildUrl(
        provider.baseUrl,
        provider.directTmdbPath(input.mediaType, input.tmdbId),
      ),
    );

    if (directDetail?.movie && matchesInput(directDetail.movie, input)) {
      const directSources = extractSources(provider.name, directDetail, input);
      if (directSources.length) return directSources;
    }
  }

  const keywords = Array.from(
    new Set([input.originalTitle, input.title].filter(Boolean) as string[]),
  );
  let match: MovieLike | null = null;

  for (const keywordValue of keywords) {
    const keyword = encodeURIComponent(keywordValue);
    const searchResponse = await fetchJson<SearchResponse>(
      buildUrl(provider.baseUrl, provider.searchPath(keyword)),
    );
    match = pickSearchMatch(searchItems(searchResponse), input);
    if (match) break;
  }

  if (!match?.slug) return [];

  const detail = await fetchJson<DetailResponse>(
    buildUrl(provider.baseUrl, provider.detailPath(match.slug)),
  );

  const movie = detail ? responseMovie(detail) : null;
  if (!detail || (movie ? !matchesInput(movie, input) : input.requireExactEpisode)) return [];

  return extractSources(provider.name, detail, input);
}

function getLegacyStreamingSources(
  input: StreamSourceCoordinates,
): StreamingSource[] {
  const season = encodeURIComponent(String(input.seasonNumber ?? 1));
  const episode = encodeURIComponent(String(input.episodeNumber ?? 1));
  const id = encodeURIComponent(input.tmdbId);

  if (input.mediaType === "movie") {
    return [
      // {
      //   name: "VidEasy",
      //   url: LEGACY_STREAMING_SERVICES.videasy.movie(id),
      //   quality: "HD",
      //   type: "iframe",
      //   embed: true,
      // },
      {
        name: "Movies111",
        url: LEGACY_STREAMING_SERVICES.movies111.movie(id),
        quality: "HD",
        type: "iframe",
        embed: true,
      },
      {
        name: "MultiEmbed",
        url: LEGACY_STREAMING_SERVICES.multiembed.movie(id),
        quality: "HD",
        type: "iframe",
        embed: true,
      },
      {
        name: "2Embed",
        url: LEGACY_STREAMING_SERVICES.embed2.movie(id),
        quality: "HD",
        type: "iframe",
        embed: true,
      },
    ];
  }

  return [
    // {
    //   name: "VidEasy",
    //   url: LEGACY_STREAMING_SERVICES.videasy.tv(id, season, episode),
    //   quality: "HD",
    //   type: "iframe",
    //   embed: true,
    // },
    {
      name: "Movies111",
      url: LEGACY_STREAMING_SERVICES.movies111.tv(id, season, episode),
      quality: "HD",
      type: "iframe",
      embed: true,
    },
    {
      name: "MultiEmbed",
      url: LEGACY_STREAMING_SERVICES.multiembed.tv(id, season, episode),
      quality: "HD",
      type: "iframe",
      embed: true,
    },
    {
      name: "2Embed",
      url: LEGACY_STREAMING_SERVICES.embed2.tv(id, season, episode),
      quality: "HD",
      type: "iframe",
      embed: true,
    },
  ];
}

export async function resolveVietnameseStreamingSources(
  input: StreamProviderLookupInput,
) {
  const settled = await Promise.allSettled(
    PROVIDERS.map((provider) => resolveProviderSources(provider, input)),
  );

  return settled.flatMap((result) =>
    result.status === "fulfilled" ? result.value : [],
  );
}

export async function hasIndexedEpisodeSource(input: StreamProviderLookupInput) {
  const sources = await resolveVietnameseStreamingSources({
    ...input,
    requireExactEpisode: true,
  });
  return sources.some((source) => /^https?:\/\//i.test(source.url));
}

type StreamSourceCoordinates = Pick<
  StreamProviderLookupInput,
  "mediaType" | "tmdbId" | "seasonNumber" | "episodeNumber"
>;

export function getFallbackStreamingSources(input: StreamSourceCoordinates) {
  const id = encodeURIComponent(input.tmdbId);
  const season = encodeURIComponent(String(input.seasonNumber ?? 1));
  const episode = encodeURIComponent(String(input.episodeNumber ?? 1));
  const isMovie = input.mediaType === "movie";
  const vietnamFilmVideo = isMovie
    ? VIETNAM_FILM_INSTITUTE_VIDEOS[input.tmdbId]
    : undefined;

  const sources: StreamingSource[] = [
    ...getLegacyStreamingSources(input),
    {
      name: "VidSrc",
      url: isMovie
        ? `https://embed.vidsrc.pk/movies/${id}`
        : `https://embed.vidsrc.pk/tv/${id}/${season}/${episode}`,
      quality: "Auto",
      type: "iframe",
      embed: true,
    },
  ];

  if (vietnamFilmVideo) {
    sources.push({
      name: "Vietnam Film Institute (YouTube)",
      url: `https://www.youtube.com/watch?v=${vietnamFilmVideo}`,
      quality: "HD",
      type: "external",
      embed: false,
    });
  }

  return sources;
}

export function withFallbackStreamingSources(
  input: StreamSourceCoordinates,
  resolved: StreamingSource[] = [],
) {
  const urls = new Set(resolved.map((source) => source.url));
  return [...resolved, ...getFallbackStreamingSources(input).filter((source) => !urls.has(source.url))];
}

export async function getStreamingSources(input: StreamProviderLookupInput) {
  const vietnameseSources = await resolveVietnameseStreamingSources(input);
  return withFallbackStreamingSources(input, vietnameseSources);
}
