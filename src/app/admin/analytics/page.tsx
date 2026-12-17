import { Metadata } from "next";
import Link from "@/components/mobile/MobileNavigation";
import {
  BarChart3,
  BookmarkPlus,
  CheckCircle2,
  Clock,
  Eye,
  Flag,
  Heart,
  MessageSquare,
  Shield,
  Star,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { adminDb, toIsoString } from "@/lib/firebase-admin";
import { listAdminLogs, listAdminUsers } from "@/lib/admin-firestore";
import { countRecentlySignedIn, formatAdminTime } from "@/lib/admin-time";
import { dayToDate, vietnamDay } from "@/lib/vietnamese-film-schedule";

export const metadata: Metadata = {
  title: "Admin Analytics | CineHub",
  description:
    "Operational analytics for CineHub users, engagement, source reports, and content signals.",
};

type CountItem = {
  label: string;
  count: number;
};

type TopMediaItem = {
  key: string;
  title: string;
  mediaType: string;
  count: number;
};

type RatingMediaItem = {
  key: string;
  title: string;
  mediaType: string;
  count: number;
  average: number;
};

const sourceStatusLabels: Record<string, string> = {
  open: "Open",
  reviewing: "Reviewing",
  resolved: "Resolved",
  dismissed: "Dismissed",
};

const sourceReasonLabels: Record<string, string> = {
  wrong_title: "Wrong title",
  wrong_episode: "Wrong episode",
  not_working: "Not working",
  poor_quality: "Poor quality",
  other: "Other",
};

function percentage(value: number, total: number) {
  if (!total) return 0;
  return Math.min(100, Math.round((value / total) * 100));
}

function countBy<T>(items: T[], getKey: (item: T) => string) {
  return items.reduce((acc: Record<string, number>, item) => {
    const key = getKey(item) || "unknown";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

function toCountItems(record: Record<string, number>, labels?: Record<string, string>): CountItem[] {
  return Object.entries(record)
    .map(([label, count]) => ({ label: labels?.[label] || label, count }))
    .sort((a, b) => b.count - a.count);
}

function timestampToDate(value: any) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  const date = new Date(toIsoString(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

const periods = [7, 30, 90] as const;
type ActivityDay = { date: string; users: number; admins: number };

function activityCounts(timestamps: unknown[], firstDay: number, lastDay: number) {
  const counts = new Map<number, number>();
  for (const value of timestamps) {
    const timestamp = timestampToDate(value)?.getTime();
    if (timestamp === undefined || !Number.isFinite(timestamp)) continue;
    const day = vietnamDay(timestamp);
    if (day >= firstDay && day <= lastDay) counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return counts;
}

function mediaTitle(data: FirebaseFirestore.DocumentData, fallback: string) {
  return data.title || data.name || data.media_title || fallback;
}

function topMediaFromDocs(docs: FirebaseFirestore.QueryDocumentSnapshot[]) {
  const map = new Map<string, TopMediaItem>();

  docs.forEach((doc) => {
    const data = doc.data();
    const mediaType = data.media_type || data.mediaType || "unknown";
    const mediaId = data.movie_id || data.tv_id || data.media_id || data.mediaId || "unknown";
    const key = data.media_key || `${mediaType}:${mediaId}`;
    const item = map.get(key) || {
      key,
      title: mediaTitle(data, key),
      mediaType,
      count: 0,
    };

    item.count += 1;
    if (!item.title || item.title === key) {
      item.title = mediaTitle(data, key);
    }
    map.set(key, item);
  });

  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
}

function ratingMediaFromDocs(docs: FirebaseFirestore.QueryDocumentSnapshot[]) {
  const map = new Map<
    string,
    { key: string; title: string; mediaType: string; count: number; total: number }
  >();

  docs.forEach((doc) => {
    const data = doc.data();
    const rating = Number(data.rating);
    if (Number.isNaN(rating)) return;

    const mediaType = data.media_type || data.mediaType || "unknown";
    const mediaId = data.movie_id || data.tv_id || data.media_id || data.mediaId || "unknown";
    const key = data.media_key || `${mediaType}:${mediaId}`;
    const item = map.get(key) || {
      key,
      title: mediaTitle(data, key),
      mediaType,
      count: 0,
      total: 0,
    };

    item.count += 1;
    item.total += rating;
    if (!item.title || item.title === key) {
      item.title = mediaTitle(data, key);
    }
    map.set(key, item);
  });

  return Array.from(map.values())
    .map((item): RatingMediaItem => ({
      key: item.key,
      title: item.title,
      mediaType: item.mediaType,
      count: item.count,
      average: Number((item.total / item.count).toFixed(1)),
    }))
    .sort((a, b) => b.count - a.count || b.average - a.average)
    .slice(0, 5);
}

async function getAnalyticsData(period: number) {
  const [
    users,
    adminLogs,
    ratingsSnapshot,
    reviewsSnapshot,
    watchlistsSnapshot,
    historySnapshot,
    favoriteActorsSnapshot,
    userActivitySnapshot,
    sourceReportsSnapshot,
  ] = await Promise.all([
    listAdminUsers(),
    listAdminLogs(),
    adminDb.collection("ratings").get(),
    adminDb.collection("reviews").get(),
    adminDb.collection("watchlists").get(),
    adminDb.collection("watch_history").get(),
    adminDb.collection("favorite_actors").get(),
    adminDb.collection("user_activity_logs").get(),
    adminDb.collection("source_reports").get(),
  ]);

  const sourceReports = sourceReportsSnapshot.docs.map((doc) => doc.data());
  const ratings = ratingsSnapshot.docs.map((doc) => doc.data());
  const ratingValues = ratings
    .map((rating) => Number(rating.rating))
    .filter((rating) => !Number.isNaN(rating));
  const averageRating = ratingValues.length
    ? Number((ratingValues.reduce((sum, value) => sum + value, 0) / ratingValues.length).toFixed(1))
    : 0;
  const ratingDistribution = [5, 4, 3, 2, 1].map((rating) => ({
    label: `${rating} star`,
    count: ratingValues.filter((value) => Math.round(value) === rating).length,
  }));

  const today = vietnamDay();
  const firstDay = today - period + 1;
  const userCounts = activityCounts(userActivitySnapshot.docs.map((doc) => doc.get("timestamp") || doc.get("created_at")), firstDay, today);
  const adminCounts = activityCounts(adminLogs.map((log) => log.created_at), firstDay, today);
  const activityByDay = Array.from({ length: period }, (_, index): ActivityDay => {
    const day = firstDay + index;
    return { date: dayToDate(day), users: userCounts.get(day) ?? 0, admins: adminCounts.get(day) ?? 0 };
  });

  const openSourceReports = sourceReports.filter(
    (report) => (report.status || "open") === "open"
  ).length;
  const reviewingSourceReports = sourceReports.filter(
    (report) => report.status === "reviewing"
  ).length;
  const unresolvedSourceReports = openSourceReports + reviewingSourceReports;
  const activeUsers = users.filter((user) => user.isActive).length;
  const verifiedUsers = users.filter((user) => user.emailVerified).length;
  const totalSavedContent =
    watchlistsSnapshot.size + historySnapshot.size + favoriteActorsSnapshot.size;
  const engagementPerUser = users.length
    ? Number((userActivitySnapshot.size / users.length).toFixed(1))
    : 0;
  return {
    totals: {
      users: users.length,
      activeUsers,
      inactiveUsers: users.length - activeUsers,
      verifiedUsers,
      ratings: ratingsSnapshot.size,
      reviews: reviewsSnapshot.size,
      watchlistItems: watchlistsSnapshot.size,
      historyItems: historySnapshot.size,
      favoriteActors: favoriteActorsSnapshot.size,
      adminLogs: adminLogs.length,
      userActivities: userActivitySnapshot.size,
      sourceReports: sourceReportsSnapshot.size,
      openSourceReports,
      reviewingSourceReports,
      unresolvedSourceReports,
      averageRating,
      engagementPerUser,
      recentlySignedIn: countRecentlySignedIn(users),
      totalSavedContent,
    },
    usersByRole: toCountItems(countBy(users, (user) => user.role || "user")),
    usersByProvider: toCountItems(countBy(users, (user) => user.provider || "local")),
    sourceReportsByStatus: toCountItems(
      countBy(sourceReports, (report) => report.status || "open"),
      sourceStatusLabels
    ),
    sourceReportsByReason: toCountItems(
      countBy(sourceReports, (report) => report.reason || "other"),
      sourceReasonLabels
    ),
    ratingDistribution,
    activityByDay,
    topWatchlist: topMediaFromDocs(watchlistsSnapshot.docs),
    topHistory: topMediaFromDocs(historySnapshot.docs),
    topRatedMedia: ratingMediaFromDocs(ratingsSnapshot.docs),
    recentAdminLogs: adminLogs.slice(0, 5),
  };
}

function MetricCard({
  title,
  value,
  detail,
  icon: Icon,
  tone = "primary",
}: {
  title: string;
  value: string | number;
  detail: string;
  icon: typeof Users;
  tone?: "primary" | "amber" | "emerald" | "rose";
}) {
  const toneClass =
    tone === "amber"
      ? "bg-amber-500/10 text-amber-300"
      : tone === "emerald"
        ? "bg-emerald-500/10 text-emerald-300"
        : tone === "rose"
          ? "bg-rose-500/10 text-rose-300"
          : "bg-primary/10 text-primary";

  return (
    <Card className="min-h-[150px] border-slate-800 bg-slate-950/75 shadow-none">
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
        <CardTitle className="text-sm font-medium text-slate-400">{title}</CardTitle>
        <div className={`rounded-lg p-2 ${toneClass}`}>
          <Icon className="h-5 w-5" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold tracking-tight text-white">{value}</div>
        <p className="mt-2 text-sm leading-5 text-slate-400">{detail}</p>
      </CardContent>
    </Card>
  );
}

function DistributionCard({
  title,
  items,
  total,
  detail,
}: {
  title: string;
  items: CountItem[];
  total: number;
  detail?: string;
}) {
  return (
    <Card className="border-slate-800 bg-slate-950/75 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-base text-white">{title}</CardTitle>
        {detail && <p className="text-sm text-slate-400">{detail}</p>}
      </CardHeader>
      <CardContent className="space-y-4">
        {items.length ? (
          items.map((item) => (
            <div key={item.label} className="space-y-2">
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="truncate capitalize text-slate-300">{item.label}</span>
                <span className="font-medium text-slate-100">{item.count}</span>
              </div>
              <Progress value={percentage(item.count, total)} className="h-2 bg-slate-800" />
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-400">No data yet</p>
        )}
      </CardContent>
    </Card>
  );
}

function ActivityChart({ items, period }: { items: ActivityDay[]; period: number }) {
  const peak = Math.max(0, ...items.flatMap(({ users, admins }) => [users, admins]));

  return (
    <Card className="min-w-0 border-slate-800 bg-slate-950/75 shadow-none">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base text-white">Activity over time</CardTitle>
            <p className="mt-1 text-sm text-slate-400">
              Daily events in Vietnam time (UTC+7).
            </p>
          </div>
          <nav aria-label="Activity date range" className="flex flex-wrap gap-2">
            {periods.map((days) => (
              <Link key={days} href={`/admin/analytics?days=${days}`} scroll={false} aria-current={days === period ? "page" : undefined}
                className={`inline-flex min-h-10 items-center rounded-lg border px-3 text-sm ${days === period ? "border-primary/45 bg-primary/10 text-primary" : "border-slate-700 text-slate-300 hover:bg-slate-800"}`}>
                {days} days
              </Link>
            ))}
          </nav>
        </div>
      </CardHeader>
      {peak === 0 ? (
        <CardContent>
          <p className="rounded-xl border border-dashed border-slate-700 px-4 py-8 text-center text-sm text-slate-400">
            No user events or admin actions in the last {period} days.
          </p>
        </CardContent>
      ) : <CardContent className="min-w-0 space-y-3">
        <div className="flex flex-wrap gap-4 text-xs text-slate-300">
          <span><span aria-hidden="true" className="mr-1.5 inline-block size-2 rounded-full bg-teal-300" />User events</span>
          <span><span aria-hidden="true" className="mr-1.5 inline-block size-2 rounded-full bg-indigo-300" />Admin actions</span>
        </div>
        <div tabIndex={0} role="region" aria-label="Scrollable daily activity chart" className="relative min-w-0 overflow-x-auto pb-2 focus-visible:outline-2 focus-visible:outline-primary">
          <ol className="grid h-42 gap-2" style={{ gridTemplateColumns: `repeat(${items.length},minmax(34px,1fr))`, minWidth: items.length * 42 }}>
            {items.map(({ date, users, admins }) => {
              const label = date.slice(5).replace("-", "/");
              const tooltip = `${label} · User events: ${users} · Admin actions: ${admins}`;
              return (
                <li key={date} className="flex min-w-0 flex-col gap-2" title={tooltip}>
                  <span className="sr-only">{tooltip}</span>
                  <div aria-hidden="true" className="flex min-h-0 flex-1 items-end gap-1 border-b border-slate-700">
                    <span className="flex-1 rounded-t bg-teal-300" style={{ height: `${(users / peak) * 100}%` }} />
                    <span className="flex-1 rounded-t bg-indigo-300" style={{ height: `${(admins / peak) * 100}%` }} />
                  </div>
                  <span aria-hidden="true" className="text-center text-[11px] tabular-nums text-slate-400">{label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </CardContent>}
    </Card>
  );
}

function TopMediaTable({
  title,
  items,
  countLabel,
}: {
  title: string;
  items: TopMediaItem[];
  countLabel: string;
}) {
  return (
    <Card className="border-slate-800 bg-slate-950/75 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-base text-white">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length ? (
          items.map((item, index) => (
            <div
              key={item.key}
              className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/45 p-3"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950 text-sm font-semibold text-slate-400">
                {index + 1}
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium text-white">{item.title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className="capitalize border-slate-700 text-slate-300"
                  >
                    {item.mediaType}
                  </Badge>
                  <span className="text-xs text-slate-500">
                    {item.count} {countLabel.toLowerCase()}
                  </span>
                </div>
              </div>
              <div className="rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-sm font-semibold text-primary">
                {item.count}
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-xl border border-slate-800 bg-slate-900/45 p-8 text-center text-sm text-slate-400">
            No data yet
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function RatedMediaTable({ items }: { items: RatingMediaItem[] }) {
  return (
    <Card className="border-slate-800 bg-slate-950/75 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-base text-white">Most rated media</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length ? (
          items.map((item, index) => (
            <div
              key={item.key}
              className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/45 p-3"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950 text-sm font-semibold text-slate-400">
                {index + 1}
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium text-white">{item.title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className="capitalize border-slate-700 text-slate-300"
                  >
                    {item.mediaType}
                  </Badge>
                  <span className="text-xs text-slate-500">
                    {item.count} ratings
                  </span>
                </div>
              </div>
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-sm font-semibold text-amber-200">
                {item.average}/5
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-xl border border-slate-800 bg-slate-900/45 p-8 text-center text-sm text-slate-400">
            No ratings yet
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const requested = Number((await searchParams).days);
  const period = periods.find((days) => days === requested) ?? 7;
  const data = await getAnalyticsData(period).catch(() => null);
  if (!data) return (
    <div className="container mx-auto space-y-4 px-4 py-6">
      <h1 className="text-3xl font-bold">Analytics</h1>
      <p role="alert" className="text-sm text-amber-300">Analytics data is unavailable. Refresh to try again.</p>
    </div>
  );

  return (
    <div className="container mx-auto space-y-8 px-4 py-6">
      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-5 shadow-2xl md:p-7">
        <div className="grid gap-6 xl:grid-cols-[1fr_360px] xl:items-center">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl bg-primary/10 p-3">
                <BarChart3 className="h-7 w-7 text-primary" />
              </div>
              <div>
                <h1 className="text-3xl font-bold tracking-tight text-white md:text-4xl">
                  Analytics
                </h1>
                <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-400 md:text-base">
                  A cleaner operations view for users, engagement, content demand,
                  ratings, and playback source health.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <p className="text-xs uppercase tracking-wider text-slate-500">Users</p>
                <p className="mt-2 text-2xl font-bold text-white">
                  {data.totals.users.toLocaleString()}
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  {data.totals.activeUsers} enabled accounts
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <p className="text-xs uppercase tracking-wider text-slate-500">Engagement</p>
                <p className="mt-2 text-2xl font-bold text-white">
                  {data.totals.userActivities.toLocaleString()}
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  {data.totals.engagementPerUser} events per user
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <p className="text-xs uppercase tracking-wider text-slate-500">Saved content</p>
                <p className="mt-2 text-2xl font-bold text-white">
                  {data.totals.totalSavedContent.toLocaleString()}
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  watchlist, history, favorite actors
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-primary/25 bg-primary/10 p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-primary">Signed in over the last 7 days</p>
                <p className="mt-1 text-sm text-slate-300">
                  Distinct accounts with a recorded sign-in.
                </p>
              </div>
            </div>
            <div className="mt-6 flex items-end gap-3">
              <span className="text-5xl font-bold tracking-tight text-white">
                {data.totals.recentlySignedIn.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Source Reports"
          value={data.totals.sourceReports.toLocaleString()}
          detail={`${data.totals.unresolvedSourceReports} unresolved reports need attention`}
          icon={Flag}
          tone={data.totals.unresolvedSourceReports ? "rose" : "emerald"}
        />
        <MetricCard
          title="Ratings"
          value={data.totals.ratings.toLocaleString()}
          detail={`Average score ${data.totals.averageRating || 0}/5`}
          icon={Star}
          tone="amber"
        />
        <MetricCard
          title="Reviews"
          value={data.totals.reviews.toLocaleString()}
          detail="Community reviews saved in Firestore"
          icon={MessageSquare}
        />
        <MetricCard
          title="Verified Users"
          value={data.totals.verifiedUsers.toLocaleString()}
          detail={`${percentage(data.totals.verifiedUsers, data.totals.users)}% of all users`}
          icon={Shield}
          tone="emerald"
        />
      </section>

      <ActivityChart items={data.activityByDay} period={period} />

      <section className="grid gap-6 lg:grid-cols-2 xl:grid-cols-4">
        <DistributionCard
          title="Users by role"
          items={data.usersByRole}
          total={data.totals.users}
          detail="Admin/user split from Firestore users."
        />
        <DistributionCard
          title="Auth providers"
          items={data.usersByProvider}
          total={data.totals.users}
          detail="How users sign in to CineHub."
        />
        <DistributionCard
          title="Rating spread"
          items={data.ratingDistribution}
          total={data.totals.ratings}
          detail="Distribution of saved user ratings."
        />
        <DistributionCard
          title="Source report status"
          items={data.sourceReportsByStatus}
          total={data.totals.sourceReports}
          detail="Playback issue triage state."
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="grid gap-6 lg:grid-cols-2">
          <TopMediaTable
            title="Most saved watchlist items"
            items={data.topWatchlist}
            countLabel="Saves"
          />
          <TopMediaTable
            title="Most watched items"
            items={data.topHistory}
            countLabel="Views"
          />
        </div>

        <DistributionCard
          title="Report reasons"
          items={data.sourceReportsByReason}
          total={data.totals.sourceReports}
          detail="Why users report a playback source."
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        <RatedMediaTable items={data.topRatedMedia} />

        <Card className="border-slate-800 bg-slate-950/75 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-white">Recent admin activity</CardTitle>
            <p className="text-sm text-slate-400">
              Latest moderation or admin-side changes.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recentAdminLogs.length ? (
              data.recentAdminLogs.map((log: any) => (
                <div
                  key={log.id || `${log.action}-${log.created_at}`}
                  className="rounded-xl border border-slate-800 bg-slate-900/50 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                    <p className="min-w-0 font-medium text-white [overflow-wrap:anywhere]">{log.action || "Admin action"}</p>
                    <Badge variant="outline" className="max-w-full items-start justify-start whitespace-normal border-slate-700 text-slate-300">
                      <Clock aria-hidden="true" className="mt-0.5 shrink-0" />
                      <span>{formatAdminTime(log.created_at)} (UTC+7)</span>
                    </Badge>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-400 [overflow-wrap:anywhere]">
                    {log.details || log.description || "No extra detail recorded."}
                  </p>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-300" />
                <p className="mt-3 text-sm text-slate-400">No admin logs yet.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-5 sm:grid-cols-3">
        <MetricCard
          title="Watchlist Items"
          value={data.totals.watchlistItems.toLocaleString()}
          detail="Movies and TV shows saved by users"
          icon={BookmarkPlus}
        />
        <MetricCard
          title="Watch History"
          value={data.totals.historyItems.toLocaleString()}
          detail="Media entries watched by users"
          icon={Eye}
        />
        <MetricCard
          title="Favorite Actors"
          value={data.totals.favoriteActors.toLocaleString()}
          detail="Actors saved by users"
          icon={Heart}
          tone="emerald"
        />
      </section>

    </div>
  );
}
