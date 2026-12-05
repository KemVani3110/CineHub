import { NextRequest } from "next/server";
import { getAuthenticatedUser, isAdmin } from "@/lib/auth-helpers";
import { validNewsId } from "@/lib/news";
import { inlineImageResponse } from "@/lib/news-store";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; imageId: string }> }) {
  const { user } = await getAuthenticatedUser(request);
  const { id, imageId } = await params;
  if (!user || !isAdmin(user) || !validNewsId(id) || !validNewsId(imageId)) return new Response(null, { status: 404 });
  return inlineImageResponse(id.toLowerCase(), imageId.toLowerCase(), "draft");
}
