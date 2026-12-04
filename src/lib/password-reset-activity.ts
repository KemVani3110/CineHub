import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";

const HOUR_MS = 60 * 60 * 1000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const EVENTS = "password_reset_activity";

export async function reservePasswordReset(source: string) {
  const now = Date.now();
  const key = createHash("sha256").update(source).digest("hex");
  const ref = adminDb.collection("password_reset_limits").doc(key);
  return adminDb.runTransaction(async (transaction) => {
    const current = (await transaction.get(ref)).data();
    const active = current && now - current.startedAt < RATE_WINDOW_MS;
    const count = active ? current.count : 0;
    if (count >= 10) return false;
    transaction.set(ref, { startedAt: active ? current.startedAt : now, count: count + 1 });
    return true;
  });
}

export async function recordPasswordResetRequest() {
  const now = Date.now();
  const hour = Math.floor(now / HOUR_MS) * HOUR_MS;
  await adminDb.collection(EVENTS).doc(String(hour)).set(
    { hour, count: FieldValue.increment(1), lastRequestedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
}

export async function listRecentPasswordResetRequests() {
  const earliestHour = (Math.floor(Date.now() / HOUR_MS) - 23) * HOUR_MS;
  const snapshot = await adminDb.collection(EVENTS)
    .where("hour", ">=", earliestHour)
    .orderBy("hour", "desc")
    .limit(24)
    .get();
  return snapshot.docs.map((doc) => {
    const { hour, count, lastRequestedAt } = doc.data();
    return { hour: Number(hour), count: Number(count), lastRequestedAt: lastRequestedAt?.toMillis() as number | undefined };
  });
}
