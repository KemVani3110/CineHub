import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";

const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;
const RATE_WINDOW_MS = 10 * MINUTE_MS;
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

export async function recordPasswordResetRequest(outcome: "accepted" | "limited" | "firebaseError") {
  const now = Date.now();
  const hour = Math.floor(now / HOUR_MS) * HOUR_MS;
  const minute = Math.floor((now - hour) / MINUTE_MS);
  await adminDb.collection(EVENTS).doc(String(hour)).set(
    outcome === "accepted" ? {
      hour,
      count: FieldValue.increment(1),
      lastRequestedAt: FieldValue.serverTimestamp(),
      requestsByMinute: { [minute]: FieldValue.increment(1) },
    } : {
      hour,
      [outcome]: FieldValue.increment(1),
    },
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
    const { hour, count = 0, lastRequestedAt, requestsByMinute, limited = 0, firebaseError = 0 } = doc.data();
    const minuteCounts = Object.entries(requestsByMinute ?? {}).map(([minute, requests]) => ({
      time: Number(hour) + Number(minute) * MINUTE_MS,
      count: Number(requests),
    })).sort((a, b) => b.time - a.time);
    return {
      hour: Number(hour),
      count: Number(count),
      limited: Number(limited),
      firebaseError: Number(firebaseError),
      lastRequestedAt: lastRequestedAt?.toMillis() as number | undefined,
      minuteCounts,
    };
  });
}
