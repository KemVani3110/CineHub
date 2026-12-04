import Link from "next/link";
import { Bell } from "lucide-react";
import { requireAdminPageSession } from "@/lib/admin-page-session";
import { listAnnouncements } from "@/lib/admin-announcements";
import AnnouncementsPanel from "./AnnouncementsPanel";
import PasswordResetPanel from "./PasswordResetPanel";

const tabs = [
  { name: "Announcements", href: "/admin/notifications", key: "announcements" },
  { name: "Forgot Password", href: "/admin/notifications?tab=password", key: "password" },
] as const;

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireAdminPageSession();
  const tab = (await searchParams).tab === "password" ? "password" : "announcements";
  const announcements = tab === "announcements" ? await listAnnouncements().catch(() => null) : null;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="flex items-center gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Bell size={22} aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Notifications</h1>
      </header>
      <nav aria-label="Admin notification sections" className="flex flex-wrap gap-2 border-b border-border">
        {tabs.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            aria-current={tab === item.key ? "page" : undefined}
            className={`border-b-2 px-3 py-2.5 text-sm font-semibold ${tab === item.key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >{item.name}</Link>
        ))}
      </nav>

      {tab === "password" ? <PasswordResetPanel /> : announcements ? (
        <AnnouncementsPanel initialItems={announcements} />
      ) : (
        <p role="alert" className="rounded-xl border border-border bg-card p-4 text-sm">Could not load announcements. Refresh the page to try again.</p>
      )}
    </div>
  );
}
