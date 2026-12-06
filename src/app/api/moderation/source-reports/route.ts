import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser, isAdminOrModerator } from "@/lib/auth-helpers";
import { ModerationError } from "@/lib/review-moderation-store";
import { triageSourceReport } from "@/lib/source-moderation-store";

const inputSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
  version: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER - 1),
  action: z.enum(["review", "escalate", "note"]),
  note: z.string().trim().max(500).default(""),
}).refine((input) => input.action === "review" || Boolean(input.note));

export async function PATCH(request: NextRequest) {
  const { user } = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: "Sign in to continue." }, { status: 401 });
  if (!isAdminOrModerator(user)) return NextResponse.json({ message: "Moderation access is required." }, { status: 403 });
  const input = inputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ message: "Enter a note of up to 500 characters for this action." }, { status: 400 });
  try {
    await triageSourceReport(user, input.data);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof ModerationError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Source report triage failed", error);
    return NextResponse.json({ message: "Could not update the source report." }, { status: 500 });
  }
}
