import { cache } from "react";
import { adminDb } from "@/lib/firebase-admin";
import { newsImageLimit, validNewsSlug, type NewsDraft, type NewsDraftSummary, type NewsFields, type NewsPublic, type NewsPublicCard } from "@/lib/news";

export type NewsImageAsset = { bytes: Buffer; contentType: "image/jpeg" | "image/png" | "image/webp" };
type PublicRecord = NewsPublic & { draftId: string };
type StoredDraft = Omit<NewsDraft, "id"> & { ownerId?: string | null };

const drafts = () => adminDb.collection("news_drafts");
const published = () => adminDb.collection("news_articles");
const covers = () => adminDb.collection("news_cover_images");
const inlineImages = (id: string) => drafts().doc(id).collection("inline_images");

export class NewsConflict extends Error {}
export class NewsAccessDenied extends Error {}

export async function listNewsDrafts(ownerId?: string): Promise<NewsDraftSummary[]> {
  const summaries = drafts().select("title", "slug", "category", "updatedAt", "publishedAt", "publishedRevision", "revision");
  const query = ownerId ? summaries.where("ownerId", "==", ownerId) : summaries.orderBy("updatedAt", "desc").limit(100);
  const { docs } = await query.get();
  const items = docs.map((doc) => ({ ...doc.data(), id: doc.id } as NewsDraftSummary));
  return ownerId ? items.filter((item) => !item.publishedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 100) : items;
}

export async function deleteNewsArticle(id: string, revision: number) {
  const editor = drafts().doc(id);
  const deleted = await adminDb.runTransaction(async (transaction) => {
    const draft = (await transaction.get(editor)).data() as NewsDraft | undefined;
    if (!draft) return false;
    if (draft.revision !== revision) throw new NewsConflict("This article changed in another tab. Reload it before deleting.");
    const publicRef = draft.publishedSlug ? published().doc(draft.publishedSlug) : null;
    if (publicRef) {
      const entry = (await transaction.get(publicRef)).data() as PublicRecord | undefined;
      if (entry && entry.draftId !== id) throw new NewsConflict("The published copy could not be verified.");
    }
    transaction.delete(editor);
    transaction.delete(covers().doc(`draft-${id}`));
    if (publicRef) {
      transaction.delete(publicRef);
      transaction.delete(covers().doc(`published-${publicRef.id}`));
    }
    return true;
  });
  await adminDb.recursiveDelete(inlineImages(id));
  return deleted;
}

function isEditableBy(draft: StoredDraft, ownerId: string) {
  return draft.ownerId === ownerId && !draft.publishedAt;
}

export async function getNewsDraft(id: string, ownerId?: string): Promise<NewsDraft | null> {
  const draft = (await drafts().doc(id).get()).data() as StoredDraft | undefined;
  if (!draft || (ownerId && !isEditableBy(draft, ownerId))) return null;
  const { ownerId: _ownerId, ...article } = draft;
  return { ...article, id };
}

export async function parseNewsImage(file: File): Promise<NewsImageAsset | null> {
  if (!file.size || file.size > newsImageLimit) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { bytes, contentType: "image/jpeg" };
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { bytes, contentType: "image/png" };
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return { bytes, contentType: "image/webp" };
  return null;
}

export async function saveNewsDraft(
  id: string, revision: number, input: NewsFields, shouldPublish: boolean, newCover: NewsImageAsset | null,
  inline: { ids: string[]; uploads: Map<string, NewsImageAsset> },
  actor: { id: string; admin: boolean },
): Promise<NewsDraft> {
  const draftRef = drafts().doc(id);
  const draftCoverRef = covers().doc(`draft-${id}`);
  return adminDb.runTransaction(async (transaction) => {
    const previous = (await transaction.get(draftRef)).data() as StoredDraft | undefined;
    if (!actor.admin && (shouldPublish || (previous && !isEditableBy(previous, actor.id)))) {
      throw new NewsAccessDenied("You can only edit your own unpublished drafts.");
    }
    if ((previous?.revision ?? 0) !== revision) throw new NewsConflict("This article changed in another tab. Reload it before saving again.");
    if (previous?.publishedSlug && input.slug !== previous.publishedSlug) throw new NewsConflict("The URL of a published article cannot be changed.");

    const publicRef = shouldPublish ? published().doc(input.slug) : null;
    if (publicRef) {
      const currentPublic = (await transaction.get(publicRef)).data() as PublicRecord | undefined;
      if (currentPublic && currentPublic.draftId !== id) throw new NewsConflict("Another published article already uses this URL.");
    }

    let asset = newCover;
    if (input.coverMode === "upload" && !asset) {
      if (previous?.coverMode !== "upload") throw new NewsConflict("Choose an image before saving the cover.");
      if (shouldPublish) {
        asset = ((await transaction.get(draftCoverRef)).data() as NewsImageAsset | undefined) ?? null;
        if (!asset) throw new NewsConflict("The saved cover is missing. Upload it again before publishing.");
      }
    }

    const existing = inline.ids.filter((imageId) => !inline.uploads.has(imageId)).map((imageId) => inlineImages(id).doc(imageId));
    if (existing.length && (await transaction.getAll(...existing)).some((snapshot) => !snapshot.exists)) {
      throw new NewsConflict("An image in the article is missing. Insert it again before saving.");
    }

    const updatedAt = new Date().toISOString();
    const publishedAt = previous?.publishedAt ?? (shouldPublish ? updatedAt : null);
    const nextRevision = revision + 1;
    const draft = {
      ...input, updatedAt, revision: nextRevision, publishedAt,
      publishedRevision: shouldPublish ? nextRevision : previous?.publishedRevision ?? null,
      publishedSlug: shouldPublish ? input.slug : previous?.publishedSlug ?? null,
    };

    transaction.set(draftRef, { ...draft, ownerId: previous ? previous.ownerId ?? null : actor.id });
    // Draft assets are immutable so undo can restore an image after a save.
    for (const [imageId, image] of inline.uploads) transaction.create(inlineImages(id).doc(imageId), image);
    if (newCover) transaction.set(draftCoverRef, newCover);
    else if (previous?.coverMode === "upload" && input.coverMode !== "upload") transaction.delete(draftCoverRef);

    if (publicRef && publishedAt) {
      const { focusTopic: _primaryKeyword, secondaryKeywords: _secondaryKeywords, ...publicFields } = input;
      transaction.set(publicRef, { ...publicFields, draftId: id, revision: nextRevision, publishedAt, updatedAt, inlineImageIds: inline.ids } satisfies PublicRecord);
      const cover = covers().doc(`published-${input.slug}`);
      if (asset) transaction.set(cover, asset);
      else if (previous?.publishedAt) transaction.delete(cover);
    }
    return { id, ...draft };
  });
}

export async function listPublishedNews(): Promise<NewsPublicCard[]> {
  const { docs } = await published().select("title", "slug", "description", "author", "category", "coverMode", "coverUrl", "coverAlt", "revision", "publishedAt", "updatedAt").orderBy("publishedAt", "desc").limit(100).get();
  return docs.map((doc) => doc.data() as NewsPublicCard);
}

export async function listNewsSitemap() {
  const { docs } = await published().select("slug", "updatedAt").orderBy("publishedAt", "desc").limit(5000).get();
  return docs.map((doc) => doc.data() as Pick<NewsPublic, "slug" | "updatedAt">);
}

export const getPublishedNews = cache(async (slug: string): Promise<NewsPublic | null> => {
  if (!validNewsSlug(slug)) return null;
  const doc = await published().doc(slug).get();
  return doc.exists ? doc.data() as NewsPublic : null;
});

export async function coverResponse(id: string, scope: "draft" | "published") {
  const doc = await covers().doc(`${scope}-${id}`).get();
  return imageResponse(doc.data() as NewsImageAsset | undefined, scope);
}

export async function inlineImageResponse(id: string, imageId: string, scope: "draft" | "published") {
  if (scope === "published") {
    const entry = (await published().doc(id).get()).data() as PublicRecord | undefined;
    if (!entry?.inlineImageIds?.includes(imageId)) return new Response(null, { status: 404 });
    id = entry.draftId;
  } else if (!(await drafts().doc(id).get()).exists) {
    return new Response(null, { status: 404 });
  }
  const doc = await inlineImages(id).doc(imageId).get();
  return imageResponse(doc.data() as NewsImageAsset | undefined, scope);
}

function imageResponse(data: NewsImageAsset | undefined, scope: "draft" | "published") {
  if (!data) return new Response(null, { status: 404 });
  return new Response(Uint8Array.from(data.bytes), {
    headers: {
      "Content-Type": data.contentType,
      "Cache-Control": scope === "draft" ? "private, no-store" : "public, no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
