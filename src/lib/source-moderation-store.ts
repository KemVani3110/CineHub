import { FieldPath } from "firebase-admin/firestore";
import { adminDb, numericIdFromUid, serverTimestamp, toIsoString } from "@/lib/firebase-admin";
import type { AuthUser } from "@/lib/auth-helpers";
import type { SourceTriageAction } from "@/lib/review-moderation";
import { ModerationError } from "@/lib/review-moderation-store";
import { recordModerationActivity } from "@/lib/moderation-activity";

type SourceHistory = { action: SourceTriageAction; by: string; note: string; at: string };
const sourceReports = () => adminDb.collection("source_reports");
const activeStatuses = ["open", "reviewing"];
export async function countActiveSourceReports() {
  return (await sourceReports().where("status", "in", activeStatuses).count().get()).data().count;
}
const reasonLabels: Record<string, string> = {
  wrong_title: "Wrong movie or series", wrong_episode: "Wrong episode", not_working: "Playback fails",
  poor_quality: "Poor quality", other: "Other issue",
};

export async function listSourceTriage(after?: string) {
  const limit = 20;
  const query = sourceReports().where("status", "in", activeStatuses).orderBy(FieldPath.documentId());
  const page = await (after ? query.startAfter(after) : query).limit(limit + 1).get();
  const rows = page.docs.slice(0, limit);
  return {
    items: rows.map((row) => {
      const data = row.data();
      const mediaType = data.media_type === "tv" ? "tv" : "movie";
      const mediaId = Number(data.media_id);
      const season = Number(data.season_number);
      const episode = Number(data.episode_number);
      const episodeLink = mediaType === "tv" && Number.isSafeInteger(season) && season > 0 && Number.isSafeInteger(episode) && episode > 0;
      return {
        id: row.id, mediaType, title: String(data.title || "Untitled"), source: String(data.source_name || "Unknown source"),
        reason: reasonLabels[data.reason] || reasonLabels.other, note: String(data.notes || ""),
        status: data.status === "open" ? "Open" : "In review",
        createdAt: data.created_at ? toIsoString(data.created_at) : "",
        episode: episodeLink ? `Season ${season} · Episode ${episode}` : null,
        href: Number.isSafeInteger(mediaId) && mediaId > 0 ? (mediaType === "movie" ? `/watch-movie/${mediaId}` : episodeLink ? `/watch-tv/${mediaId}/season/${season}/episode/${episode}` : `/tv/${mediaId}`) : null,
        version: Number(data.moderation_version || 0), escalated: Boolean(data.moderation_escalated),
        history: (Array.isArray(data.moderation_history) ? data.moderation_history : []) as SourceHistory[],
      };
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    next: page.size > limit ? rows.at(-1)!.id : null,
  };
}

export async function triageSourceReport(actor: AuthUser, input: { id: string; version: number; action: SourceTriageAction; note: string }) {
  await adminDb.runTransaction(async (transaction) => {
    const ref = sourceReports().doc(input.id);
    const report = (await transaction.get(ref)).data();
    if (!report) throw new ModerationError("Source report not found.", 404);
    if (Number(report.moderation_version || 0) !== input.version || !activeStatuses.includes(report.status)) {
      throw new ModerationError("This source report changed. Refresh and try again.", 409);
    }
    if ((input.action === "review" && report.status !== "open") || (input.action === "escalate" && report.moderation_escalated)) {
      throw new ModerationError("This action is no longer available.", 409);
    }
    const event: SourceHistory = { action: input.action, note: input.note, by: actor.name || "Staff", at: new Date().toISOString() };
    const history = Array.isArray(report.moderation_history) ? report.moderation_history : [];
    transaction.update(ref, {
      status: input.action === "note" ? report.status : "reviewing",
      ...(input.action === "escalate" && { moderation_escalated: true, moderation_escalation_note: input.note }),
      moderation_history: [...history.slice(-19), event], moderation_version: input.version + 1, updated_at: serverTimestamp(),
    });
    transaction.create(adminDb.collection("admin_activity_logs").doc(), {
      admin_id: actor.id, admin_numeric_id: numericIdFromUid(actor.id), admin_name: event.by,
      action: `SOURCE_REPORT_${input.action.toUpperCase()}`, description: input.note || "Started checking a playback report",
      metadata: { reportId: input.id }, created_at: serverTimestamp(),
    });
    recordModerationActivity(transaction, actor, "source", event);
  });
}
