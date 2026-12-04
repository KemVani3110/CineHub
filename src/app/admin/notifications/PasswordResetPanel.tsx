import { ChevronDown, KeyRound } from "lucide-react";
import { HOUR_MS, listRecentPasswordResetRequests } from "@/lib/password-reset-activity";

const localTime = {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Ho_Chi_Minh",
} as const;
const dateTime = new Intl.DateTimeFormat("en-US", {
  ...localTime,
  month: "short",
  day: "numeric",
});
const time = new Intl.DateTimeFormat("en-US", localTime);
const timeWithSeconds = new Intl.DateTimeFormat("en-US", { ...localTime, second: "2-digit" });

export default async function PasswordResetPanel() {
  const activity = await listRecentPasswordResetRequests().catch(() => null);
  const total = activity?.reduce((sum, bucket) => sum + bucket.count, 0) ?? 0;
  const limitTotal = activity?.reduce((sum, bucket) => sum + bucket.limited, 0) ?? 0;
  const firebaseTotal = activity?.reduce((sum, bucket) => sum + bucket.firebaseError, 0) ?? 0;
  const currentHour = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;
  const byHour = new Map(activity?.map((bucket) => [bucket.hour, bucket.count]));
  const hours = Array.from({ length: 24 }, (_, index) => currentHour - (23 - index) * HOUR_MS);
  const peak = Math.max(1, ...byHour.values());

  return (
      <section aria-labelledby="password-reset-title" className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 id="password-reset-title" className="flex items-center gap-2 text-lg font-semibold">
              <KeyRound size={18} className="text-primary" aria-hidden="true" /> Forgot Password
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Requests grouped by hour in Vietnam time (UTC+7).
            </p>
          </div>
          {activity && (
            <p className="shrink-0 rounded-lg bg-muted/60 px-3 py-2 text-sm">
              <strong>{total}</strong> {total === 1 ? "request" : "requests"} in the last 24 hourly periods
            </p>
          )}
        </div>
        {activity && (
          <div className="space-y-4 border-b border-border px-4 py-4 sm:px-6">
            <figure aria-labelledby="reset-chart-title">
              <figcaption id="reset-chart-title" className="mb-3 text-sm font-semibold">Accepted requests by hour</figcaption>
              <ol className="grid h-24 grid-cols-24 items-end gap-1 border-b border-border sm:h-32 sm:gap-2" aria-label="Hourly request counts">
                {hours.map((hour) => {
                  const count = byHour.get(hour) ?? 0;
                  const label = `${dateTime.format(hour)} · ${count} ${count === 1 ? "request" : "requests"}`;
                  return (
                    <li key={hour} className="flex h-full items-end" title={label}>
                      <span className="sr-only">{label}</span>
                      <span
                        aria-hidden="true"
                        className={`w-full rounded-t-sm ${count ? "bg-primary" : "bg-muted"}`}
                        style={{ height: count ? `${(count / peak) * 100}%` : 2 }}
                      />
                    </li>
                  );
                })}
              </ol>
              <div className="mt-2 flex justify-between gap-2 text-xs text-muted-foreground" aria-hidden="true">
                <span>{dateTime.format(hours[0])}</span>
                <span>{dateTime.format(currentHour)}</span>
              </div>
            </figure>
            {(limitTotal > 0 || firebaseTotal > 0) && (
              <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm">
                <p className="font-medium text-amber-200">Request issues in this period</p>
                <ul className="mt-1 space-y-1 text-muted-foreground">
                  {limitTotal > 0 && <li>Rate-limited requests: {limitTotal}</li>}
                  {firebaseTotal > 0 && <li>Firebase request errors: {firebaseTotal}</li>}
                </ul>
              </div>
            )}
          </div>
        )}
        {activity === null ? (
          <p role="alert" className="p-4 text-sm text-muted-foreground sm:p-6">Could not load password reset activity. Refresh the page to try again.</p>
        ) : activity.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground sm:p-6">No recent password reset requests.</p>
        ) : (
          <ul className="divide-y divide-border" aria-label="Password reset activity by hour">
            {activity.map(({ hour, count, lastRequestedAt, minuteCounts, limited, firebaseError }) => {
              const earlierCount = count - minuteCounts.reduce((sum, minute) => sum + minute.count, 0);
              return (
                <li key={hour}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-6 [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">{dateTime.format(hour)}</span>
                        {lastRequestedAt && (
                          <span className="block text-xs text-muted-foreground">Latest request at {time.format(lastRequestedAt)}</span>
                        )}
                      </span>
                      <span className="flex shrink-0 items-center gap-2 sm:gap-3">
                        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                          {count} {count === 1 ? "request" : "requests"}
                        </span>
                        <ChevronDown aria-hidden="true" size={16} className="text-muted-foreground transition-transform group-open:rotate-180" />
                      </span>
                    </summary>
                    <div className="border-t border-border bg-muted/25 px-4 py-4 sm:px-6">
                      <h3 className="text-sm font-semibold">Request details</h3>
                      {lastRequestedAt && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          Most recent request at <time dateTime={new Date(lastRequestedAt).toISOString()}>{timeWithSeconds.format(lastRequestedAt)}</time>
                        </p>
                      )}
                      {(limited > 0 || firebaseError > 0) && (
                        <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                          {limited > 0 && <li>Rate-limited requests: {limited}</li>}
                          {firebaseError > 0 && <li>Firebase request errors: {firebaseError}</li>}
                        </ul>
                      )}
                      {minuteCounts.length > 0 && (
                        <dl className="mt-3 divide-y divide-border">
                          {minuteCounts.map(({ time: minute, count: requests }) => (
                            <div key={minute} className="flex justify-between gap-3 py-2 text-sm">
                              <dt><time dateTime={new Date(minute).toISOString()}>{time.format(minute)}</time></dt>
                              <dd className="text-muted-foreground">{requests} {requests === 1 ? "request" : "requests"}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                      {earlierCount > 0 && (
                        <p className="mt-2 text-sm text-muted-foreground">
                          {earlierCount} {earlierCount === 1 ? "request was" : "requests were"} recorded in the hourly total only.
                        </p>
                      )}
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>
  );
}
