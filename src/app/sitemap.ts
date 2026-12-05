import type { MetadataRoute } from "next";
import { newsPath } from "@/lib/news";
import { listNewsSitemap } from "@/lib/news-store";

export const dynamic = "force-dynamic";

const baseUrl =
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://no1-cinehub.vercel.app");

const publicRoutes = [
  "",
  "/home",
  "/explore",
  "/search",
  "/about",
  "/contact",
  "/blog",
  "/login",
  "/register",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const articles = await listNewsSitemap().catch(() => []);
  const pages: MetadataRoute.Sitemap = publicRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/home" ? "daily" : "weekly",
    priority: route === "" ? 1 : route === "/home" ? 0.9 : 0.7,
  }));
  return [...pages, ...articles.map((article) => ({ url: `${baseUrl}${newsPath(article.slug)}`, lastModified: article.updatedAt }))];
}
