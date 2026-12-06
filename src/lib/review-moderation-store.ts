import { createHash } from "node:crypto";
import { FieldPath } from "firebase-admin/firestore";
import { adminDb, numericIdFromUid, serverTimestamp, toIsoString } from "@/lib/firebase-admin";
import type { AuthUser } from "@/lib/auth-helpers";
import { reviewPriorities, type ModerationAction, type ReportReason, type ReportStatus, type ReviewPriority } from "@/lib/review-moderation";
import { recordModerationActivity } from "@/lib/moderation-activity";

const reports = () => adminDb.collection("review_reports");
const reviews = () => adminDb.collection("reviews");
export const reviewVisibility = (id: string) => adminDb.collection("review_visibility").doc(id);
const hash = (...parts: string[]) => createHash("sha256").update(JSON.stringify(parts)).digest("hex");
export const reviewReportKey = (id: string) => hash(id);

export class ModerationError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

type HistoryEntry = { action: ModerationAction; by: string; note: string; at: string };
type Report = {
  review_id: string; author: string; content: string; reason: ReportReason; note: string;
  media_type: "movie" | "tv"; media_id: number;
  status: ReportStatus; created_at: string; queue_key: string; version: number; history: HistoryEntry[];
  assignment?: { id: string; name: string } | null;
  priority?: ReviewPriority;
  needs_admin?: boolean;
};

function reviewVersion(data: FirebaseFirestore.DocumentData) {
  return hash(data.created_at ? toIsoString(data.created_at) : "", String(data.content ?? ""), String(data.userId ?? ""));
}

export async function reportReview(actor: AuthUser, input: { reviewKey: string; mediaType: "movie" | "tv"; mediaId: number; reason: ReportReason; note: string }) {
  const candidates = await reviews().where("media_key", "==", `${input.mediaType}:${input.mediaId}`).select().get();
  const match = candidates.docs.find(({ id }) => reviewReportKey(id) === input.reviewKey);
  if (!match) throw new ModerationError("This review is no longer available.", 404);

  return adminDb.runTransaction(async (transaction) => {
    const review = (await transaction.get(match.ref)).data();
    if (!review?.content || review.moderation_hidden || review.media_key !== `${input.mediaType}:${input.mediaId}`) {
      throw new ModerationError("This review is no longer available.", 404);
    }
    if (review.userId === actor.id) throw new ModerationError("You cannot report your own review.", 400);

    const report = reports().doc(hash(actor.id, match.id, reviewVersion(review)));
    if ((await transaction.get(report)).exists) return false;
    const created = new Date().toISOString();
    transaction.create(report, {
      review_id: match.id,
      review_version: reviewVersion(review),
      author: review.user_name || "Anonymous",
      content: String(review.content).slice(0, 10_000),
      media_type: input.mediaType,
      media_id: input.mediaId,
      reason: input.reason,
      note: input.note,
      status: "new",
      created_at: created,
      queue_key: `new:${created}`,
      version: 0,
      history: [],
    } satisfies Report & { review_version: string });
    return true;
  });
}

function reviewQueue(status: ReportStatus) {
  return reports().where("queue_key", ">=", `${status}:`).where("queue_key", "<", `${status};`).orderBy("queue_key", "desc");
}

export async function countReviewReports(status: ReportStatus) {
  return (await reviewQueue(status).count().get()).data().count;
}

type WorkQueue = "mine" | "priority" | "escalated";
function workQueue(view: WorkQueue, uid: string) {
  if (view === "mine") return reports().where("active_assignee", "==", uid);
  return reports().where(view === "priority" ? "needs_attention" : "needs_admin", "==", true);
}

export async function countReviewWork(view: WorkQueue, uid: string) {
  return (await workQueue(view, uid).count().get()).data().count;
}

export async function listReviewReports(status: ReportStatus, after?: string, work?: { view: WorkQueue; uid: string }) {
  const pageSize = 20;
  const query = work ? workQueue(work.view, work.uid).orderBy(FieldPath.documentId()) : reviewQueue(status);
  const cursor = after && !work ? await reports().doc(after).get() : null;
  const paged = work && after ? query.startAfter(after) : cursor?.exists && cursor.get("status") === status ? query.startAfter(cursor) : query;
  const page = await paged.limit(pageSize + 1).get();
  const rows = page.docs.slice(0, pageSize);
  if (!rows.length) return { items: [], next: null };
  const ids = [...new Set(rows.map((row) => (row.data() as Report).review_id))];
  const snapshots = await adminDb.getAll(...ids.flatMap((id) => [reviews().doc(id), reviewVisibility(id)]));
  const byPath = new Map(snapshots.map((snapshot) => [snapshot.ref.path, snapshot.data()]));
  return {
    items: rows.map((row) => {
      const data = row.data() as Report & { review_version: string };
      const current = byPath.get(reviews().doc(data.review_id).path);
      const visibility = byPath.get(reviewVisibility(data.review_id).path);
      return {
        id: row.id, status: data.status, version: data.version, author: data.author, content: data.content, reason: data.reason,
        note: data.note, mediaType: data.media_type, mediaId: data.media_id, createdAt: data.created_at, history: data.history,
        priority: data.priority ?? "normal", assignment: data.assignment ?? null, escalated: Boolean(data.needs_admin),
        hidden: Boolean(visibility),
        canHide: Boolean(current?.content && !visibility && reviewVersion(current) === data.review_version),
        canRestore: visibility?.reportId === row.id,
        availability: !current?.content ? "removed" as const : reviewVersion(current) !== data.review_version ? "edited" as const : "original" as const,
      };
    }),
    next: page.size > pageSize ? rows.at(-1)!.id : null,
  };
}

export async function resolveReviewReport(actor: AuthUser, input: { id: string; version: number; action: ModerationAction; note: string; priority?: ReviewPriority }) {
  await adminDb.runTransaction(async (transaction) => {
    const reportRef = reports().doc(input.id);
    const report = (await transaction.get(reportRef)).data() as (Report & { review_version: string }) | undefined;
    if (!report) throw new ModerationError("Report not found.", 404);
    if (report.version !== input.version) throw new ModerationError("This report changed. Refresh and try again.", 409);
    const action = input.action;
    const admin = actor.role === "admin";
    const assignedElsewhere = Boolean(report.assignment && report.assignment.id !== actor.id);
    if (action !== "note" && !admin && (assignedElsewhere || report.needs_admin)) {
      throw new ModerationError(report.needs_admin ? "This case is waiting for Admin." : "This case belongs to another moderator.", 403);
    }
    if (action === "return" && !admin) throw new ModerationError("Only Admin can return an escalated report.", 403);
    const closed = report.status === "resolved";
    const activeActions: ModerationAction[] = ["hide", "dismiss", "claim", "release", "priority", "escalate", "return"];
    if ((action === "review" && report.status !== "new") || (closed && activeActions.includes(action)) ||
      (action === "reopen" && !closed) || (action === "claim" && report.assignment) ||
      (action === "release" && !report.assignment) || (action === "escalate" && report.needs_admin) ||
      (action === "return" && !report.needs_admin) || (action === "priority" && (!input.priority || input.priority === (report.priority ?? "normal")))) {
      throw new ModerationError("This action is no longer available.", 409);
    }
    let nextStatus = report.status;
    if (action === "review" || action === "claim" || action === "reopen" || action === "escalate") nextStatus = "reviewing";
    if (action === "hide" || action === "dismiss" || action === "restore") nextStatus = "resolved";
    let assignment = report.assignment ?? null;
    if (action === "claim") assignment = { id: actor.id, name: actor.name || "Staff" };
    if (nextStatus === "resolved" || action === "release" || action === "return") assignment = null;
    const priority = action === "priority" && input.priority ? input.priority : report.priority ?? "normal";
    const escalated = nextStatus !== "resolved" && action !== "return" && (action === "escalate" || Boolean(report.needs_admin));
    const reviewRef = reviews().doc(report.review_id);
    const visibilityRef = reviewVisibility(report.review_id);
    if (action === "hide" || action === "restore") {
      const [review, visibility] = await transaction.getAll(reviewRef, visibilityRef);
      const data = review.data();
      if (action === "hide") {
        if (visibility.exists || !data?.content || reviewVersion(data) !== report.review_version) throw new ModerationError("The review was edited, removed, or already hidden.", 409);
        transaction.create(visibilityRef, { reportId: input.id });
        transaction.update(reviewRef, { moderation_hidden: true });
      } else {
        if (visibility.get("reportId") !== input.id) throw new ModerationError("This report no longer controls the review visibility.", 409);
        transaction.delete(visibilityRef);
        if (review.exists) transaction.update(reviewRef, { moderation_hidden: false });
      }
    }
    const event: HistoryEntry = { action, note: action === "priority" ? reviewPriorities[priority] : input.note, by: actor.name || "Staff", at: new Date().toISOString() };
    transaction.update(reportRef, {
      status: nextStatus, queue_key: `${nextStatus}:${report.created_at}`, version: report.version + 1,
      history: [...report.history.slice(-19), event],
      assignment, active_assignee: assignment?.id ?? null, priority,
      needs_attention: nextStatus !== "resolved" && priority !== "normal", needs_admin: escalated,
    });
    transaction.create(adminDb.collection("admin_activity_logs").doc(), {
      admin_id: actor.id, admin_numeric_id: numericIdFromUid(actor.id), admin_name: event.by,
      action: `REVIEW_${action.toUpperCase()}`, description: event.note || `Updated a review report (${action})`,
      metadata: { reportId: input.id, mediaType: report.media_type, mediaId: report.media_id },
      created_at: serverTimestamp(),
    });
    recordModerationActivity(transaction, actor, "review", event);
  });
}
