import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAuthenticatedUser, isAdmin, isAdminOrModerator } from "@/lib/auth-helpers";
import { adminNewsPath, moderationNewsPath, newsCategories, newsLimits, newsUploadLimit, safeNewsUrl, validNewsId, validNewsSlug } from "@/lib/news";
import { newsDocument, newsInlineImageIds, newsNodes, nodeText, parseNewsDocument } from "@/lib/news-content";
import { deleteNewsArticle, NewsAccessDenied, NewsConflict, parseNewsImage, saveNewsDraft, type NewsImageAsset } from "@/lib/news-store";

const text = (max: number) => z.string().trim().max(max);
const requestSchema = z.object({
  id: z.string().refine(validNewsId),
  revision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER - 1),
  action: z.enum(["draft", "publish"]),
  article: z.object({
    title: text(newsLimits.title).min(1), slug: text(newsLimits.slug),
    description: text(newsLimits.description), author: text(newsLimits.author), category: z.enum(newsCategories),
    body: text(newsLimits.body), richBody: text(newsLimits.richBody).optional(),
    seoTitle: text(newsLimits.seoTitle).optional(), focusTopic: text(newsLimits.focusTopic).optional(),
    secondaryKeywords: text(newsLimits.secondaryKeywords).optional(),
    coverMode: z.enum(["none", "url", "upload"]),
    coverUrl: text(newsLimits.coverUrl), coverAlt: text(newsLimits.coverAlt),
  }),
});

const reply = (message: string, status: number) => NextResponse.json({ message }, { status });
const deleteSchema = requestSchema.pick({ id: true, revision: true });

export async function POST(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) return reply("Sign in to continue.", 401);
  if (!isAdminOrModerator(user)) return reply("Staff access is required.", 403);
  const admin = isAdmin(user);

  try {
    const form = await request.formData().catch(() => null);
    if (!form) return reply("Could not read the article form.", 400);
    let payload: unknown = null;
    try { payload = JSON.parse(String(form.get("input") ?? "")); } catch { return reply("Invalid article form.", 400); }
    const parsed = requestSchema.safeParse(payload);
    if (!parsed.success) return reply("Enter a title and keep the article fields within their limits.", 400);
    const { article, revision, action } = parsed.data;
    const id = parsed.data.id.toLowerCase();
    const shouldPublish = action === "publish";
    if (shouldPublish && !admin) return reply("Admin access is required to publish.", 403);
    const document = article.richBody ? parseNewsDocument(article.richBody) : newsDocument(article);
    if (!document) return reply("The article uses unsupported formatting or exceeds the storage limit.", 400);
    const plainBody = nodeText(document).trim();
    if (plainBody.length > newsLimits.body) return reply("The article exceeds the character limit.", 400);
    if (shouldPublish && (!validNewsSlug(article.slug) || !article.author || !article.description || !newsNodes(document).some((node) => node.type === "paragraph" && nodeText(node).trim()))) {
      return reply("Enter a valid URL slug, author, summary, and at least one paragraph before publishing.", 400);
    }

    const imageUrl = article.coverMode === "url" ? safeNewsUrl(article.coverUrl) : "";
    if (article.coverMode === "url" && !imageUrl) return reply("Enter a valid HTTPS URL for the cover.", 400);
    const file = form.get("cover");
    const ids = newsInlineImageIds(document);
    const files = new Map<string, File>();
    for (const [key, image] of form) {
      if (!key.startsWith("image-")) continue;
      const imageId = key.slice(6);
      if (!(image instanceof File) || !ids.includes(imageId) || files.has(imageId)) {
        return reply("An uploaded image could not be matched to the article.", 400);
      }
      files.set(imageId, image);
    }
    const uploadBytes = (file instanceof File ? file.size : 0) + [...files.values()].reduce((bytes, image) => bytes + image.size, 0);
    if (uploadBytes > newsUploadLimit) return reply("Upload up to 3 MB per save. Save the draft between groups of images.", 413);
    const newCover = article.coverMode === "upload" && file instanceof File ? await parseNewsImage(file) : null;
    if (file instanceof File && !newCover) return reply("Choose a JPEG, PNG or WebP image under 650 KB.", 400);

    const uploads = new Map<string, NewsImageAsset>();
    for (const [imageId, file] of files) {
      const image = await parseNewsImage(file);
      if (!image) return reply("Choose JPEG, PNG or WebP images under 650 KB after resizing.", 400);
      uploads.set(imageId, image);
    }
    const saved = await saveNewsDraft(id, revision, { ...article, body: article.richBody ? plainBody : article.body, richBody: article.richBody ? JSON.stringify(document) : "", coverUrl: imageUrl || "", coverAlt: article.coverMode === "none" ? "" : article.coverAlt }, shouldPublish, newCover, { ids, uploads }, { id: user.id, admin });
    revalidatePath(adminNewsPath);
    revalidatePath(moderationNewsPath);
    if (shouldPublish) {
      revalidatePath("/blog");
      revalidatePath(`/blog/${saved.slug}`);
      revalidatePath("/sitemap.xml");
    }
    return NextResponse.json({ article: saved });
  } catch (error) {
    if (error instanceof NewsAccessDenied) return reply(error.message, 403);
    if (error instanceof NewsConflict) return reply(error.message, 409);
    console.error("News save failed", error);
    return reply("Could not save the article. Please try again.", 500);
  }
}

export async function DELETE(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) return reply("Sign in to continue.", 401);
  if (!isAdmin(user)) return reply("Admin access is required.", 403);
  const input = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return reply("The article to delete could not be identified.", 400);
  try {
    await deleteNewsArticle(input.data.id.toLowerCase(), input.data.revision);
    revalidatePath(adminNewsPath);
    revalidatePath(moderationNewsPath);
    revalidatePath("/blog");
    revalidatePath("/blog/[slug]", "page");
    revalidatePath("/sitemap.xml");
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof NewsConflict) return reply(error.message, 409);
    console.error("News delete failed", error);
    return reply("Could not delete the article. Please try again.", 500);
  }
}
