"use client";

import { useState } from "react";
import Link from "@/components/mobile/MobileNavigation";
import { ArrowUpRight, Film, Newspaper, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { NewsImage } from "@/components/common/NewsArticleContent";
import { formatAdminTime } from "@/lib/admin-time";
import { newsCategories, newsCover, newsPath, normalizeNewsText, type NewsPublicCard } from "@/lib/news";
import { cn } from "@/lib/utils";

function NewsCard({ post, featured = false }: { post: NewsPublicCard; featured?: boolean }) {
  const cover = newsCover(post);
  return (
    <Link href={newsPath(post.slug)} className={cn("group grid h-full min-w-0 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/75 transition-colors hover:border-teal-300/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary", featured && "rounded-3xl bg-[linear-gradient(125deg,#0c1627,#123034)] md:grid-cols-[1.2fr_1fr]")}>
      <div className={cn("relative isolate overflow-hidden bg-[radial-gradient(ellipse_at_top_right,#184747,#101827_65%)]", featured ? "aspect-video md:aspect-auto md:min-h-72" : "aspect-video")}>
        {cover ? <NewsImage src={cover} alt={post.coverAlt} priority={featured} className="absolute inset-0 size-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.03]" /> : <Film aria-hidden="true" className="absolute right-8 top-1/2 size-24 -translate-y-1/2 -rotate-12 text-teal-300/30" />}
        {featured && <span className="absolute bottom-4 left-4 rounded-full border border-white/20 bg-slate-950/85 px-3 py-1 text-xs font-semibold text-white">Latest article</span>}
      </div>
      <div className={cn("grid content-start gap-3 p-5", featured && "content-center gap-4 p-5 sm:p-8 lg:p-10")}>
        <p className="text-xs font-semibold text-teal-200">{post.category}</p>
        <h2 className={cn("break-words font-bold leading-tight text-white transition-colors group-hover:text-teal-100", featured ? "text-2xl sm:text-4xl" : "text-xl")}>{post.title}</h2>
        <p className={cn("break-words text-sm leading-relaxed text-slate-300", featured ? "line-clamp-3 sm:text-base" : "line-clamp-2")}>{post.description}</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <p className="flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-slate-400"><span>{post.author}</span><time dateTime={post.publishedAt}>{formatAdminTime(post.publishedAt, "date")}</time></p>
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full border border-slate-700 text-teal-200 group-hover:border-teal-300/60 group-hover:bg-teal-400/10"><ArrowUpRight className="size-4" /></span>
        </div>
      </div>
    </Link>
  );
}

export default function NewsIndex({ posts }: { posts: NewsPublicCard[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const term = normalizeNewsText(query);
  const featured = !term && !category ? posts[0] : null;
  const visible = posts.filter((post) => post !== featured && (!category || post.category === category) &&
    (normalizeNewsText(post.title).includes(term) || normalizeNewsText(post.description).includes(term)));

  if (!posts.length) return <div className="grid justify-items-center gap-3 rounded-3xl border border-slate-800 bg-slate-950/60 px-5 py-14 text-center"><span className="grid size-12 place-items-center rounded-2xl bg-teal-300/10 text-teal-200"><Newspaper aria-hidden="true" className="size-6" /></span><p className="font-medium text-slate-200">No articles yet.</p></div>;

  return (
    <div className="space-y-7">
      <div role="search" aria-label="Search news" className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-teal-200" /><Input type="search" aria-label="Search articles" placeholder="Search by title or summary…" className="h-11 bg-slate-950/65 pl-9" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
        <select aria-label="Category" className="h-11 rounded-lg border border-slate-700 bg-slate-950/65 px-3 text-sm text-slate-200 [color-scheme:dark]" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">All categories</option>
          {newsCategories.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </div>
      {featured && <NewsCard post={featured} featured />}
      {visible.length ? <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map((post) => <li key={post.slug} className="min-w-0"><NewsCard post={post} /></li>)}</ul>
      : !featured && <p role="status" className="rounded-2xl border border-slate-800 px-5 py-8 text-center text-sm text-slate-300">No matching articles.</p>}
    </div>
  );
}
