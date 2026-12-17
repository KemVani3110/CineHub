import type { Metadata } from "next";
import Link from "@/components/mobile/MobileNavigation";
import { Flag, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import CommunityReviews, { type ReviewEntry } from "@/components/admin/CommunityReviews";
import { requireAdminPageSession } from "@/lib/admin-page-session";
import { adminDb, toIsoString } from "@/lib/firebase-admin";

export const metadata: Metadata = { title: "Community Reviews | CineHub Admin" };

const reviewLimit = 60;

async function getRecentReviews(): Promise<ReviewEntry[]> {
  const reviews = await adminDb.collection("reviews").orderBy("created_at", "desc").limit(reviewLimit).get();
  if (reviews.empty) return [];

  const ratings = adminDb.collection("ratings");
  const related = await adminDb.getAll(...reviews.docs.map((doc) => ratings.doc(doc.id)), { fieldMask: ["title"] }).catch(() => []);
  const titles = new Map(related.map((doc) => [doc.id, doc.get("title") as unknown]));

  return reviews.docs.map((doc) => {
    const data = doc.data();
    const mediaType = data.media_type === "movie" || data.media_type === "tv" ? data.media_type : null;
    const mediaId = Number(mediaType === "movie" ? data.movie_id : data.tv_id);
    const title = data.title || titles.get(doc.id);
    return {
      id: doc.id,
      title: typeof title === "string" ? title.trim() : "",
      mediaType,
      mediaId: mediaType && Number.isSafeInteger(mediaId) && mediaId > 0 ? mediaId : null,
      author: typeof data.user_name === "string" && data.user_name.trim() ? data.user_name : "Anonymous",
      content: typeof data.content === "string" ? data.content : "",
      rating: typeof data.rating === "number" && data.rating >= 1 && data.rating <= 5 ? data.rating : null,
      date: data.created_at ? toIsoString(data.created_at) : null,
    };
  });
}

export default async function CommunityReviewsPage() {
  await requireAdminPageSession();
  const reviews = await getRecentReviews().catch(() => null);

  return (
    <div className="container mx-auto space-y-6 px-4 py-6">
      <header className="flex flex-wrap items-start gap-3">
        <div className="shrink-0 rounded-xl bg-primary/10 p-3 text-primary"><Star className="size-6 sm:size-7" aria-hidden="true" /></div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Community Reviews</h1>
          <p className="mt-1 text-sm leading-relaxed text-slate-400">Read the latest {reviewLimit} community reviews and filter by title, author, or score.</p>
        </div>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Button asChild variant="outline"><Link href="/moderation?queue=reviews"><Flag aria-hidden="true" />Reports</Link></Button>
          <Button asChild variant="outline"><Link href="/moderation?queue=escalated">Admin handoffs</Link></Button>
        </div>
      </header>
      {reviews ? <CommunityReviews reviews={reviews} /> : (
        <p role="alert" className="rounded-xl border border-slate-800 bg-slate-950/75 p-4 text-sm text-rose-200">Could not load community reviews. Refresh the page to try again.</p>
      )}
    </div>
  );
}
