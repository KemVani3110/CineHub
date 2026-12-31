import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-helpers";
import { adminDb, toIsoString } from "@/lib/firebase-admin";
import { RECOMMENDATION_FEEDBACK_COLLECTION, recommendationFeedbackKey, type RecommendationFeedback } from "@/lib/recommendation-feedback";

const feedbackFor = (uid: string) => adminDb.collection("users").doc(uid).collection(RECOMMENDATION_FEEDBACK_COLLECTION);

function latestDate(data: any) {
  return (
    toIsoString(data.updated_at) ||
    toIsoString(data.created_at) ||
    toIsoString(data.added_at) ||
    ""
  );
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

    if (request.nextUrl.searchParams.get("feedback") === "only") {
      const snapshot = await feedbackFor(user.id).get();
      return NextResponse.json({ feedback: snapshot.docs.map((doc) => doc.data()) });
    }

    const [ratingsSnapshot, favoriteActorsSnapshot, feedbackSnapshot] = await Promise.all([
      adminDb.collection("ratings").where("userId", "==", user.id).get(),
      adminDb.collection("favorite_actors").where("userId", "==", user.id).get(),
      feedbackFor(user.id).get(),
    ]);

    const ratings = ratingsSnapshot.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          mediaType: data.media_type === "tv" ? "tv" : "movie",
          mediaId: Number(data.media_type === "tv" ? data.tv_id : data.movie_id),
          rating: Number(data.rating || 0),
          updatedAt: latestDate(data),
        };
      })
      .filter((item) => item.mediaId && item.rating >= 4)
      .sort((a, b) => {
        if (b.rating !== a.rating) return b.rating - a.rating;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      })
      .slice(0, 6);

    const favoriteActors = favoriteActorsSnapshot.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          actorId: Number(data.actor_id),
          name: data.name || "Favorite actor",
          profilePath: data.profile_path || "",
          addedAt: latestDate(data),
        };
      })
      .filter((item) => item.actorId)
      .sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime())
      .slice(0, 6);

    return NextResponse.json({
      ratings,
      favoriteActors,
      feedback: feedbackSnapshot.docs.map((doc) => doc.data()),
      summary: {
        highRatings: ratings.length,
        favoriteActors: favoriteActors.length,
      },
    });
  } catch (error) {
    console.error("Recommendation signals error:", error);
    return NextResponse.json(
      { message: "Failed to load recommendation signals" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: "Sign in to update recommendations." }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body || (body.mediaType !== "movie" && body.mediaType !== "tv") ||
    !Number.isSafeInteger(body.mediaId) || body.mediaId < 1 ||
    (body.status !== null && body.status !== "dismissed" && body.status !== "watched")) {
    return NextResponse.json({ message: "Invalid recommendation feedback." }, { status: 400 });
  }

  const { mediaId, mediaType, status } = body;
  const ref = feedbackFor(user.id).doc(recommendationFeedbackKey({ mediaId, mediaType }));
  try {
    if (status === null) {
      await ref.delete();
    } else {
      const genreIds: number[] = Array.isArray(body.genreIds)
        ? [...new Set<number>(body.genreIds.filter((id: unknown): id is number => typeof id === "number" && Number.isSafeInteger(id) && id > 0))].slice(0, 8)
        : [];
      const title = typeof body.title === "string" ? body.title.trim().slice(0, 200) : "";
      const feedback: RecommendationFeedback = { mediaId, mediaType, status, genreIds, title, updatedAt: Date.now() };
      await ref.set(feedback);
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Could not save recommendation feedback." }, { status: 500 });
  }
}
