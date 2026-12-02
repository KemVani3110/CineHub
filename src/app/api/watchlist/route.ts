import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-helpers";
import { adminDb, serverTimestamp, toIsoString } from "@/lib/firebase-admin";
import { createNotification } from "@/lib/notifications";
import { z } from "zod";

type MediaType = "movie" | "tv";

const entryKey = z.object({
  id: z.number().int().positive().safe(),
  mediaType: z.enum(["movie", "tv"]),
});
const watchStatus = z.enum(["planned", "watching", "watched"]);
const watchlistChanges = z.discriminatedUnion("action", [
  z.object({ action: z.literal("remove"), items: entryKey.array().min(1).max(100) }),
  z.object({ action: z.literal("status"), items: entryKey.array().min(1).max(100), status: watchStatus }),
  z.object({
    action: z.literal("restore"),
    items: entryKey.extend({
      title: z.string().min(1).max(500),
      posterPath: z.string().max(1000),
      addedAt: z.string().datetime(),
      status: watchStatus,
    }).array().min(1).max(100),
  }),
]).refine(({ items }) => new Set(items.map(({ mediaType, id }) => `${mediaType}:${id}`)).size === items.length);

function mediaIdFor(mediaType: MediaType, movieId?: number | null, tvId?: number | null) {
  return mediaType === "movie" ? movieId : tvId;
}

function watchlistDocId(userId: string, mediaType: MediaType, mediaId: number) {
  return `${userId}_${mediaType}_${mediaId}`;
}

function serializeWatchlistItem(data: any) {
  return {
    id: data.movie_id || data.tv_id,
    media_type: data.media_type,
    title: data.title || "",
    poster_path: data.poster_path || "",
    added_at: toIsoString(data.added_at),
    watch_status: watchStatus.safeParse(data.watch_status).data ?? "planned",
  };
}

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { message: error || "Unauthorized" },
        { status: 401 }
      );
    }

    const snapshot = await adminDb
      .collection("watchlists")
      .where("userId", "==", user.id)
      .get();

    const watchlist = snapshot.docs
      .map((doc) => serializeWatchlistItem(doc.data()))
      .sort(
        (a, b) =>
          new Date(b.added_at).getTime() - new Date(a.added_at).getTime()
      );

    return NextResponse.json({ watchlist });
  } catch (error) {
    console.error("Error fetching watchlist:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { message: error || "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const mediaType = body.media_type as MediaType;
    const movieId = body.movie_id ? Number(body.movie_id) : null;
    const tvId = body.tv_id ? Number(body.tv_id) : null;
    const mediaId = Number(mediaIdFor(mediaType, movieId, tvId));

    if (!["movie", "tv"].includes(mediaType) || !mediaId || !body.title) {
      return NextResponse.json(
        { message: "Valid media type, media ID, and title are required" },
        { status: 400 }
      );
    }

    const id = watchlistDocId(user.id, mediaType, mediaId);
    const ref = adminDb.collection("watchlists").doc(id);
    const now = serverTimestamp();
    const created = await adminDb.runTransaction(async (transaction) => {
      if ((await transaction.get(ref)).exists) return false;
      transaction.create(ref, {
        userId: user.id,
        media_key: `${mediaType}:${mediaId}`,
        movie_id: mediaType === "movie" ? mediaId : null,
        tv_id: mediaType === "tv" ? mediaId : null,
        media_type: mediaType,
        title: body.title,
        poster_path: body.poster_path || "",
        added_at: now,
        created_at: now,
        updated_at: now,
      });
      return true;
    });

    if (!created) {
      return NextResponse.json(
        { message: "Item already in watchlist" },
        { status: 409 }
      );
    }

    await createNotification({
      userId: user.id,
      title: "Added to watchlist",
      message: `${body.title} is now saved in your watchlist.`,
      type: "success",
      href: "/watchlist",
      source: "watchlist",
      metadata: {
        mediaType,
        mediaId,
        title: body.title,
      },
    });

    return NextResponse.json(
      {
        message: "Successfully added to watchlist",
        id,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error adding to watchlist:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { user, error } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ message: error || "Unauthorized" }, { status: 401 });
    }

    const changes = watchlistChanges.safeParse(await request.json().catch(() => null));
    if (!changes.success) {
      return NextResponse.json({ message: "Invalid watchlist changes" }, { status: 400 });
    }

    const { data } = changes;
    const collection = adminDb.collection("watchlists");
    const refs = data.items.map(({ mediaType, id }) =>
      collection.doc(watchlistDocId(user.id, mediaType, id))
    );
    const updated = await adminDb.runTransaction(async (transaction) => {
      const records = await transaction.getAll(...refs);
      if (records.some((record) => record.exists && record.get("userId") !== user.id)) return false;
      if (data.action === "status" && records.some((record) => !record.exists)) return false;

      switch (data.action) {
        case "remove":
          refs.forEach((ref) => transaction.delete(ref));
          break;
        case "status":
          refs.forEach((ref) => transaction.update(ref, { watch_status: data.status, updated_at: serverTimestamp() }));
          break;
        case "restore":
          data.items.forEach((item, index) => {
            if (records[index].exists) return;
            const now = serverTimestamp();
            transaction.create(refs[index], {
              userId: user.id,
              media_key: `${item.mediaType}:${item.id}`,
              media_type: item.mediaType,
              movie_id: item.mediaType === "movie" ? item.id : null,
              tv_id: item.mediaType === "tv" ? item.id : null,
              title: item.title,
              poster_path: item.posterPath,
              watch_status: item.status,
              added_at: new Date(item.addedAt),
              created_at: now,
              updated_at: now,
            });
          });
          break;
      }
      return true;
    });
    if (!updated) {
      return NextResponse.json({ message: "Watchlist item not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error changing watchlist:", error);
    return NextResponse.json({ message: "Failed to update watchlist" }, { status: 500 });
  }
}
