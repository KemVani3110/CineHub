import { validNewsSlug } from "@/lib/news";
import { coverResponse } from "@/lib/news-store";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return validNewsSlug(slug) ? coverResponse(slug, "published") : new Response(null, { status: 404 });
}
