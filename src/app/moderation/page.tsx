import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "@/components/mobile/MobileNavigation";
import { Activity, ArrowUpRight, CheckCheck, ChevronRight, CircleDot, Flag, ListTodo, ListVideo, MessageSquareText, ScanEye, ShieldCheck, Siren, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ModerationFilters from "@/components/moderation/ModerationFilters";
import ModerationReportActions from "@/components/moderation/ModerationReportActions";
import ModerationSidebar from "@/components/moderation/ModerationSidebar";
import { formatAdminTime } from "@/lib/admin-time";
import { requireModerationPageSession } from "@/lib/admin-page-session";
import { countReviewReports, countReviewWork, listReviewReports } from "@/lib/review-moderation-store";
import { countActiveSourceReports, listSourceTriage } from "@/lib/source-moderation-store";
import { listMyModerationActivity } from "@/lib/moderation-activity";
import { moderationActions, reportReasons, reportStatuses, reviewPriorities, sourceTriageActions, type ModerationAction, type ReportStatus, type SourceTriageAction } from "@/lib/review-moderation";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Moderation Queue | CineHub", robots: { index: false, follow: false } };
const states = [
  { id: "new", Icon: CircleDot },
  { id: "reviewing", Icon: ScanEye },
  { id: "resolved", Icon: CheckCheck },
] as const;

const historyLabels = { ...moderationActions, escalate: sourceTriageActions.escalate };
const viewInfo = {
  overview: { title: "Overview", detail: "See which reports need attention and pick up where you left off." },
  reviews: { title: "Review Reports", detail: "Investigate community reports and manage review visibility." },
  sources: { title: "Source Reports", detail: "Check playback issues and pass source changes to Admin." },
  mine: { title: "My Work", detail: "Open review reports assigned to you." },
  activity: { title: "My Activity", detail: "Your most recent actions across the review and source queues." },
  priority: { title: "Priority", detail: "Open review reports marked High or Urgent." },
  escalated: { title: "Admin Handoffs", detail: "Review reports waiting for an Admin decision." },
} as const;

function CaseCard({ icon: Icon, title, context, date, status, notice, extra, children, actions, href, linkText, history }: {
  icon: typeof Flag; title: string; context: string; date: string; status: string; notice?: string; children: ReactNode;
  extra?: ReactNode; actions: ReactNode; href?: string | null; linkText: string;
  history: { action: ModerationAction | SourceTriageAction; by: string; note: string; at: string }[];
}) {
  return (
    <article className="min-w-0 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/65">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 bg-slate-900/45 p-4 sm:p-5">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-teal-200/15 bg-teal-300/10 text-teal-200"><Icon aria-hidden="true" className="size-4" /></span>
          <div className="min-w-0 space-y-1">
            <h3 className="font-semibold text-white [overflow-wrap:anywhere]">{title}</h3>
            <p className="text-xs text-slate-400 [overflow-wrap:anywhere]">{context}{date && <> · <time dateTime={date}>{formatAdminTime(date)}</time> (UTC+7)</>}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline" className="border-slate-700 bg-slate-800/65 text-slate-200">{status}</Badge>
          {notice && <Badge variant="outline" className="border-amber-300/25 bg-amber-400/10 text-amber-100">{notice}</Badge>}
          {extra}
        </div>
      </header>
      <div className="space-y-3 p-4 sm:px-5">
        {children}
        {history.length > 0 && <details className="group rounded-lg border border-slate-800/90 bg-slate-900/40 p-3 text-sm text-slate-300">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden"><ChevronRight aria-hidden="true" className="size-4 text-teal-200 transition-transform group-open:rotate-90" />Activity history <span className="text-xs text-slate-400">{history.length}</span></summary>
          <ul className="ml-2 mt-3 space-y-2 border-l border-slate-700 pl-3">
            {history.slice().reverse().map((event, index) => (
              <li key={index} className="[overflow-wrap:anywhere]">
                <p>{historyLabels[event.action]} · {event.by} · <time dateTime={event.at}>{formatAdminTime(event.at)}</time></p>
                {event.note && <p className="mt-0.5 whitespace-pre-wrap text-slate-400">{event.note}</p>}
              </li>
            ))}
          </ul>
        </details>}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-slate-900/45 p-3 sm:px-5">
        {actions}
        {href && <Link href={href} className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-2 text-sm text-teal-200 hover:bg-teal-400/10">{linkText}<ArrowUpRight aria-hidden="true" className="size-4" /></Link>}
      </footer>
    </article>
  );
}

function ActivityPanel({ entries, preview }: { entries: Awaited<ReturnType<typeof listMyModerationActivity>> | null; preview: boolean }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/60" aria-label="Recent activity">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/60 px-4 py-4 sm:px-6">
        <h2 className="inline-flex items-center gap-2 font-semibold text-white"><Activity aria-hidden="true" className="size-4 text-teal-200" />{preview ? "Recent activity" : "Action history"}</h2>
        {preview && <Link href="/moderation?queue=activity" className="text-sm text-teal-200 hover:underline">View activity</Link>}
      </header>
      {!entries ? <p role="alert" className="px-4 py-8 text-sm text-rose-200 sm:px-6">Could not load your activity.</p> : entries.length ?
        <ul className="divide-y divide-slate-800/85">
          {(preview ? entries.slice(0, 5) : entries).map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3.5 sm:px-6">
              <div className="min-w-0"><p className="text-sm font-semibold text-slate-100">{historyLabels[entry.action as ModerationAction] ?? "Report updated"}</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-400 [overflow-wrap:anywhere]">{entry.note || (entry.queue === "source" ? "Source report" : "Review report")}</p></div>
              <time dateTime={entry.at} className="text-xs text-slate-400">{formatAdminTime(entry.at)} (UTC+7)</time>
            </li>
          ))}
        </ul> : <p className="px-4 py-8 text-sm text-slate-400 sm:px-6">Your moderation actions will appear here.</p>}
    </section>
  );
}

export default async function ModerationPage({ searchParams }: { searchParams: Promise<{ queue?: string; status?: string; after?: string }> }) {
  const [user, params] = await Promise.all([requireModerationPageSession(), searchParams]);
  const view = typeof params.queue === "string" && Object.hasOwn(viewInfo, params.queue) ? params.queue as keyof typeof viewInfo : params.status ? "reviews" : "overview";
  const sources = view === "sources";
  const overview = view === "overview";
  const work = view === "mine" || view === "priority" || view === "escalated" ? view : undefined;
  const status: ReportStatus = typeof params.status === "string" && Object.hasOwn(reportStatuses, params.status) ? params.status as ReportStatus : "new";
  const afterPattern = sources ? /^[a-zA-Z0-9_-]{1,100}$/ : /^[a-f0-9]{64}$/;
  const after = typeof params.after === "string" && afterPattern.test(params.after) ? params.after : undefined;
  const basePath = view === "reviews" ? `/moderation?queue=reviews&status=${status}` : `/moderation?queue=${view}`;
  const admin = user.role === "admin";
  const [reviewQueue, sourceQueue, counts, activity, personalCounts] = await Promise.all([
    view === "reviews" || work ? listReviewReports(status, after, work ? { view: work, uid: user.uid } : undefined).catch((error) => { console.error("Review queue failed", error); return null; }) : null,
    sources ? listSourceTriage(after).catch((error) => { console.error("Source queue failed", error); return null; }) : null,
    view === "reviews" || overview ? Promise.all(states.map(({ id }) => countReviewReports(id).catch(() => null))) : [],
    view === "activity" || overview ? listMyModerationActivity(user.uid).catch((error) => { console.error("Activity load failed", error); return null; }) : null,
    overview ? Promise.all([
      countReviewWork("mine", user.uid).catch(() => null), countReviewWork("priority", user.uid).catch(() => null),
      countReviewWork("escalated", user.uid).catch(() => null), countActiveSourceReports().catch(() => null),
    ]) : [],
  ]);
  const next = reviewQueue?.next ?? sourceQueue?.next;
  const reviewCases = reviewQueue?.items.map((report) => {
    const actions: ModerationAction[] = ["note"];
    if (admin || ((!report.assignment || report.assignment.id === user.uid) && !report.escalated)) {
      if (report.status === "resolved") actions.unshift("reopen");
      else {
        actions.unshift(report.assignment ? "release" : "claim");
        if (report.status === "new") actions.push("review");
        actions.push("priority");
        if (report.canHide) actions.push("hide");
        actions.push("dismiss");
        actions.push(report.escalated ? "return" : "escalate");
      }
      if (report.canRestore) actions.unshift("restore");
    }
    const reason = reportReasons[report.reason];
    return {
      id: report.id, kind: report.mediaType, category: reason, searchable: [reason, report.author, report.content, report.note, report.mediaId].join(" "),
      content: <CaseCard icon={MessageSquareText} title={reason} context={`Review by ${report.author}`} date={report.createdAt} status={reportStatuses[report.status]} notice={report.hidden ? "Review hidden" : undefined}
        extra={<>
          {report.priority !== "normal" && <Badge variant="outline" className={report.priority === "urgent" ? "border-rose-400/35 bg-rose-400/10 text-rose-100" : "border-amber-400/35 bg-amber-400/10 text-amber-100"}>{reviewPriorities[report.priority]}</Badge>}
          {report.escalated && <Badge variant="outline" className="border-violet-400/35 bg-violet-400/10 text-violet-100">Awaiting Admin</Badge>}
        </>}
        actions={<ModerationReportActions key={report.version} id={report.id} version={report.version} actions={actions} uid={user.uid} priority={report.priority} />}
        href={`/${report.mediaType}/${report.mediaId}#reviews`} linkText="Open title" history={report.history}>
        {report.note && <p className="whitespace-pre-wrap text-sm text-slate-300 [overflow-wrap:anywhere]">{report.note}</p>}
        {report.assignment && <p className="text-xs text-slate-400 [overflow-wrap:anywhere]">Assigned to {report.assignment.id === user.uid ? "you" : report.assignment.name}</p>}
        <details className="group rounded-lg border border-slate-800 bg-slate-900/65 p-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-white [&::-webkit-details-marker]:hidden"><ChevronRight aria-hidden="true" className="size-4 text-teal-200 transition-transform group-open:rotate-90" />Reported review</summary>
          <p className="mt-2 whitespace-pre-wrap pl-6 text-sm leading-relaxed text-slate-200 [overflow-wrap:anywhere]">{report.content}</p>
        </details>
        {report.availability !== "original" && <p className="text-sm text-amber-200">{report.availability === "edited" ? "The author has edited this review since it was reported." : "The author has removed this review."}</p>}
      </CaseCard>,
    };
  });
  const sourceCases = sourceQueue?.items.map((report) => {
    const actions: SourceTriageAction[] = ["note"];
    if (report.status === "Open") actions.unshift("review");
    if (!report.escalated) actions.push("escalate");
    return {
      id: report.id, kind: report.mediaType, category: report.reason, searchable: [report.title, report.source, report.reason, report.note, report.episode].join(" "),
      content: <CaseCard icon={ListVideo} title={report.title} context={[report.reason, report.source, report.episode].filter(Boolean).join(" · ")} date={report.createdAt}
        status={report.status} notice={report.escalated ? "Escalated" : undefined} actions={<ModerationReportActions key={report.version} queue="sources" id={report.id} version={report.version} actions={actions} uid={user.uid} />}
        href={report.href} linkText="Check playback" history={report.history}>
        {report.note && <p className="whitespace-pre-wrap text-sm text-slate-300 [overflow-wrap:anywhere]">{report.note}</p>}
      </CaseCard>,
    };
  });
  const cases = sources ? sourceCases : reviewCases;

  const metrics = [
    { title: "New reviews", count: counts[0], href: "/moderation?queue=reviews", Icon: Flag, tone: "bg-teal-400/10 text-teal-200" },
    { title: "My open cases", count: personalCounts[0], href: "/moderation?queue=mine", Icon: ListTodo, tone: "bg-sky-400/10 text-sky-200" },
    { title: "Priority cases", count: personalCounts[1], href: "/moderation?queue=priority", Icon: Siren, tone: "bg-rose-400/10 text-rose-200" },
    { title: "Admin handoffs", count: personalCounts[2], href: "/moderation?queue=escalated", Icon: TriangleAlert, tone: "bg-violet-400/10 text-violet-200" },
    { title: "Playback reports", count: personalCounts[3], href: "/moderation?queue=sources", Icon: ListVideo, tone: "bg-amber-400/10 text-amber-200" },
  ];
  const screen = viewInfo[view];

  return (
    <div className="min-h-dvh bg-[#0c1523] md:flex">
      <ModerationSidebar view={view} name={user.name} admin={admin} />
      <main className="mx-auto w-full max-w-[100rem] min-w-0 flex-1 space-y-5 px-3 py-5 sm:px-6 lg:px-8 lg:py-7">
        <header className="relative isolate overflow-hidden rounded-3xl border border-slate-700/90 bg-[radial-gradient(ellipse_at_top_right,#18424d,transparent_65%),linear-gradient(135deg,#16233a,#0e1727)] p-5 sm:p-8">
          <ShieldCheck aria-hidden="true" className="pointer-events-none absolute -right-10 -top-11 -z-10 size-52 -rotate-12 text-teal-200/10 sm:right-8 sm:size-60" />
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">{screen.title}</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">{screen.detail}</p>
          {overview && <Button asChild className="mt-4"><Link href="/moderation?queue=reviews">Open review queue <ArrowUpRight aria-hidden="true" /></Link></Button>}
        </header>
        {overview ? (
          <>
            <section aria-label="Queue totals" className="grid grid-cols-2 gap-2.5 lg:grid-cols-3 xl:grid-cols-5">
              {metrics.map(({ title, count, href, Icon, tone }) => (
                <Link key={title} href={href} className="group grid min-w-0 gap-2 rounded-2xl border border-slate-800 bg-slate-950/65 p-3 hover:border-teal-400/35 focus-visible:outline-2 focus-visible:outline-teal-300 sm:p-4">
                  <div className="flex items-center justify-between gap-1"><span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", tone)}><Icon aria-hidden="true" className="size-4" /></span><ArrowUpRight aria-hidden="true" className="size-3.5 text-slate-400 group-hover:text-teal-200" /></div>
                  <p className="text-2xl font-semibold tabular-nums text-white sm:text-3xl">{count ?? "—"}</p>
                  <p className="text-xs font-medium text-slate-300 sm:text-sm">{title}</p>
                </Link>
              ))}
            </section>
            <ActivityPanel entries={activity} preview />
          </>
        ) : view === "activity" ? <ActivityPanel entries={activity} preview={false} /> : (
          <section className="min-w-0 space-y-4" aria-label={screen.title}>
            {view === "reviews" && <nav aria-label="Review status" className="flex flex-wrap gap-2 rounded-2xl border border-slate-800 bg-slate-950/70 p-2">
              {states.map(({ id, Icon }, index) => (
                <Button asChild key={id} variant={status === id ? "secondary" : "ghost"} size="sm" className="h-9 px-2.5">
                  <Link href={"/moderation?queue=reviews&status=" + id} aria-current={status === id ? "page" : undefined}>
                    <Icon aria-hidden="true" className="hidden text-teal-200 sm:block" />{reportStatuses[id]}{counts[index] != null && <span className="text-xs tabular-nums text-slate-400">{counts[index]}</span>}
                  </Link>
                </Button>
              ))}
            </nav>}
            {admin && sources && <Button asChild variant="outline" size="sm"><Link href="/admin/source-reports?status=escalated">Escalated playback reports <ArrowUpRight aria-hidden="true" /></Link></Button>}
            {!cases ? <p role="alert" className="rounded-xl border border-rose-400/20 p-4 text-rose-200">Could not load the reports. Refresh to try again.</p> :
              cases.length ? <ModerationFilters key={basePath + ":" + (after ?? "")} cases={cases} /> :
                <div className="grid justify-items-center gap-3 rounded-2xl border border-dashed border-slate-700 bg-slate-950/60 px-4 py-14 text-center text-slate-300">
                  <span className="grid size-12 place-items-center rounded-xl bg-teal-300/10"><CheckCheck aria-hidden="true" className="size-5 text-teal-200" /></span>
                  <p>{sources ? "No open playback reports." : view === "mine" ? "No open cases assigned to you." : "No reports in this view."}</p>
                  {view === "mine" && <Link href="/moderation?queue=reviews" className="text-sm text-teal-200 hover:underline">Browse the review queue</Link>}
                </div>}
            {(after || next) && <nav aria-label="Report pages" className="flex flex-wrap gap-2">
              {after && <Button asChild variant="outline"><Link href={basePath}>First page</Link></Button>}
              {next && <Button asChild variant="outline"><Link href={basePath + "&after=" + next}>Next page</Link></Button>}
            </nav>}
          </section>
        )}
      </main>
    </div>
  );
}
