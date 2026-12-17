import { NextRequest } from "next/server";
import { getAuthenticatedUser, isAdmin, isAdminOrModerator } from "@/lib/auth-helpers";
import { validNewsId } from "@/lib/news";
import { getNewsDraft, inlineImageResponse } from "@/lib/news-store";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; imageId: string }> }) {
  const { user } = await getAuthenticatedUser(request);
  const { id, imageId } = await params;
  if (!user || !isAdminOrModerator(user) || !validNewsId(id) || !validNewsId(imageId)) return new Response(null, { status: 404 });
  const draftId = id.toLowerCase();
  if (!isAdmin(user) && !await getNewsDraft(draftId, user.id)) return new Response(null, { status: 404 });
  return inlineImageResponse(draftId, imageId.toLowerCase(), "draft");
}
