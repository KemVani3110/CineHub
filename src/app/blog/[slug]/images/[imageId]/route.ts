import { validNewsId, validNewsSlug } from "@/lib/news";
import { inlineImageResponse } from "@/lib/news-store";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; imageId: string }> }) {
  const { slug, imageId } = await params;
  if (!validNewsSlug(slug) || !validNewsId(imageId)) return new Response(null, { status: 404 });
  return inlineImageResponse(slug, imageId.toLowerCase(), "published");
}
