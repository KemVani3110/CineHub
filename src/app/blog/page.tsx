import type { Metadata } from "next";
import { Clapperboard } from "lucide-react";
import NewsIndex from "@/components/common/NewsIndex";
import { listPublishedNews } from "@/lib/news-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "News & Reviews",
  description: "Film news, reviews, and behind-the-scenes stories from CineHub.",
  alternates: { canonical: "/blog" },
  openGraph: { title: "News & Reviews | CineHub", description: "Film news, reviews, and behind-the-scenes stories from CineHub.", url: "/blog", type: "website" },
};

export default async function BlogPage() {
  const posts = await listPublishedNews().catch(() => null);
  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-10 sm:space-y-9 sm:px-6 sm:py-14">
      <header className="relative isolate overflow-hidden rounded-3xl border border-teal-300/20 bg-[radial-gradient(ellipse_at_top_right,#185259,transparent_70%),linear-gradient(140deg,#0b1c31,#080e19)] p-6 sm:p-12">
        <Clapperboard aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 -z-10 size-56 -rotate-12 text-teal-200/10 sm:-top-16 sm:right-5 sm:size-80" />
        <p className="mb-3 text-sm font-semibold text-teal-200">CineHub</p>
        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-6xl">News &amp; Reviews</h1>
        <p className="mt-4 max-w-lg text-base text-slate-300 sm:text-lg">Film news, reviews, and behind-the-scenes stories.</p>
      </header>
      {posts ? <NewsIndex posts={posts} /> : <p role="status" className="text-sm text-slate-300">News is temporarily unavailable. Please try again later.</p>}
    </div>
  );
}
