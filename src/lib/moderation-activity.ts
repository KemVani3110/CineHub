import { adminDb } from "@/lib/firebase-admin";
import { FieldPath } from "firebase-admin/firestore";
import type { AuthUser } from "@/lib/auth-helpers";

const activity = () => adminDb.collection("moderation_activity");

export function recordModerationActivity(transaction: FirebaseFirestore.Transaction, actor: AuthUser, queue: "review" | "source", event: {
  action: string; note: string; at: string;
}) {
  const id = `${event.at}-${activity().doc().id}`;
  transaction.create(activity().doc(id), { actor_id: actor.id, queue, ...event });
}

export async function listMyModerationActivity(uid: string) {
  const { docs } = await activity().where("actor_id", "==", uid).orderBy(FieldPath.documentId(), "desc").limit(30).get();
  return docs.map((doc) => ({
    id: doc.id, action: String(doc.get("action")), queue: doc.get("queue") === "source" ? "source" : "review",
    note: String(doc.get("note") ?? ""), at: String(doc.get("at")),
  }));
}
