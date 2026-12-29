"use client";

import { formatAdminTime } from "@/lib/admin-time";
import Link from "@/components/mobile/MobileNavigation";
import { useAppRouter as useRouter } from "@/components/mobile/MobileNavigation";
import { useEffect, useMemo, useState } from "react";
import { getCoreRowModel, getPaginationRowModel, useReactTable } from "@tanstack/react-table";
import { ChevronDown, Download, ExternalLink, Flag, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { isActiveSourceReport } from "@/lib/admin-work-queue";
import { useToast } from "@/components/ui/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PAGE_SIZE = 5;

export type SourceReport = {
  id: string;
  media_type: "movie" | "tv";
  media_id: number;
  season_number: number | null;
  episode_number: number | null;
  title: string;
  source_name: string;
  source_url: string;
  reason: string;
  status: string;
  user_id: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
  moderation_escalated?: boolean;
  moderation_escalation_note?: string;
};

const statusOptions = [
  { value: "open", label: "Open" },
  { value: "reviewing", label: "Reviewing" },
  { value: "resolved", label: "Resolved" },
  { value: "dismissed", label: "Dismissed" },
];

const statusFilterOptions = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Open or reviewing" },
  { value: "escalated", label: "Escalated by Moderator" },
  ...statusOptions,
];

const mediaFilterOptions = [
  { value: "all", label: "All media" },
  { value: "movie", label: "Movies" },
  { value: "tv", label: "TV Shows" },
];

const reasonLabels: Record<string, string> = {
  wrong_title: "Wrong movie/show",
  wrong_episode: "Wrong episode",
  not_working: "Not working",
  poor_quality: "Poor quality",
  other: "Other issue",
};

const reasonFilterOptions = [
  { value: "all", label: "All reasons" },
  ...Object.entries(reasonLabels).map(([value, label]) => ({ value, label })),
];

function statusClass(status: string) {
  if (status === "resolved") return "border-green-500/40 bg-green-500/10 text-green-300";
  if (status === "reviewing") return "border-blue-500/40 bg-blue-500/10 text-blue-300";
  if (status === "dismissed") return "border-slate-500/40 bg-slate-500/10 text-slate-300";
  return "border-red-500/40 bg-red-500/10 text-red-300";
}

function mediaHref(report: SourceReport) {
  if (report.media_type === "movie") return `/watch-movie/${report.media_id}`;
  if (report.season_number != null && report.episode_number != null) {
    return `/watch-tv/${report.media_id}/season/${report.season_number}/episode/${report.episode_number}`;
  }
  return `/tv/${report.media_id}`;
}

function escapeCsvValue(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, rows: SourceReport[]) {
  const headers = [
    "id",
    "media_type",
    "media_id",
    "season_number",
    "episode_number",
    "title",
    "source_name",
    "source_url",
    "reason",
    "status",
    "notes",
    "created_at",
    "updated_at",
  ];
  const csv = [
    headers.join(","),
    ...rows.map((report) =>
      headers
        .map((key) => escapeCsvValue(report[key as keyof SourceReport]))
        .join(",")
    ),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function issueKey(report: SourceReport) {
  return JSON.stringify([
    report.media_type,
    report.media_id,
    report.media_type === "tv" ? report.season_number : null,
    report.media_type === "tv" ? report.episode_number : null,
    report.source_name.trim().toLowerCase(),
  ]);
}

function reportTime(date: string) {
  return Number.isFinite(Date.parse(date)) ? `${formatAdminTime(date)} (UTC+7)` : "Date unavailable";
}

export function SourceReportsTable({
  reports: initialReports,
  initialStatus,
}: {
  reports: SourceReport[];
  initialStatus?: string;
}) {
  const [reports, setReports] = useState(initialReports);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState(
    statusFilterOptions.find((option) => option.value === initialStatus)?.value ?? "all"
  );
  const [mediaFilter, setMediaFilter] = useState("all");
  const [reasonFilter, setReasonFilter] = useState("all");
  const [pageIndex, setPageIndex] = useState(0);
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    setReports(initialReports);
  }, [initialReports]);

  const filteredReports = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return reports.filter((report) => {
      const reasonLabel = reasonLabels[report.reason] || reasonLabels.other;
      const searchableText = [
        report.title,
        report.source_name,
        report.source_url,
        report.notes,
        report.moderation_escalation_note,
        report.media_id,
        reasonLabel,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !normalizedSearch || searchableText.includes(normalizedSearch);
      const matchesStatus =
        statusFilter === "all" || report.status === statusFilter ||
        (statusFilter === "active" && isActiveSourceReport(report.status)) ||
        (statusFilter === "escalated" && Boolean(report.moderation_escalated) && isActiveSourceReport(report.status));
      const matchesMedia =
        mediaFilter === "all" || report.media_type === mediaFilter;
      const matchesReason =
        reasonFilter === "all" || report.reason === reasonFilter;

      return matchesSearch && matchesStatus && matchesMedia && matchesReason;
    });
  }, [mediaFilter, reasonFilter, reports, searchTerm, statusFilter]);

  const visibleOpenCount = filteredReports.filter((report) => report.status === "open").length;
  const visibleReviewingCount = filteredReports.filter((report) => report.status === "reviewing").length;
  const groups = useMemo(() => {
    const groupedReports = new Map<string, SourceReport[]>();
    for (const report of filteredReports) {
      const key = issueKey(report);
      const group = groupedReports.get(key);
      if (group) group.push(report);
      else groupedReports.set(key, [report]);
    }
    return Array.from(groupedReports, ([key, reports]) => ({ key, reports }));
  }, [filteredReports]);

  const totalPages = Math.max(1, Math.ceil(groups.length / PAGE_SIZE));
  const visiblePageIndex = Math.min(pageIndex, totalPages - 1);
  // BoardUI Data Table row models with CineHub's grouped report cards.
  const table = useReactTable({
    data: groups,
    columns: [],
    getRowId: (group) => group.key,
    state: { pagination: { pageIndex: visiblePageIndex, pageSize: PAGE_SIZE } },
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    autoResetPageIndex: false,
  });
  const pageStart = visiblePageIndex * PAGE_SIZE;
  const hasActiveFilters =
    searchTerm || statusFilter !== "all" || mediaFilter !== "all" || reasonFilter !== "all";

  useEffect(() => {
    if (pageIndex !== visiblePageIndex) {
      setPageIndex(visiblePageIndex);
    }
  }, [pageIndex, visiblePageIndex]);

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setMediaFilter("all");
    setReasonFilter("all");
    setPageIndex(0);
  };

  const setFilterPage = <T,>(setter: (value: T) => void, value: T) => {
    setter(value);
    setPageIndex(0);
  };

  const updateStatus = async (reportId: string, status: string) => {
    const previousReport = reports.find((report) => report.id === reportId);
    if (!previousReport || previousReport.status === status || pendingId) return;

    setPendingId(reportId);
    setReports((current) =>
      current.map((report) =>
        report.id === reportId
          ? { ...report, status, updated_at: new Date().toISOString(), moderation_escalated: isActiveSourceReport(status) && report.moderation_escalated }
          : report
      )
    );

    try {
      const response = await authenticatedFetch("/api/source-reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: reportId, status }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "Failed to update report");
      }

      toast({
        title: "Report updated",
        description: "Source report status has been saved.",
      });
      router.refresh();
    } catch (error) {
      setReports((current) =>
        current.map((report) => report.id === reportId ? previousReport : report)
      );
      toast({
        title: "Update failed",
        description:
          error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      });
    } finally {
      setPendingId(null);
    }
  };

  if (!reports.length) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
        <div className="rounded-full bg-slate-800 p-4">
          <Flag className="h-8 w-8 text-slate-400" />
        </div>
        <div>
          <p className="text-lg font-medium text-white">No source reports yet</p>
          <p className="text-sm text-slate-400">
            Reports from movie and TV players will appear here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4 border-b border-slate-800 p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
            <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary">
              {filteredReports.length} matching reports
            </Badge>
            <Badge variant="outline" className="border-red-500/40 bg-red-500/10 text-red-300">
              {visibleOpenCount} open
            </Badge>
            <Badge variant="outline" className="border-blue-500/40 bg-blue-500/10 text-blue-300">
              {visibleReviewingCount} reviewing
            </Badge>
            <span className="text-xs text-slate-500">
              {groups.length} playback issues
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className="min-h-10 w-full border-slate-700 text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Reset filters
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => downloadCsv("cinehub-source-reports.csv", filteredReports)}
              className="min-h-10 w-full border-slate-700 text-slate-200 hover:bg-slate-800 sm:w-auto"
            >
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 2xl:grid-cols-[minmax(0,1fr)_repeat(3,minmax(0,10rem))]">
          <div className="relative sm:col-span-3 2xl:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setPageIndex(0);
              }}
              aria-label="Search reports"
              placeholder="Search title, source, URL, note..."
              className="min-h-11 border-slate-700 bg-slate-950/70 pl-10 text-slate-100 placeholder:text-slate-500 focus-visible:ring-primary/40"
            />
          </div>

          <Select value={statusFilter} onValueChange={(value) => setFilterPage(setStatusFilter, value)}>
            <SelectTrigger aria-label="Report status" className="min-h-11 w-full border-slate-700 bg-slate-950/70 text-slate-200">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statusFilterOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={mediaFilter} onValueChange={(value) => setFilterPage(setMediaFilter, value)}>
            <SelectTrigger aria-label="Media type" className="min-h-11 w-full border-slate-700 bg-slate-950/70 text-slate-200">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {mediaFilterOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={reasonFilter} onValueChange={(value) => setFilterPage(setReasonFilter, value)}>
            <SelectTrigger aria-label="Report reason" className="min-h-11 w-full border-slate-700 bg-slate-950/70 text-slate-200">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {reasonFilterOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {filteredReports.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="rounded-full bg-slate-800 p-4">
            <SlidersHorizontal className="h-8 w-8 text-slate-400" />
          </div>
          <div>
            <p className="text-lg font-medium text-white">No reports match these filters</p>
            <p className="text-sm text-slate-400">
              Try clearing search, status, media, or reason filters.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 p-4">
          {table.getRowModel().rows.map(({ id, original: { reports: group } }) => {
            const [latest] = group;
            const activeCount = group.filter((report) => isActiveSourceReport(report.status)).length;

            return (
              <details key={id} className="group rounded-xl border border-slate-800 bg-slate-950/70">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-xl p-4 hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                  <div className="min-w-0 space-y-1">
                    <h3 className="break-words font-semibold text-white">{latest.title}</h3>
                    <p className="break-words text-sm text-slate-400">
                      {latest.media_type === "movie" ? "Movie" : "TV"}
                      {latest.media_type === "tv" && latest.season_number != null && latest.episode_number != null
                        ? " · S" + latest.season_number + "E" + latest.episode_number
                        : ""}
                      {" · "}{latest.source_name}
                    </p>
                    <p className="text-xs text-slate-400">Latest report · {reportTime(latest.created_at)}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Badge variant="outline" className="border-slate-700 text-slate-200">
                        {group.length} {group.length === 1 ? "report" : "reports"}
                      </Badge>
                      {activeCount > 0 && (
                        <Badge variant="outline" className="border-amber-500/40 text-amber-200">
                          {activeCount} active
                        </Badge>
                      )}
                      {group.some((report) => report.moderation_escalated) && <Badge variant="outline" className="border-violet-400/35 bg-violet-400/10 text-violet-200">Escalated</Badge>}
                    </div>
                  </div>
                  <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-slate-400 motion-safe:transition-transform group-open:rotate-180" />
                </summary>

                <div className="space-y-3 border-t border-slate-800 p-4">
                  <Button asChild variant="outline" size="sm" className="border-slate-700 text-slate-200">
                    <Link href={mediaHref(latest)}>
                      <ExternalLink aria-hidden="true" className="h-4 w-4" /> Open watch page
                    </Link>
                  </Button>
                  <ul className="space-y-2">
                    {group.map((report) => (
                      <li key={report.id} className="grid min-w-0 gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3 sm:grid-cols-[minmax(0,1fr)_9rem] sm:items-start">
                        <div className="min-w-0 space-y-1">
                          <p className="text-sm font-medium text-slate-200">
                            {reasonLabels[report.reason] || reasonLabels.other}
                          </p>
                          <p className="text-xs text-slate-400">{reportTime(report.created_at)}</p>
                          {report.notes && <p className="break-words text-sm text-slate-300">{report.notes}</p>}
                          {report.moderation_escalation_note && <p className="rounded-md bg-violet-400/10 p-2 text-sm text-violet-100 [overflow-wrap:anywhere]">{report.moderation_escalated ? "Moderator handoff" : "Previous handoff"} · {report.moderation_escalation_note}</p>}
                          {/^https?:[/][/]/i.test(report.source_url) && (
                            <a href={report.source_url} target="_blank" rel="noreferrer" className="block truncate text-xs text-primary hover:underline" title={report.source_url}>
                              {report.source_url}
                            </a>
                          )}
                        </div>
                        <Select
                          value={report.status}
                          disabled={pendingId !== null}
                          onValueChange={(status) => void updateStatus(report.id, status)}
                        >
                          <SelectTrigger aria-label={"Status for " + latest.title + " report " + report.id} className={"w-full " + statusClass(report.status)}>
                            {pendingId === report.id ? "Saving…" : <SelectValue />}
                          </SelectTrigger>
                          <SelectContent>
                            {statusOptions.map((option) => (
                              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            );
          })}
        </div>
      )}
      {groups.length > PAGE_SIZE && (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-800 p-4 sm:flex-row">
          <p className="text-sm text-slate-400">
            Showing {pageStart + 1}-{Math.min(pageStart + PAGE_SIZE, groups.length)} of {groups.length} issues
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPageIndex(visiblePageIndex - 1)}
              disabled={!table.getCanPreviousPage()}
              className="border-slate-700 text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </Button>
            <Badge variant="outline" className="border-slate-700 text-slate-300">
              {visiblePageIndex + 1}/{totalPages}
            </Badge>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPageIndex(visiblePageIndex + 1)}
              disabled={!table.getCanNextPage()}
              className="border-slate-700 text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
