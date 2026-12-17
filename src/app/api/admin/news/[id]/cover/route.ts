import { NextRequest } from "next/server";
import { getAuthenticatedUser, isAdmin, isAdminOrModerator } from "@/lib/auth-helpers";
import { validNewsId } from "@/lib/news";
import { coverResponse, getNewsDraft } from "@/lib/news-store";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getAuthenticatedUser(request);
  const { id } = await params;
  if (!user || !isAdminOrModerator(user) || !validNewsId(id)) return new Response(null, { status: 404 });
  const draftId = id.toLowerCase();
  if (!isAdmin(user) && !await getNewsDraft(draftId, user.id)) return new Response(null, { status: 404 });
  return coverResponse(draftId, "draft");
}
