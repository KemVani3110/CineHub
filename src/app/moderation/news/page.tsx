import type { Metadata } from "next";
import NewsWorkspace, { type NewsSearchParams } from "@/components/admin/NewsWorkspace";
import ModerationSidebar from "@/components/moderation/ModerationSidebar";
import { requireModerationPageSession } from "@/lib/admin-page-session";

export const metadata: Metadata = { title: "News Studio | CineHub Moderation" };

export default async function ModerationNewsPage({ searchParams }: { searchParams: NewsSearchParams }) {
  const user = await requireModerationPageSession();

  return (
    <div className="min-h-dvh bg-[#0c1523] md:flex">
      <ModerationSidebar view="news" name={user.name} admin={user.role === "admin"} />
      <main className="mx-auto w-full max-w-[100rem] min-w-0 flex-1 px-3 sm:px-6 lg:px-8">
        <NewsWorkspace searchParams={searchParams} ownerId={user.uid} />
      </main>
    </div>
  );
}
