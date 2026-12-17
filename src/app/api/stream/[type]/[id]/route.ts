import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb, numericIdFromUid, serverTimestamp } from "@/lib/firebase-admin";
import { applySourceHealth, getSourceHealthMap } from "@/lib/source-health";
import { getStreamingSources } from "@/lib/stream-providers";
import { fetchStreamMetadata } from "@/lib/stream-metadata";
import type { TMDBGenre } from "@/types/tmdb";

interface StreamMediaMetadata {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  imdb_id?: string | null;
  external_ids?: { imdb_id?: string | null };
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average: number;
  genres: TMDBGenre[];
  runtime?: number;
  episode_run_time?: number[];
  number_of_seasons?: number;
  number_of_episodes?: number;
}

async function getOptionalFirebaseUid(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const sessionCookie = request.cookies.get("__session")?.value;

  try {
    if (authHeader?.startsWith("Bearer ")) {
      const decoded = await adminAuth.verifyIdToken(authHeader.split(" ")[1]);
      return decoded.uid;
    }

    if (sessionCookie) {
      const decoded = await adminAuth.verifySessionCookie(sessionCookie, true);
      return decoded.uid;
    }
  } catch {
    return null;
  }

  return null;
}

async function upsertWatchHistory(
  userId: string,
  type: "movie" | "tv",
  id: string,
  title: string,
  posterPath: string | null
) {
  const mediaId = Number(id);
  const docId = `${userId}_${type}_${mediaId}`;
  const now = serverTimestamp();

  await adminDb.collection("watch_history").doc(docId).set(
    {
      userId,
      numeric_id: numericIdFromUid(docId),
      media_key: `${type}:${mediaId}`,
      media_type: type,
      movie_id: type === "movie" ? mediaId : null,
      tv_id: type === "tv" ? mediaId : null,
      title,
      poster_path: posterPath || "",
      watched_at: now,
      updated_at: now,
      created_at: now,
    },
    { merge: true }
  );
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ type: string; id: string }> }
) {
  try {
    const { type, id } = await context.params;
    const url = new URL(request.url);
    const season = url.searchParams.get('season') || '1';
    const episode = url.searchParams.get('episode') || '1';
    if (!type || !id || typeof type !== 'string' || typeof id !== 'string') {
      return NextResponse.json(
        { message: "Type and ID are required" },
        { status: 400 }
      );
    }

    // Validate media type
    if (!["movie", "tv"].includes(type)) {
      return NextResponse.json(
        { error: "Invalid media type" },
        { status: 400 }
      );
    }

    // Check TMDB API key
    const tmdbApiKey = process.env.NEXT_PUBLIC_TMDB_API_KEY;
    if (!tmdbApiKey) {
      console.error("TMDB API key is not configured");
      return NextResponse.json(
        { error: "TMDB API key is not configured" },
        { status: 500 }
      );
    }

    // Get media details from TMDB, including IMDb IDs when available for safer provider matching.
    const tmdbUrl = `https://api.themoviedb.org/3/${type}/${id}?api_key=${tmdbApiKey}&append_to_response=external_ids`;
 
    const mediaData = await fetchStreamMetadata<StreamMediaMetadata>(tmdbUrl);
    const title = mediaData.title || mediaData.name || "";

    const uid = await getOptionalFirebaseUid(request);
    if (uid) {
      await upsertWatchHistory(
        uid,
        type as "movie" | "tv",
        id,
        title,
        mediaData.poster_path
      );
    }

    const imdbId =
      type === "movie"
        ? mediaData.imdb_id
        : mediaData.external_ids?.imdb_id;

    const streamingSources = await getStreamingSources({
      mediaType: type as "movie" | "tv",
      tmdbId: id,
      imdbId,
      title,
      originalTitle: mediaData.original_title || mediaData.original_name,
      releaseDate: mediaData.release_date || mediaData.first_air_date,
      seasonNumber: type === "tv" ? season : null,
      episodeNumber: type === "tv" ? episode : null,
    });

    const sourceHealthMap = await getSourceHealthMap({
      mediaType: type as "movie" | "tv",
      mediaId: Number(id),
      seasonNumber: type === "tv" ? season : null,
      episodeNumber: type === "tv" ? episode : null,
    });
    const rankedSources = applySourceHealth(streamingSources, sourceHealthMap);

    // Return multiple streaming sources
    return NextResponse.json({
      success: true,
      sources: rankedSources,
      mediaInfo: {
        id: mediaData.id,
        title,
        overview: mediaData.overview,
        poster_path: mediaData.poster_path,
        backdrop_path: mediaData.backdrop_path,
        release_date: mediaData.release_date || mediaData.first_air_date,
        vote_average: mediaData.vote_average,
        genres: mediaData.genres,
        runtime: mediaData.runtime || mediaData.episode_run_time?.[0],
        ...(type === 'tv' && {
          season_number: parseInt(season),
          episode_number: parseInt(episode),
          number_of_seasons: mediaData.number_of_seasons,
          number_of_episodes: mediaData.number_of_episodes
        })
      },
      streamingInfo: {
        type,
        id,
        ...(type === 'tv' && { season, episode })
      }
    });
  } catch (error) {
    console.error("Stream API error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal Server Error" },
      { status: 500 }
    );
  }
} 
