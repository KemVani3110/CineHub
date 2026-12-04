import { createHash } from "node:crypto";
import { FieldPath } from "firebase-admin/firestore";
import { adminDb, serverTimestamp, toIsoString } from "@/lib/firebase-admin";
import { notificationDocument } from "@/lib/notifications";

export interface AnnouncementContent {
  title: string;
  message: string;
  href: string;
}

export interface Announcement extends AnnouncementContent {
  id: string;
  status: "draft" | "publishing" | "published";
  recipients: number;
  publishedAt: string | null;
}

type AnnouncementRecord = AnnouncementContent & {
  status: Announcement["status"];
  recipients: number;
  cursor?: string;
  publishedAt?: FirebaseFirestore.Timestamp;
};

const announcements = () => adminDb.collection("admin_announcements");
const BATCH_SIZE = 150;

function serialize(id: string, data: AnnouncementRecord): Announcement {
  return {
    id,
    title: data.title,
    message: data.message,
    href: data.href,
    status: data.status,
    recipients: data.recipients,
    publishedAt: data.publishedAt ? toIsoString(data.publishedAt) : null,
  };
}

export async function listAnnouncements() {
  const snapshot = await announcements().orderBy("updatedAt", "desc").limit(40).get();
  return snapshot.docs.map((doc) => serialize(doc.id, doc.data() as AnnouncementRecord));
}

export async function saveAnnouncement(id: string, content: AnnouncementContent) {
  const ref = announcements().doc(id);
  return adminDb.runTransaction(async (transaction) => {
    const current = (await transaction.get(ref)).data() as AnnouncementRecord | undefined;
    if (current && current.status !== "draft") return null;
    const value = { ...content, status: "draft" as const, recipients: 0 };
    transaction.set(ref, { ...value, updatedAt: serverTimestamp() });
    return serialize(id, value);
  });
}

export async function publishAnnouncementBatch(id: string) {
  const ref = announcements().doc(id);
  return adminDb.runTransaction(async (transaction) => {
    const previous = (await transaction.get(ref)).data() as AnnouncementRecord | undefined;
    if (!previous || previous.status === "published") return previous ? serialize(id, previous) : null;

    const orderedUsers = adminDb.collection("users").orderBy(FieldPath.documentId());
    const page = (previous.cursor ? orderedUsers.startAfter(previous.cursor) : orderedUsers).limit(BATCH_SIZE);
    const users = (await transaction.get(page)).docs;
    const eligible = users.filter((user) => user.get("is_active") !== false);
    for (const user of eligible) {
      const key = createHash("sha256").update(`${id}:${user.id}`).digest("hex");
      transaction.create(adminDb.collection("notifications").doc(`announcement-${key}`), notificationDocument({
        userId: user.id,
        title: previous.title,
        message: previous.message,
        href: previous.href || null,
        source: "admin",
        metadata: { announcementId: id },
      }));
    }

    const status = users.length < BATCH_SIZE ? "published" : "publishing";
    const data: AnnouncementRecord = {
      ...previous,
      status,
      recipients: previous.recipients + eligible.length,
      cursor: users.at(-1)?.id ?? previous.cursor ?? "",
    };
    const now = serverTimestamp();
    if (status === "published") data.publishedAt = now;
    transaction.set(ref, { ...data, updatedAt: now });
    return serialize(id, data);
  });
}
