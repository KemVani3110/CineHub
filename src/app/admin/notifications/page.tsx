import { Suspense } from "react";
import { Bell } from "lucide-react";
import { requireAdminPageSession } from "@/lib/admin-page-session";
import { listAnnouncements } from "@/lib/admin-announcements";
import AnnouncementsPanel from "./AnnouncementsPanel";
import PasswordResetPanel from "./PasswordResetPanel";
import NotificationTabs from "./NotificationTabs";
import MobileLoadingPanel from "@/components/mobile/MobileLoadingPanel";

async function Announcements() {
  const announcements = await listAnnouncements().catch(() => null);
  return announcements ? (
    <AnnouncementsPanel initialPage={announcements} />
  ) : (
    <p role="alert" className="rounded-xl border border-border bg-card p-4 text-sm">Could not load announcements. Refresh the page to try again.</p>
  );
}

function PanelLoading({ name }: { name: string }) {
  return <MobileLoadingPanel label={`Loading ${name}`}><p role="status" className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground sm:p-6">Loading {name}…</p></MobileLoadingPanel>;
}

export default async function AdminNotificationsPage() {
  await requireAdminPageSession();

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="flex items-center gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Bell size={22} aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Notifications</h1>
      </header>
      <NotificationTabs
        announcements={(
          <Suspense fallback={<PanelLoading name="announcements" />}>
            <Announcements />
          </Suspense>
        )}
        password={(
          <Suspense fallback={<PanelLoading name="password reset activity" />}>
            <PasswordResetPanel />
          </Suspense>
        )}
      />
    </div>
  );
}
