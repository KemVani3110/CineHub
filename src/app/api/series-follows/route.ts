import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-helpers";
import { adminDb } from "@/lib/firebase-admin";
import { checkFollowedSeries, followsFor, MAX_FOLLOWED_SERIES } from "@/lib/series-follows";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: "Sign in to follow TV shows." }, { status: 401 });

  try {
    const snapshot = await followsFor(user.id).get();
    return NextResponse.json({
      follows: snapshot.docs.map((doc) => ({
        id: Number(doc.id),
        title: doc.data().title,
        release: Boolean(doc.data().release),
        sources: Boolean(doc.data().sources),
      })),
    });
  } catch {
    return NextResponse.json({ message: "Could not load followed shows." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: "Sign in to follow TV shows." }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body || !Number.isSafeInteger(body.id) || body.id < 1 || typeof body.followed !== "boolean" ||
      (body.followed && (typeof body.title !== "string" || !body.title.trim() ||
        typeof body.release !== "boolean" || typeof body.sources !== "boolean"))) {
    return NextResponse.json({ message: "Invalid TV show or preferences." }, { status: 400 });
  }

  const collection = followsFor(user.id);
  const ref = collection.doc(String(body.id));
  try {
    if (!body.followed) {
      await ref.delete();
    } else {
      const saved = await adminDb.runTransaction(async (transaction) => {
        const exists = (await transaction.get(ref)).exists;
        if (!exists && (await transaction.get(collection.limit(MAX_FOLLOWED_SERIES))).size >= MAX_FOLLOWED_SERIES) return false;
        transaction.set(ref, {
          title: body.title.trim().slice(0, 200),
          release: body.release,
          sources: body.sources,
          ...(exists ? {} : { followedAt: Date.now() }),
        }, { merge: true });
        return true;
      });
      if (!saved) return NextResponse.json({ message: `You can follow up to ${MAX_FOLLOWED_SERIES} series.` }, { status: 409 });
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Could not save notification preferences." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: "Sign in to check your followed shows." }, { status: 401 });
  try {
    const updated = await checkFollowedSeries(user.id);
    return NextResponse.json({ updated });
  } catch {
    return NextResponse.json({ message: "Could not check followed shows." }, { status: 500 });
  }
}
