import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "@/components/mobile/MobileNavigation";
import {
  ArrowRight,
  Users,
  Activity,
  Star,
  BarChart3,
  Bookmark,
  Shield,
  Clock,
  Eye,
  Flag,
  Mail,
  User,
  MessageSquareWarning,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { countRecentlySignedIn, formatAdminTime } from "@/lib/admin-time";
import { Metadata } from "next";
import { DashboardPaginationComponent } from "@/components/admin/DashboardPagination";
import { adminDb } from "@/lib/firebase-admin";
import { listAdminLogs, listAdminUsers } from "@/lib/admin-firestore";
import { isActiveSourceReport, isPendingContactMessage } from "@/lib/admin-work-queue";
import { requireAdminPageSession } from "@/lib/admin-page-session";
import { countReviewWork } from "@/lib/review-moderation-store";

export const metadata: Metadata = {
  title: "Admin Dashboard | CineHub",
  description: "Admin dashboard for managing users and system",
};

const DASHBOARD_ITEMS_PER_PAGE = 5;

async function getStats() {
  try {
    const [
      ratingsSnapshot,
      watchlistSnapshot,
      sourceReportsSnapshot,
      contactMessagesSnapshot,
    ] = await Promise.all([
      adminDb.collection("ratings").get(),
      adminDb.collection("watchlists").get(),
      adminDb.collection("source_reports").get(),
      adminDb.collection("contact_messages").get(),
    ]);

    const ratingValues = ratingsSnapshot.docs
      .map((doc) => Number(doc.data().rating))
      .filter((rating) => !Number.isNaN(rating));

    return {
      totalRatings: ratingsSnapshot.size,
      totalWatchlist: watchlistSnapshot.size,
      totalSourceReports: sourceReportsSnapshot.size,
      openSourceReports: sourceReportsSnapshot.docs.filter(
        (doc) => (doc.data().status || "open") === "open"
      ).length,
      reviewingSourceReports: sourceReportsSnapshot.docs.filter(
        (doc) => doc.data().status === "reviewing"
      ).length,
      escalatedSourceReports: sourceReportsSnapshot.docs.filter(
        (doc) => doc.get("moderation_escalated") === true && isActiveSourceReport(doc.get("status"))
      ).length,
      openContactMessages: contactMessagesSnapshot.docs.filter(
        (doc) => isPendingContactMessage(doc.data().status)
      ).length,
      averageRating: ratingValues.length
        ? Number(
            (
              ratingValues.reduce((sum, rating) => sum + rating, 0) /
              ratingValues.length
            ).toFixed(1)
          )
        : 0,
    };
  } catch (error) {
    console.error("Error in getStats:", error);
    return null;
  }
}

async function getUserStats() {
  try {
    const users = await listAdminUsers();
    return {
      total_users: users.length,
      enabled_users: users.filter((user) => user.isActive).length,
      signed_in_users: countRecentlySignedIn(users),
      admin_users: users.filter((user) => user.role === "admin").length,
      moderator_users: users.filter((user) => user.role === "moderator").length,
    };
  } catch (error) {
    console.error("Error in getUserStats:", error);
    return null;
  }
}

async function getRecentActivityLogs(page: number = 1) {
  try {
    const offset = (page - 1) * DASHBOARD_ITEMS_PER_PAGE;
    const logs = await listAdminLogs();
    const total = logs.length;
    const totalPages = Math.ceil(total / DASHBOARD_ITEMS_PER_PAGE);

    return {
      available: true,
      logs: logs.slice(offset, offset + DASHBOARD_ITEMS_PER_PAGE),
      pagination: {
        currentPage: page,
        totalPages,
        totalItems: total,
        itemsPerPage: DASHBOARD_ITEMS_PER_PAGE,
      },
    };
  } catch (error) {
    console.error("Error in getRecentActivityLogs:", error);
    return {
      available: false,
      logs: [],
      pagination: {
        currentPage: 1,
        totalPages: 1,
        totalItems: 0,
        itemsPerPage: DASHBOARD_ITEMS_PER_PAGE,
      },
    };
  }
}

function getActionBadgeVariant(action: string) {
  if (action.includes("delete")) return "destructive";
  if (action.includes("create")) return "default";
  if (action.includes("update")) return "secondary";
  return "outline";
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ activityPage?: string }>;
}) {
  const [params, admin] = await Promise.all([searchParams, requireAdminPageSession()]);
  const activityPage = Math.max(1, parseInt(params.activityPage || "1", 10) || 1);

  const [stats, userStats, recentLogsData, escalatedReviews] = await Promise.all([
    getStats(),
    getUserStats(),
    getRecentActivityLogs(activityPage),
    countReviewWork("escalated", admin.uid).catch(() => null),
  ]);

  const queue = [
    {
      title: "Playback reports",
      count: stats ? stats.openSourceReports + stats.reviewingSourceReports : null,
      detail: stats ? stats.openSourceReports + " open · " + stats.reviewingSourceReports + " reviewing" : "Data unavailable",
      href: "/admin/source-reports?status=active",
      icon: Flag,
    },
    {
      title: "Contact inbox",
      count: stats?.openContactMessages,
      detail: stats ? (stats.openContactMessages ? "Waiting for a reply" : "No messages waiting") : "Data unavailable",
      href: "/admin/contact-messages?status=pending",
      icon: Mail,
    },
    {
      title: "Review handoffs",
      count: escalatedReviews,
      detail: escalatedReviews === null ? "Data unavailable" : escalatedReviews ? "Awaiting your decision" : "No review handoffs waiting",
      href: "/moderation?queue=escalated",
      icon: MessageSquareWarning,
    },
    {
      title: "Playback handoffs",
      count: stats?.escalatedSourceReports,
      detail: stats ? (stats.escalatedSourceReports ? "Escalated by moderators" : "No playback handoffs waiting") : "Data unavailable",
      href: "/admin/source-reports?status=escalated",
      icon: Video,
    },
  ];

  const overview = [
    { label: "Registered users", value: userStats?.total_users, icon: Users },
    { label: "Enabled accounts", value: userStats?.enabled_users, icon: Shield },
    { label: "Signed in over the last 7 days", value: userStats?.signed_in_users, icon: Activity },
    { label: "Watchlist saves", value: stats?.totalWatchlist, icon: Bookmark },
    { label: "Ratings", value: stats?.totalRatings, detail: stats?.totalRatings ? stats.averageRating + "/5 average" : undefined, icon: Star },
    { label: "Playback reports", value: stats?.totalSourceReports, icon: Flag },
  ];

  return (
    <div className="container mx-auto space-y-8 px-4 py-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">Welcome back, {admin.name || "Admin"}.</p>
        </div>
        <Button asChild variant="outline" className="border-slate-700 text-slate-200">
          <Link href="/admin/analytics">
            <BarChart3 className="h-4 w-4" /> View analytics
          </Link>
        </Button>
      </header>

      <section aria-labelledby="work-queue-title" className="space-y-3">
        <h2 id="work-queue-title" className="text-lg font-semibold text-white">Needs attention</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {queue.map(({ title, count, detail, href, icon: Icon }) => (
            <Link
              key={title}
              href={href}
              className="group flex items-start gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4 transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5"
            >
              <div className={count ? "rounded-lg bg-amber-500/10 p-2.5 text-amber-300" : "rounded-lg bg-slate-800 p-2.5 text-slate-300"}>
                <Icon aria-hidden="true" className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-medium text-white">{title}</h3>
                <p className="mt-1 text-3xl font-semibold tabular-nums text-white">{count?.toLocaleString() ?? "—"}</p>
                <p className="mt-1 text-sm text-slate-400">{detail}</p>
              </div>
              <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-primary" />
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="overview-title" className="space-y-3">
        <h2 id="overview-title" className="text-lg font-semibold text-white">Overview</h2>
        {(!stats || !userStats) && <p role="alert" className="text-sm text-amber-300">Some overview data is unavailable. Refresh to try again.</p>}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {overview.map(({ label, value, detail, icon: Icon }) => (
            <div key={label} className="rounded-xl border border-slate-800 bg-slate-900/65 p-4">
              <dt className="flex items-center gap-2 text-sm text-slate-300">
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" /> {label}
              </dt>
              <dd className="mt-2 text-2xl font-semibold tabular-nums text-white">{value?.toLocaleString() ?? "—"}</dd>
              {detail && <dd className="mt-1 text-xs text-slate-400">{detail}</dd>}
            </div>
          ))}
        </dl>
      </section>

      {/*  User Role Stats */}
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="border border-primary/25 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 text-white shadow-lg">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-2">
                <p className="text-sm font-medium text-primary">
                  Regular Users
                </p>
                <p className="text-3xl font-bold">
                  {userStats ? (userStats.total_users - userStats.admin_users - userStats.moderator_users).toLocaleString() : "—"}
                </p>
                <p className="text-xs text-slate-400">
                  Standard access level
                </p>
              </div>
              <div className="shrink-0 rounded-2xl bg-primary/12 p-4">
                <Users aria-hidden="true" className="h-8 w-8 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="group hover:shadow-xl transition-all duration-300 cursor-pointer border border-primary/25 shadow-lg bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 text-white hover:border-primary/45">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <p className="text-primary text-sm font-medium">
                  Administrators
                </p>
                <p className="text-3xl font-bold">
                  {userStats?.admin_users.toLocaleString() ?? "—"}
                </p>
                <p className="text-slate-400 text-xs">Full system access</p>
              </div>
              <div className="p-4 rounded-2xl bg-primary/12 backdrop-blur-sm group-hover:bg-primary/20 transition-colors">
                <Shield className="h-8 w-8 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="group hover:shadow-xl transition-all duration-300 cursor-pointer border border-primary/25 shadow-lg bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 text-white hover:border-primary/45">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <p className="text-primary text-sm font-medium">
                  Moderators
                </p>
                <p className="text-3xl font-bold">
                  {userStats?.moderator_users.toLocaleString() ?? "—"}
                </p>
                <p className="text-slate-400 text-xs">Content moderation</p>
              </div>
              <div className="p-4 rounded-2xl bg-primary/12 backdrop-blur-sm group-hover:bg-primary/20 transition-colors">
                <Activity className="h-8 w-8 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/*  Recent Activity Section */}
      <Card className="border-primary/20 shadow-xl bg-gradient-to-br from-slate-800 to-slate-900">
        <CardHeader className="border-b border-primary/20 bg-gradient-to-r from-slate-800 to-slate-700">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-2">
              <CardTitle className="flex items-center space-x-3 text-xl text-white">
                <div className="p-2 rounded-xl bg-primary/10">
                  <Activity className="h-6 w-6 text-primary" />
                </div>
                <span>Recent Admin Activity</span>
              </CardTitle>
              <p className="text-sm text-slate-400">
                Latest administrative actions and system changes (Page{" "}
                {recentLogsData.pagination.currentPage} of{" "}
                {recentLogsData.pagination.totalPages})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                className="cursor-pointer border-slate-600 text-slate-300 hover:bg-slate-700"
                asChild
              >
                <Link href="/admin/activity-logs">
                  <Eye className="h-4 w-4 mr-2" />
                  View All
                </Link>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          {!recentLogsData.available ? (
            <p role="alert" className="text-sm text-amber-300">Activity data is unavailable. Refresh to try again.</p>
          ) : recentLogsData.logs.length === 0 ? (
            <div className="flex flex-col items-center space-y-4 py-12 text-center">
              <div className="p-4 rounded-full bg-slate-700">
                <Activity className="h-8 w-8 text-slate-400" />
              </div>
              <div className="space-y-2">
                <p className="text-lg font-medium text-slate-300">
                  No recent activity
                </p>
                <p className="text-sm text-slate-400">
                  Administrative actions will appear here when they occur
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-3">
              {(recentLogsData.logs as any).map((log: any) => (
                <div
                  key={log.id}
                  className="rounded-2xl border border-slate-700 bg-slate-950/35 p-4 transition-colors hover:border-primary/40 hover:bg-slate-800/70"
                >
                  <div className="grid gap-4 lg:grid-cols-[minmax(220px,1fr)_auto_minmax(190px,0.9fr)_minmax(260px,1.2fr)_minmax(120px,auto)] lg:items-center">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar className="h-10 w-10">
                        {log.admin_avatar && (
                          <AvatarImage
                            src={log.admin_avatar}
                            alt={log.admin_name || "Admin"}
                            className="object-cover"
                          />
                        )}
                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-medium">
                          {log.admin_name
                            ?.split(" ")
                            .map((n: string) => n[0])
                            .join("")
                            .slice(0, 2) || "AD"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-white">
                          {log.admin_name || "Unknown Admin"}
                        </div>
                        <div className="truncate text-xs text-slate-400">
                          {log.admin_email}
                        </div>
                      </div>
                    </div>

                    <Badge
                      variant={getActionBadgeVariant(log.action)}
                      className="h-8 w-fit cursor-pointer px-3 hover:opacity-80"
                    >
                      {log.action}
                    </Badge>

                    <div className="min-w-0 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2">
                      {log.target_user_name ? (
                        <div className="flex min-w-0 items-center gap-2">
                          <Avatar className="h-7 w-7">
                            {log.target_user_avatar && (
                              <AvatarImage
                                src={log.target_user_avatar}
                                alt={log.target_user_name || "User"}
                                className="object-cover"
                              />
                            )}
                            <AvatarFallback className="bg-slate-600 text-slate-300 text-xs">
                              {log.target_user_name
                                ?.split(" ")
                                .map((n: string) => n[0])
                                .join("")
                                .slice(0, 2)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-white">
                              {log.target_user_name}
                            </div>
                            <div className="truncate text-xs text-slate-400">
                              {log.target_user_email}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-sm text-slate-400">
                          <User className="h-4 w-4" />
                          <span>No target</span>
                        </div>
                      )}
                    </div>

                    <p className="min-w-0 text-sm leading-6 text-slate-300 lg:line-clamp-2">
                      {log.description}
                    </p>

                    <div className="flex items-center gap-2 text-sm text-slate-300 lg:justify-end">
                      <Clock className="h-4 w-4 text-slate-400" />
                      <div className="leading-tight">
                        <div className="font-medium text-white">
                          {formatAdminTime(log.created_at, "date")}
                        </div>
                        <div className="text-xs text-slate-400">
                          {formatAdminTime(log.created_at, "time")} (UTC+7)
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          <DashboardPaginationComponent
            currentPage={recentLogsData.pagination.currentPage}
            totalPages={recentLogsData.pagination.totalPages}
            totalItems={recentLogsData.pagination.totalItems}
          />
        </CardContent>
      </Card>
    </div>
  );
}
