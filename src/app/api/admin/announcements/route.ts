import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, isAdmin } from "@/lib/auth-helpers";
import { listAnnouncements, publishAnnouncementBatch, saveAnnouncement } from "@/lib/admin-announcements";
import { createNotification } from "@/lib/notifications";

function reply(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

export async function GET(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) return reply("Sign in to continue.", 401);
  if (!isAdmin(user)) return reply("Admin access is required.", 403);
  const params = request.nextUrl.searchParams;
  try {
    const history = await listAnnouncements({
      search: (params.get("search") ?? "").slice(0, 100),
      status: params.get("status") ?? "",
      cursor: params.get("cursor") ?? "",
    });
    return NextResponse.json(history, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return reply("Could not load announcement history.", 500);
  }
}

export async function POST(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) return reply("Sign in to continue.", 401);
  if (!isAdmin(user)) return reply("Admin access is required.", 403);
  const input = await request.json().catch(() => null);
  const action = input?.action;
  if (action !== "save" && action !== "test" && action !== "publish") {
    return reply("Choose an announcement action.", 400);
  }
  const id = typeof input?.id === "string" ? input.id : "";
  if (action !== "test" && !/^[a-f0-9-]{36}$/i.test(id)) {
    return reply("Choose an announcement draft.", 400);
  }

  try {
    if (action === "publish") {
      const announcement = await publishAnnouncementBatch(id);
      return announcement
        ? NextResponse.json({ announcement })
        : reply("Announcement not found.", 404);
    }

    const title = typeof input.title === "string" ? input.title.trim() : "";
    const message = typeof input.message === "string" ? input.message.trim() : "";
    const href = typeof input.href === "string" ? input.href.trim() : "";
    if (!title || title.length > 100 || !message || message.length > 500) {
      return reply("Enter a title of 1–100 characters and a message of 1–500 characters.", 400);
    }
    if (href && (href.length > 200 || !/^\/(?!\/)[^\\\s]*$/.test(href))) {
      return reply("Enter a CineHub path, such as /home.", 400);
    }

    if (action === "test") {
      const notification = await createNotification({
        userId: user.id,
        title: `[Test] ${title}`,
        message,
        href,
        source: "admin",
      });
      return notification ? reply("Test sent to your notification bell.", 200) : reply("Could not send the test notification.", 500);
    }

    const announcement = await saveAnnouncement(id, { title, message, href });
    return announcement
      ? NextResponse.json({ announcement })
      : reply("An announcement can be edited while it is a draft.", 409);
  } catch (error) {
    console.error("Admin announcement request failed", error);
    return reply("Could not complete the request. Please try again.", 500);
  }
}
