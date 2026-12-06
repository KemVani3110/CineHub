import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser, isAdminOrModerator } from "@/lib/auth-helpers";
import { moderationActions, reportReasons } from "@/lib/review-moderation";
import { ModerationError, reportReview, resolveReviewReport } from "@/lib/review-moderation-store";
import type { ModerationAction, ReportReason } from "@/lib/review-moderation";

const id = z.string().regex(/^[a-f0-9]{64}$/);
const note = z.string().trim().max(500);
const report = z.object({
  reviewKey: id, mediaType: z.enum(["movie", "tv"]), mediaId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  reason: z.custom<ReportReason>((value) => typeof value === "string" && Object.hasOwn(reportReasons, value)),
  note: note.default(""),
});
const resolution = z.object({
  id, version: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER - 1),
  action: z.custom<ModerationAction>((value) => typeof value === "string" && Object.hasOwn(moderationActions, value)),
  note: note.default(""),
  priority: z.enum(["normal", "high", "urgent"]).optional(),
}).refine((data) => data.action === "priority" ? Boolean(data.priority) :
  ["review", "claim", "release"].includes(data.action) || Boolean(data.note));

const fail = (message: string, status: number) => NextResponse.json({ message }, { status });

function failure(error: unknown) {
  if (error instanceof ModerationError) return fail(error.message, error.status);
  console.error("Review moderation request failed", error);
  return fail("Could not complete this action. Please try again.", 500);
}

export async function POST(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) return fail("Sign in to report a review.", 401);
  const input = report.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("Choose a reason and keep additional details under 500 characters.", 400);
  try {
    return NextResponse.json({ created: await reportReview(user, input.data) });
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) return fail("Sign in to continue.", 401);
  if (!isAdminOrModerator(user)) return fail("Moderation access is required.", 403);
  const input = resolution.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("Choose an action and enter a reason of up to 500 characters.", 400);
  try {
    await resolveReviewReport(user, input.data);
    return NextResponse.json({ success: true });
  } catch (error) {
    return failure(error);
  }
}
