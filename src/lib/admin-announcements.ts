import { createHash } from "node:crypto";
import { FieldPath, Timestamp } from "firebase-admin/firestore";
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

export interface AnnouncementPage {
  items: Announcement[];
  nextCursor: string | null;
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

export async function listAnnouncements({ search = "", status = "", cursor = "" } = {}): Promise<AnnouncementPage> {
  const pageSize = 20;
  const titleSearch = search.trim().toLowerCase();
  const matchingStatus = ["draft", "publishing", "published"].includes(status) ? status : "";
  const scanLimit = titleSearch || matchingStatus ? 160 : pageSize + 1;
  let query = announcements().orderBy("updatedAt", "desc").orderBy(FieldPath.documentId(), "desc");
  const match = /^(\d{1,12})\.(\d{1,9})\.([a-z0-9-]{1,64})$/i.exec(cursor);
  if (match) query = query.startAfter(new Timestamp(Number(match[1]), Number(match[2])), match[3]);

  const items: Announcement[] = [];
  let last: FirebaseFirestore.QueryDocumentSnapshot;
  while (true) {
    const snapshot = await query.limit(scanLimit).get();
    for (const doc of snapshot.docs) {
      const record = doc.data() as AnnouncementRecord;
      if ((!matchingStatus || record.status === matchingStatus) && record.title.toLowerCase().includes(titleSearch)) {
        if (items.length === pageSize) {
          const timestamp = last!.get("updatedAt") as Timestamp;
          return { items, nextCursor: `${timestamp.seconds}.${timestamp.nanoseconds}.${last!.id}` };
        }
        items.push(serialize(doc.id, record));
      }
      last = doc;
    }
    if (snapshot.size < scanLimit) return { items, nextCursor: null };
    query = query.startAfter(last!);
  }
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
