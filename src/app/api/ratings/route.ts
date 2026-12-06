import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-helpers";
import { adminDb, numericIdFromUid, serverTimestamp, toIsoString } from "@/lib/firebase-admin";
import { reviewVisibility } from "@/lib/review-moderation-store";

type MediaType = "movie" | "tv";
const maxReviewLength = 10000;

function isValidMedia(mediaType: MediaType, mediaId: number) {
  return (mediaType === "movie" || mediaType === "tv") && Number.isSafeInteger(mediaId) && mediaId > 0;
}

function getMediaParams(searchParams: URLSearchParams) {
  const mediaType = (searchParams.get("mediaType") || "movie") as MediaType;
  const movieId = searchParams.get("movieId");
  const tvId = searchParams.get("tvId");
  const mediaId = Number(mediaType === "movie" ? movieId : tvId);

  return { mediaType, mediaId };
}

function docId(userId: string, mediaType: MediaType, mediaId: number) {
  return `${userId}_${mediaType}_${mediaId}`;
}

function serializeRating(id: string, data: any, reviewData?: any) {
  return {
    id: data.numeric_id || numericIdFromUid(id),
    user_id: data.numeric_user_id || numericIdFromUid(data.userId || ""),
    movie_id: data.movie_id || null,
    tv_id: data.tv_id || null,
    media_type: data.media_type,
    rating: data.rating,
    title: data.title || reviewData?.title || null,
    created_at: toIsoString(data.created_at),
    updated_at: toIsoString(data.updated_at),
    review: reviewData?.content || null,
    review_id: reviewData?.content ? reviewData.numeric_id || numericIdFromUid(id) : null,
    review_created_at: reviewData ? toIsoString(reviewData.created_at) : null,
    review_updated_at: reviewData ? toIsoString(reviewData.updated_at) : null,
    review_is_edited: Boolean(reviewData?.is_edited),
    review_hidden: Boolean(reviewData?.moderation_hidden),
  };
}

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: error || "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    if (searchParams.get("mine") === "1") {
      const [ratings, reviews] = await Promise.all([
        adminDb.collection("ratings").where("userId", "==", user.id).get(),
        adminDb.collection("reviews").where("userId", "==", user.id).get(),
      ]);
      const reviewsById = new Map(reviews.docs.map((doc) => [doc.id, doc.data()]));
      const entries = ratings.docs
        .map((doc) => serializeRating(doc.id, doc.data(), reviewsById.get(doc.id)))
        .sort((first, second) => Date.parse(second.updated_at) - Date.parse(first.updated_at));
      return NextResponse.json({ ratings: entries });
    }
    const { mediaType, mediaId } = getMediaParams(searchParams);

    if (!isValidMedia(mediaType, mediaId)) {
      return NextResponse.json(
        { error: "Movie ID or TV ID is required" },
        { status: 400 }
      );
    }

    const id = docId(user.id, mediaType, mediaId);
    const [ratingDoc, reviewDoc] = await adminDb.getAll(
      adminDb.collection("ratings").doc(id),
      adminDb.collection("reviews").doc(id),
    );

    if (!ratingDoc.exists) {
      return NextResponse.json(null);
    }

    return NextResponse.json(
      serializeRating(id, ratingDoc.data(), reviewDoc.exists ? reviewDoc.data() : undefined)
    );
  } catch (error) {
    console.error("Error fetching rating:", error);
    return NextResponse.json(
      { error: "Could not load the rating" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: error || "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const mediaType = (body.mediaType || "movie") as MediaType;
    const mediaId = Number(mediaType === "movie" ? body.movieId : body.tvId);
    const rating = typeof body.rating === "number" || typeof body.rating === "string"
      ? Number(body.rating)
      : NaN;

    if (!isValidMedia(mediaType, mediaId)) {
      return NextResponse.json(
        { error: "Movie ID or TV ID is required" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ error: "Invalid rating value" }, { status: 400 });
    }

    if (body.review !== undefined && (typeof body.review !== "string" || body.review.trim().length > maxReviewLength)) {
      return NextResponse.json({ error: `A review can be up to ${maxReviewLength} characters.` }, { status: 400 });
    }

    const id = docId(user.id, mediaType, mediaId);
    const now = serverTimestamp();
    const ratingRef = adminDb.collection("ratings").doc(id);
    const reviewRef = adminDb.collection("reviews").doc(id);

    const mediaFields = {
      userId: user.id,
      numeric_user_id: numericIdFromUid(user.id),
      numeric_id: numericIdFromUid(id),
      media_key: `${mediaType}:${mediaId}`,
      movie_id: mediaType === "movie" ? mediaId : null,
      tv_id: mediaType === "tv" ? mediaId : null,
      media_type: mediaType,
      rating,
      updated_at: now,
    };
    const content = typeof body.review === "string" && body.review.trim();
    const title = typeof body.title === "string" && body.title.trim().slice(0, 350);

    const savedRating = await adminDb.runTransaction(async (transaction) => {
      const [ratingDoc, reviewDoc] = await transaction.getAll(ratingRef, reviewRef);
      const previousRating = ratingDoc.data();
      const previousReview = reviewDoc.data();
      const hidden = previousReview ? previousReview.moderation_hidden === true
        : Boolean(content && (await transaction.get(reviewVisibility(id))).exists);
      const ratingData = {
        ...mediaFields,
        ...(title ? { title } : {}),
        created_at: previousRating?.created_at || now,
      };
      transaction.set(ratingRef, ratingData, { merge: true });

      let savedReview = previousReview;
      if (content || previousReview) {
        const nextContent = content || previousReview?.content;
        savedReview = {
          ...mediaFields,
          content: nextContent || "",
          is_edited: Boolean(previousReview?.is_edited || (previousReview && previousReview.content !== nextContent)),
          user_name: user.name || "Anonymous",
          user_image: user.avatar || "",
          created_at: previousReview?.created_at || now,
          moderation_hidden: hidden,
        };
        transaction.set(reviewRef, savedReview, { merge: true });
      }

      return serializeRating(id, { ...previousRating, ...ratingData }, savedReview);
    });

    return NextResponse.json(savedRating);
  } catch (error) {
    console.error("Error submitting rating:", error);
    return NextResponse.json(
      { error: "Could not save the rating" },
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
    const { mediaType, mediaId } = getMediaParams(searchParams);

    if (!isValidMedia(mediaType, mediaId)) {
      return NextResponse.json(
        { error: "Movie ID or TV ID is required" },
        { status: 400 }
      );
    }

    const id = docId(user.id, mediaType, mediaId);
    const batch = adminDb.batch();
    batch.delete(adminDb.collection("ratings").doc(id));
    batch.delete(adminDb.collection("reviews").doc(id));
    await batch.commit();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting rating:", error);
    return NextResponse.json(
      { error: "Could not remove the rating" },
      { status: 500 }
    );
  }
}
