import type { Metadata } from "next";
import Link from "@/components/mobile/MobileNavigation";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import NewsArticleContent from "@/components/common/NewsArticleContent";
import { editorialAuthor, newsCover, newsPath, publicNewsImagePath, searchHeadline } from "@/lib/news";
import { getPublishedNews } from "@/lib/news-store";

type PageProps = { params: Promise<{ slug: string }> };
const siteUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://no1-cinehub.vercel.app");

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedNews(slug);
  if (!article) return { title: "Article not found", robots: { index: false } };
  const cover = newsCover(article);
  const url = newsPath(slug);
  const title = searchHeadline(article);
  return {
    title, description: article.description, authors: [{ name: article.author }],
    alternates: { canonical: url },
    openGraph: { type: "article", url, title, description: article.description, publishedTime: article.publishedAt, modifiedTime: article.updatedAt, authors: [article.author], images: cover ? [{ url: cover, alt: article.coverAlt }] : [] },
    twitter: { card: cover ? "summary_large_image" : "summary", title, description: article.description, images: cover ? [cover] : [] },
  };
}

export default async function ArticlePage({ params }: PageProps) {
  const { slug } = await params;
  const article = await getPublishedNews(slug);
  if (!article) notFound();
  const cover = newsCover(article);
  const schema = {
    "@context": "https://schema.org",
    "@type": article.category === "Industry News" || article.category === "Awards & Events" ? "NewsArticle" : "BlogPosting",
    mainEntityOfPage: new URL(newsPath(article.slug), siteUrl).href,
    headline: article.title,
    description: article.description,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    author: { "@type": article.author === editorialAuthor ? "Organization" : "Person", name: article.author },
    publisher: { "@type": "Organization", name: "CineHub" },
    ...(cover ? { image: [new URL(cover, siteUrl).href] } : {}),
  };
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <Link href="/blog" className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-950/65 px-4 py-2 text-sm font-medium text-teal-200 hover:border-teal-300/60 focus-visible:outline-2 focus-visible:outline-primary"><ArrowLeft aria-hidden="true" className="size-4" /> Back to news</Link>
      <NewsArticleContent article={article} cover={cover} publishedAt={article.publishedAt} imageSource={(id) => publicNewsImagePath(article.slug, id)} />
    </div>
  );
}
