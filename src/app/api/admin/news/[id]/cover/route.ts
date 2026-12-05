import { NextRequest } from "next/server";
import { getAuthenticatedUser, isAdmin } from "@/lib/auth-helpers";
import { validNewsId } from "@/lib/news";
import { coverResponse } from "@/lib/news-store";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getAuthenticatedUser(request);
  if (!user || !isAdmin(user)) return new Response(null, { status: 404 });
  const { id } = await params;
  return validNewsId(id) ? coverResponse(id.toLowerCase(), "draft") : new Response(null, { status: 404 });
}
