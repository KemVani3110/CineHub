import Link from "@/components/mobile/MobileNavigation";
import NewsStudio from "@/components/admin/NewsStudio";
import NewsOverview from "@/components/admin/NewsOverview";
import { adminNewsPath, moderationNewsPath, validNewsId } from "@/lib/news";
import { getNewsDraft, listNewsDrafts } from "@/lib/news-store";

export type NewsSearchParams = Promise<{ id?: string; new?: string }>;

export default async function NewsWorkspace({ searchParams, ownerId }: { searchParams: NewsSearchParams; ownerId?: string }) {
  const basePath = ownerId ? moderationNewsPath : adminNewsPath;
  const { id, new: create } = await searchParams;
  const articleId = typeof id === "string" && validNewsId(id) ? id.toLowerCase() : "";
  let content;
  try {
    if (id) {
      const article = articleId ? await getNewsDraft(articleId, ownerId) : null;
      content = article ? <NewsStudio key={article.id} initialArticle={article} basePath={basePath} /> : <p role="alert" className="rounded-xl border border-slate-800 p-4 text-sm text-amber-200">Article not found. <Link href={basePath} className="underline">Back to articles</Link></p>;
    } else if (create === "1") {
      content = <NewsStudio key="new" initialArticle={null} basePath={basePath} />;
    } else {
      content = <NewsOverview initialItems={await listNewsDrafts(ownerId)} basePath={basePath} />;
    }
  } catch (error) {
    console.error("News Studio failed to load", error);
    content = <p role="alert" className="rounded-xl border border-slate-800 p-4 text-sm text-rose-200">News Studio could not load. Please try again.</p>;
  }
  return <div className="mx-auto w-full max-w-screen-2xl px-1 py-4 sm:px-4 sm:py-6">{content}</div>;
}
