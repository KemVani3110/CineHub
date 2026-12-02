import { createHash } from "node:crypto";
import { adminDb, serverTimestamp } from "@/lib/firebase-admin";
import { hasIndexedEpisodeSource } from "@/lib/stream-providers";
import { fetchStreamMetadata } from "@/lib/stream-metadata";

export const MAX_FOLLOWED_SERIES = 50;
const CHECK_INTERVAL = 5 * 60_000;
const RELEASE_LOOKBACK = 90 * 86_400_000;

export const followsFor = (userId: string) =>
  adminDb.collection("series_followers").doc(userId).collection("shows");

interface Episode {
  season_number: number;
  episode_number: number;
  air_date: string | null;
}

interface Series {
  id: number;
  name: string;
  original_name?: string;
  first_air_date?: string;
  seasons: { season_number: number; air_date: string | null }[];
}

interface Follow {
  title: string;
  release: boolean;
  sources: boolean;
  followedAt: number;
  lastChecked?: number;
  sourceCursor?: string;
  released?: string[];
  playable?: string[];
}

const episodeKey = (episode: Episode) => `${episode.season_number}:${episode.episode_number}`;

async function getTmdb<T>(path: string): Promise<T> {
  const key = process.env.NEXT_PUBLIC_TMDB_API_KEY;
  if (!key) throw new Error("TMDB is not configured");
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  url.search = new URLSearchParams({ api_key: key, language: "en-US" }).toString();
  const response = await fetchStreamMetadata(url.toString());
  if (!response.ok) throw new Error("Could not check the series catalog");
  return response.json();
}

function episodeDate(episode: Episode) {
  return episode.air_date ? Date.parse(episode.air_date) : NaN;
}

function episodeLabel(episode: Episode) {
  return `S${episode.season_number} E${episode.episode_number}`;
}

async function refreshFollow(doc: FirebaseFirestore.QueryDocumentSnapshot, userId: string) {
  const initial = doc.data() as Follow;
  if (!initial.release && !initial.sources) return;
  const now = Date.now();
  const series = await getTmdb<Series>(`/tv/${doc.id}`);
  const start = Math.max(initial.followedAt, now - RELEASE_LOOKBACK);
  const firstDay = new Date(start).toISOString().slice(0, 10);
  const today = new Date(now).toISOString().slice(0, 10);
  const knownSeasons = series.seasons.filter((season) => season.season_number > 0)
    .sort((a, b) => a.season_number - b.season_number);
  const startedEarlier = knownSeasons.filter((season) => season.air_date && season.air_date < firstDay).at(-1);
  const recentSeasons = knownSeasons.filter((season) => season.air_date &&
    season.air_date >= firstDay && season.air_date <= today);
  const seasons = startedEarlier ? [startedEarlier, ...recentSeasons] : recentSeasons;
  const seasonResults = await Promise.all(seasons.map((season) =>
    getTmdb<{ episodes: Episode[] }>(`/tv/${doc.id}/season/${season.season_number}`),
  ));
  const eligible = seasonResults.flatMap((season) => season.episodes).filter((episode) =>
    episode.air_date && episode.air_date >= firstDay && episode.air_date < today &&
    episode.episode_number > 0 && episodeDate(episode) + 86_400_000 > initial.followedAt,
  ).sort((a, b) => a.season_number - b.season_number || a.episode_number - b.episode_number);
  const unreleased = eligible.filter((episode) => !initial.released?.includes(episodeKey(episode)));
  const unsourced = eligible.filter((episode) => !initial.playable?.includes(episodeKey(episode)));
  const startIndex = unsourced.findIndex((episode) => episodeKey(episode) === initial.sourceCursor) + 1;
  const sourceCandidates = initial.sources
    ? [...unsourced.slice(startIndex), ...unsourced.slice(0, startIndex)].slice(0, 2)
    : [];
  const found = await Promise.all(sourceCandidates.map(async (episode) =>
    await hasIndexedEpisodeSource({
      mediaType: "tv",
      tmdbId: String(series.id),
      title: series.name,
      originalTitle: series.original_name,
      releaseDate: series.first_air_date,
      seasonNumber: episode.season_number,
      episodeNumber: episode.episode_number,
    }) ? episode : null,
  ));
  const newSources = found.filter((episode): episode is Episode => episode !== null);

  return adminDb.runTransaction(async (transaction) => {
    const followDoc = await transaction.get(doc.ref);
    if (!followDoc.exists) return false;
    const follow = followDoc.data() as Follow;
    if (follow.followedAt !== initial.followedAt) return false;
    const categories = [
      {
        source: "series_release",
        episodes: follow.release ? unreleased.filter((episode) => !follow.released?.includes(episodeKey(episode))) : [],
        sent: follow.released ?? [],
        field: "released" as const,
        singular: "Episode released",
        plural: "episodes released",
      },
      {
        source: "series_source",
        episodes: follow.sources ? newSources.filter((episode) => !follow.playable?.includes(episodeKey(episode))) : [],
        sent: follow.playable ?? [],
        field: "playable" as const,
        singular: "Source available",
        plural: "episodes with sources",
      },
    ];
    const updates: FirebaseFirestore.UpdateData<Follow> = { title: series.name, lastChecked: now };
    const lastCandidate = sourceCandidates.at(-1);
    if (lastCandidate) updates.sourceCursor = episodeKey(lastCandidate);
    const active = categories.filter((category) => category.episodes.length);
    const notifications = await Promise.all(active.map(async (category) => {
      const hash = createHash("sha256").update(`${userId}:${doc.id}:${category.source}`).digest("hex");
      const ref = adminDb.collection("notifications").doc(hash);
      return { category, ref, previous: (await transaction.get(ref)).data() };
    }));
    for (const { category, ref, previous } of notifications) {
      const episodes = previous?.read === false && Array.isArray(previous.metadata?.episodes)
        ? previous.metadata.episodes as Episode[]
        : [];
      const combined = [...new Map([...episodes, ...category.episodes].map((episode) =>
        [episodeKey(episode), episode],
      )).values()].sort((a, b) => a.season_number - b.season_number || a.episode_number - b.episode_number);
      const latest = combined[combined.length - 1];
      const labels = combined.slice(-3).map(episodeLabel).join(", ");
      transaction.set(ref, {
        userId,
        title: series.name,
        message: combined.length === 1 ? `${category.singular} · ${labels}`
          : `${combined.length} ${category.plural} · ${labels}`,
        type: category.source === "series_source" ? "success" : "info",
        source: category.source,
        href: category.source === "series_source"
          ? `/watch-tv/${doc.id}/season/${latest.season_number}/episode/${latest.episode_number}`
          : `/tv/${doc.id}#episode-${latest.season_number}-${latest.episode_number}`,
        metadata: { episodes: combined, seriesId: series.id },
        read: false,
        read_at: null,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
      updates[category.field] = [...category.sent, ...category.episodes.map(episodeKey)]
        .filter((key) => eligible.some((episode) => episodeKey(episode) === key));
    }
    transaction.update(doc.ref, updates);
    return notifications.length > 0;
  });
}

export async function checkFollowedSeries(userId: string) {
  const collection = followsFor(userId);
  const followed = (await collection.get()).docs.filter((doc) => doc.data().release || doc.data().sources);
  if (!followed.length || !collection.parent) return false;
  const syncRef = collection.parent;
  const claimed = await adminDb.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(syncRef);
    const now = Date.now();
    if ((snapshot.data()?.checkAfter ?? 0) > now) return false;
    transaction.set(syncRef, { checkAfter: now + CHECK_INTERVAL }, { merge: true });
    return true;
  });
  if (!claimed) return false;

  const batch = followed.sort((a, b) => (a.data().lastChecked ?? 0) - (b.data().lastChecked ?? 0)).slice(0, 4);
  const refreshed = await Promise.allSettled(batch.map(async (doc) => {
    try {
      return await refreshFollow(doc, userId);
    } catch (error) {
      console.warn("Series notification check failed", doc.id, error instanceof Error ? error.message : "");
      await doc.ref.update({ lastChecked: Date.now() }).catch(() => undefined);
      return false;
    }
  }));
  return refreshed.some((result) => result.status === "fulfilled" && result.value);
}
