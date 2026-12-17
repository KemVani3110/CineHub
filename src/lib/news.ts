export const newsCategories = ["Industry News", "Movie Reviews", "Behind the Scenes", "Interviews", "Film Analysis", "Awards & Events"] as const;
export const editorialAuthor = "CineHub Editorial";
export const adminNewsPath = "/admin/news";
export const moderationNewsPath = "/moderation/news";
export type NewsWorkspacePath = typeof adminNewsPath | typeof moderationNewsPath;
export const newsImageLimit = 650 * 1024;
export const newsUploadLimit = 3 * 1024 * 1024;
export const newsLimits = { title: 120, slug: 100, description: 300, author: 80, body: 40_000, richBody: 140_000, seoTitle: 100, focusTopic: 100, secondaryKeywords: 600, coverUrl: 2048, coverAlt: 180 } as const;

export type NewsCategory = (typeof newsCategories)[number];
export type NewsFields = {
  title: string;
  slug: string;
  description: string;
  author: string;
  category: NewsCategory;
  body: string;
  richBody?: string;
  seoTitle?: string;
  focusTopic?: string;
  secondaryKeywords?: string;
  coverMode: "none" | "url" | "upload";
  coverUrl: string;
  coverAlt: string;
};

export type NewsDraft = NewsFields & { id: string; revision: number; updatedAt: string; publishedAt: string | null; publishedRevision: number | null; publishedSlug: string | null };
export type NewsDraftSummary = Pick<NewsDraft, "id" | "title" | "slug" | "category" | "updatedAt" | "publishedAt" | "publishedRevision" | "revision">;
export type NewsPublic = Omit<NewsFields, "focusTopic" | "secondaryKeywords"> & { revision: number; publishedAt: string; updatedAt: string; inlineImageIds?: string[] };
export type NewsPublicCard = Omit<NewsPublic, "body" | "richBody" | "seoTitle" | "inlineImageIds">;

export const emptyNews: NewsFields = { title: "", slug: "", description: "", author: editorialAuthor, category: "Industry News", body: "", richBody: "", seoTitle: "", focusTopic: "", secondaryKeywords: "", coverMode: "none", coverUrl: "", coverAlt: "" };

export const validNewsSlug = (value: string) => value.length <= newsLimits.slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
export const validNewsId = (value: string) => /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value);
export const newsPath = (slug: string) => `/blog/${slug}`;
export const draftNewsImagePath = (id: string, imageId: string) => `/api/admin/news/${id}/images/${imageId}`;
export const publicNewsImagePath = (slug: string, imageId: string) => `${newsPath(slug)}/images/${imageId}`;

export function normalizeNewsText(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function newsSlug(value: string) {
  return normalizeNewsText(value).slice(0, newsLimits.slug).replace(/-+$/, "");
}

export function safeNewsUrl(value: string, allowRelative = false) {
  if (allowRelative && /^\/(?!\/)[^\\\s]+$/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
    return null;
  }
  return null;
}

export function newsCover(article: NewsPublicCard) {
  if (article.coverMode === "upload") return `${newsPath(article.slug)}/cover?v=${article.revision}`;
  if (article.coverMode === "url") return safeNewsUrl(article.coverUrl) ?? "";
  return "";
}

export function draftCover(article: NewsDraft | NewsFields, stored: NewsDraft | null, localUrl = "") {
  if (article.coverMode === "url") return safeNewsUrl(article.coverUrl) ?? "";
  if (article.coverMode === "upload") return localUrl || (stored?.coverMode === "upload" ? `/api/admin/news/${stored.id}/cover?v=${stored.revision}` : "");
  return "";
}

export type NewsBlock =
  | { type: "h2" | "h3" | "p"; text: string }
  | { type: "list"; items: string[] }
  | { type: "image"; alt: string; src: string };

export function newsBlocks(body: string): NewsBlock[] {
  const blocks: NewsBlock[] = [];
  let paragraph: string[] = [];
  function flush() {
    if (!paragraph.length) return;
    blocks.push({ type: "p", text: paragraph.join(" ") });
    paragraph = [];
  }
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    const item = /^[-*]\s+(.+)$/.exec(line);
    const image = /^!\[([^\]]*)\]\(([^\s)]+)\)$/.exec(line);
    const imageUrl = image ? safeNewsUrl(image[2]) : null;
    if (!line || heading || item || imageUrl) flush();
    if (heading) blocks.push({ type: heading[1] === "##" ? "h2" : "h3", text: heading[2] });
    else if (item) {
      const previous = blocks.at(-1);
      if (previous?.type === "list") previous.items.push(item[1]);
      else blocks.push({ type: "list", items: [item[1]] });
    } else if (image && imageUrl) blocks.push({ type: "image", alt: image[1].trim(), src: imageUrl });
    else if (line) paragraph.push(line);
  }
  flush();
  return blocks;
}

export const searchHeadline = (article: Pick<NewsFields, "title" | "seoTitle">) => article.seoTitle?.trim() || article.title.trim();
