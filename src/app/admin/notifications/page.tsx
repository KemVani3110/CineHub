import { Bell, KeyRound } from "lucide-react";
import { requireAdminPageSession } from "@/lib/admin-page-session";
import { listRecentPasswordResetRequests } from "@/lib/password-reset-activity";

const dateTime = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

export default async function AdminNotificationsPage() {
  await requireAdminPageSession();
  const activity = await listRecentPasswordResetRequests().catch(() => null);
  const total = activity?.reduce((sum, bucket) => sum + bucket.count, 0);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="flex items-center gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Bell size={22} aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Notifications</h1>
      </header>

      <section aria-labelledby="password-reset-title" className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 id="password-reset-title" className="flex items-center gap-2 text-lg font-semibold">
              <KeyRound size={18} className="text-primary" aria-hidden="true" /> Forgot Password
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Password reset requests submitted through CineHub, grouped by hour.
            </p>
          </div>
          {activity && (
            <p className="shrink-0 rounded-lg bg-muted/60 px-3 py-2 text-sm">
              <strong>{total}</strong> {total === 1 ? "request" : "requests"} across the latest 24 hourly windows
            </p>
          )}
        </div>
        {activity === null ? (
          <p role="alert" className="p-4 text-sm text-muted-foreground sm:p-6">Could not load password reset activity. Refresh the page to try again.</p>
        ) : activity.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground sm:p-6">No recent password reset requests.</p>
        ) : (
          <ul className="divide-y divide-border" aria-label="Password reset activity by hour">
            {activity.map(({ hour, count, lastRequestedAt }) => (
              <li key={hour} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-6">
                <div>
                  <p className="text-sm font-medium">{dateTime.format(hour)}</p>
                  {lastRequestedAt && (
                    <p className="text-xs text-muted-foreground">Latest request at {dateTime.format(lastRequestedAt)}</p>
                  )}
                </div>
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                  {count} {count === 1 ? "request" : "requests"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
