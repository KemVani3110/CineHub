import type { Metadata } from "next";
import NewsWorkspace, { type NewsSearchParams } from "@/components/admin/NewsWorkspace";
import { requireAdminPageSession } from "@/lib/admin-page-session";

export const metadata: Metadata = { title: "News Studio | CineHub Admin" };

export default async function AdminNewsPage({ searchParams }: { searchParams: NewsSearchParams }) {
  await requireAdminPageSession();
  return <NewsWorkspace searchParams={searchParams} />;
}
