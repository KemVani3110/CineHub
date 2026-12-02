import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-helpers";
import { adminDb, numericIdFromUid, serverTimestamp, toIsoString } from "@/lib/firebase-admin";
import { z } from "zod";

const historyChanges = z.object({
  items: z.array(z.object({
    mediaType: z.enum(["movie", "tv"]),
    mediaId: z.number().int().positive().safe(),
    hiddenFromContinue: z.boolean().optional(),
    markedWatched: z.boolean().optional(),
  }).refine((item) => item.hiddenFromContinue !== undefined || item.markedWatched !== undefined)).min(1).max(100),
}).refine(({ items }) =>
  new Set(items.map(({ mediaType, mediaId }) => `${mediaType}:${mediaId}`)).size === items.length
);

function getMediaValue(mediaType: string, movieId?: number | null, tvId?: number | null) {
  return mediaType === "movie" ? movieId : tvId;
}

function historyDocId(userId: string, mediaType: string, mediaId: number) {
  return `${userId}_${mediaType}_${mediaId}`;
}

function serializeHistory(doc: FirebaseFirestore.QueryDocumentSnapshot | FirebaseFirestore.DocumentSnapshot) {
  const data = doc.data() || {};
  return {
    id: data.numeric_id || numericIdFromUid(doc.id),
    user_id: data.userId,
    media_type: data.media_type,
    movie_id: data.movie_id || null,
    tv_id: data.tv_id || null,
    title: data.title || "",
    poster_path: data.poster_path || "",
    watched_at: toIsoString(data.watched_at),
    current_season: data.current_season ?? null,
    current_episode: data.current_episode || null,
    hidden_from_continue: data.hidden_from_continue === true,
    marked_watched: data.marked_watched === true,
    created_at: toIsoString(data.created_at),
    updated_at: toIsoString(data.updated_at),
  };
}

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: error || "Unauthorized" }, { status: 401 });
    }

    const snapshot = await adminDb
      .collection("watch_history")
      .where("userId", "==", user.id)
      .get();

    const history = snapshot.docs
      .map(serializeHistory)
      .sort(
        (a, b) =>
          new Date(b.watched_at).getTime() - new Date(a.watched_at).getTime()
      );

    return NextResponse.json(history);
  } catch (error) {
    console.error("Error fetching history:", error);
    return NextResponse.json(
      { error: "Failed to fetch history" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return upsertHistory(request);
}

export async function PUT(request: NextRequest) {
  return upsertHistory(request);
}

export async function PATCH(request: NextRequest) {
  try {
    const { user, error } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: error || "Unauthorized" }, { status: 401 });
    }

    const changes = historyChanges.safeParse(await request.json().catch(() => null));
    if (!changes.success) {
      return NextResponse.json({ error: "Invalid history changes" }, { status: 400 });
    }

    const collection = adminDb.collection("watch_history");
    const refs = changes.data.items.map(({ mediaType, mediaId }) =>
      collection.doc(historyDocId(user.id, mediaType, mediaId))
    );
    const updated = await adminDb.runTransaction(async (transaction) => {
      const records = await transaction.getAll(...refs);
      if (records.some((record) => !record.exists || record.get("userId") !== user.id)) return false;

      changes.data.items.forEach(({ hiddenFromContinue, markedWatched }, index) => {
        transaction.update(refs[index], {
          ...(hiddenFromContinue !== undefined ? { hidden_from_continue: hiddenFromContinue } : {}),
          ...(markedWatched !== undefined ? { marked_watched: markedWatched } : {}),
          updated_at: serverTimestamp(),
        });
      });
      return true;
    });
    if (!updated) {
      return NextResponse.json({ error: "History record not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error changing history:", error);
    return NextResponse.json({ error: "Failed to update history" }, { status: 500 });
  }
}

async function upsertHistory(request: NextRequest) {
  try {
    const { user, error } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: error || "Unauthorized" }, { status: 401 });
    }

    const {
      mediaType,
      movieId,
      tvId,
      title,
      posterPath,
      currentSeason,
      currentEpisode,
    } = await request.json();
    const mediaId = Number(getMediaValue(mediaType, movieId, tvId));

    if (!["movie", "tv"].includes(mediaType) || !Number.isSafeInteger(mediaId) || mediaId < 1) {
      return NextResponse.json(
        { error: "Valid media type and media ID are required" },
        { status: 400 }
      );
    }

    const now = serverTimestamp();
    const ref = adminDb
      .collection("watch_history")
      .doc(historyDocId(user.id, mediaType, mediaId));

    await adminDb.runTransaction(async (transaction) => {
      const previous = (await transaction.get(ref)).data();
      const season = mediaType === "tv" && Number.isSafeInteger(currentSeason) && currentSeason >= 0
        ? currentSeason
        : null;
      const episode = mediaType === "tv" && Number.isSafeInteger(currentEpisode) && currentEpisode > 0
        ? currentEpisode
        : null;
      const changedEpisode = previous && mediaType === "tv" &&
        (previous.current_season !== season || previous.current_episode !== episode);

      transaction.set(ref, {
        userId: user.id,
        numeric_id: numericIdFromUid(historyDocId(user.id, mediaType, mediaId)),
        media_key: `${mediaType}:${mediaId}`,
        media_type: mediaType,
        movie_id: mediaType === "movie" ? mediaId : null,
        tv_id: mediaType === "tv" ? mediaId : null,
        title: title || "",
        poster_path: posterPath || "",
        current_season: season,
        current_episode: episode,
        ...(changedEpisode ? { marked_watched: false } : {}),
        watched_at: now,
        updated_at: now,
        created_at: previous?.created_at ?? now,
      }, { merge: true });
    });

    const updated = await ref.get();
    return NextResponse.json(serializeHistory(updated));
  } catch (error) {
    console.error("Error updating history:", error);
    return NextResponse.json(
      { error: "Failed to update history" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { user, error } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: error || "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      const snapshot = await adminDb
        .collection("watch_history")
        .where("userId", "==", user.id)
        .get();

      const batch = adminDb.batch();
      snapshot.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();

      return NextResponse.json({ success: true });
    }

    const snapshot = await adminDb
      .collection("watch_history")
      .where("userId", "==", user.id)
      .where("numeric_id", "==", Number(id))
      .get();

    if (snapshot.empty) {
      return NextResponse.json({ error: "History record not found" }, { status: 404 });
    }

    const batch = adminDb.batch();
    snapshot.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting history:", error);
    return NextResponse.json(
      { error: "Failed to delete history" },
      { status: 500 }
    );
  }
}
