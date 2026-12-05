import type { Metadata } from "next";
import Link from "next/link";
import NewsStudio from "@/components/admin/NewsStudio";
import NewsOverview from "@/components/admin/NewsOverview";
import { requireAdminPageSession } from "@/lib/admin-page-session";
import { validNewsId } from "@/lib/news";
import { getNewsDraft, listNewsDrafts } from "@/lib/news-store";

export const metadata: Metadata = { title: "News Studio | CineHub Admin" };

export default async function AdminNewsPage({ searchParams }: { searchParams: Promise<{ id?: string; new?: string }> }) {
  await requireAdminPageSession();
  const { id, new: create } = await searchParams;
  const articleId = typeof id === "string" && validNewsId(id) ? id.toLowerCase() : "";
  let content;
  try {
    if (id) {
      const article = articleId ? await getNewsDraft(articleId) : null;
      content = article ? <NewsStudio key={article.id} initialArticle={article} /> : <p role="alert" className="rounded-xl border border-slate-800 p-4 text-sm text-amber-200">Article not found. <Link href="/admin/news" className="underline">Back to articles</Link></p>;
    } else if (create === "1") {
      content = <NewsStudio key="new" initialArticle={null} />;
    } else {
      content = <NewsOverview initialItems={await listNewsDrafts()} />;
    }
  } catch (error) {
    console.error("News Studio failed to load", error);
    content = <p role="alert" className="rounded-xl border border-slate-800 p-4 text-sm text-rose-200">News Studio could not load. Please try again.</p>;
  }
  return <div className="mx-auto w-full max-w-screen-2xl px-1 py-4 sm:px-4 sm:py-6">{content}</div>;
}
