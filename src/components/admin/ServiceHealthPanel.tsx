"use client";

import { useActionState, useState } from "react";
import Link from "@/components/mobile/MobileNavigation";
import { ArrowUpRight, CircleAlert, CircleCheck, ClipboardCopy, Download, MinusCircle, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { checkIds, checkNextStep, makeHealthReport, serviceChecks, type CheckStatus, type ServiceHealthResult } from "@/lib/admin-service-health";
import { formatAdminTime } from "@/lib/admin-time";
import { cn } from "@/lib/utils";

const groups = [...new Set(checkIds.map((id) => serviceChecks[id].group))];
const statusStyles: Record<CheckStatus, string> = {
  passed: "border-teal-400/30 bg-teal-400/10 text-teal-100",
  failed: "border-rose-400/30 bg-rose-400/10 text-rose-200",
  "timed out": "border-amber-400/30 bg-amber-400/10 text-amber-200",
  "not configured": "border-amber-400/30 bg-amber-400/10 text-amber-200",
  skipped: "border-slate-700 text-slate-300",
};

function csvField(value: string | number | null) {
  if (typeof value !== "string") return String(value ?? "");
  const safe = /^[\s]*[=+\-@\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

function downloadReport(result: ServiceHealthResult, format: "csv" | "json") {
  const report = makeHealthReport(result);
  const text = format === "json" ? JSON.stringify(report, null, 2) : "\uFEFF" + [
    ["Checked at (UTC)", "Environment", "Group", "Check", "Kind", "Status", "Duration (ms)", "What was checked", "Next step"],
    ...report.checks.map((check) => [report.checkedAt, report.environment, check.group, check.name, check.kind, check.status, check.durationMs, check.detail, check.nextStep]),
  ].map((row) => row.map(csvField).join(",")).join("\r\n");

  const href = URL.createObjectURL(new Blob([text], { type: format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = href;
  link.download = `cinehub-service-health-${report.checkedAt.replace(/[:.]/g, "-")}.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1_000);
}

export default function ServiceHealthPanel({ runChecks }: { runChecks: () => Promise<ServiceHealthResult> }) {
  const [result, run, pending] = useActionState<ServiceHealthResult | null, FormData>(runChecks, null);
  const [issuesOnly, setIssuesOnly] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const checks = new Map(result?.checks.map((check) => [check.id, check]));
  const passed = result?.checks.filter(({ status }) => status === "passed").length ?? 0;
  const skipped = result?.checks.filter(({ status }) => status === "skipped").length ?? 0;
  const issues = (result?.checks.length ?? 0) - passed - skipped;

  async function copySummary() {
    if (!result) return;
    const report = makeHealthReport(result);
    const lines = [
      `CineHub Service Health · ${report.environment} · ${report.checkedAt}`,
      `${passed} passed, ${issues} need attention, ${skipped} skipped`,
      ...report.checks.filter(({ status }) => status !== "passed").map(({ name, status, nextStep }) => `${name} (${status}): ${nextStep}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopyMessage("Summary copied.");
    } catch {
      setCopyMessage("Could not copy automatically. Use an export instead.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950/75 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <form action={run} onSubmit={() => { setCopyMessage(""); setIssuesOnly(false); }} className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={pending}><Play aria-hidden="true" />{pending ? "Running checks…" : "Run checks"}</Button>
            <p role="status" className="text-sm text-slate-400">{pending ? "Checking services…" : result ? `${formatAdminTime(result.checkedAt)} (UTC+7) · ${result.environment}` : `${checkIds.length} checks · run on demand`}</p>
          </form>
          {result && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => downloadReport(result, "csv")}><Download aria-hidden="true" /> Export CSV</Button>
              <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => downloadReport(result, "json")}><Download aria-hidden="true" /> Export JSON</Button>
              <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => void copySummary()}><ClipboardCopy aria-hidden="true" /> Copy summary</Button>
            </div>
          )}
        </div>
        {copyMessage && <p role="status" className="text-sm text-slate-300">{copyMessage}</p>}
        {result && !pending && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium">
              <span className="flex items-center gap-1.5 text-teal-100"><CircleCheck aria-hidden="true" className="size-4" /> {passed} passed</span>
              <span className="flex items-center gap-1.5 text-amber-200"><CircleAlert aria-hidden="true" className="size-4" /> {issues} need attention</span>
              <span className="flex items-center gap-1.5 text-slate-300"><MinusCircle aria-hidden="true" className="size-4" /> {skipped} skipped</span>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-200">
              <input type="checkbox" checked={issuesOnly} onChange={(event) => setIssuesOnly(event.target.checked)} className="size-4 accent-primary" />
              Show only checks that need attention
            </label>
          </div>
        )}
      </div>
      {issuesOnly && issues === 0 && <p role="status" className="rounded-xl border border-slate-800 p-4 text-sm text-slate-300">No checks need attention.</p>}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        {groups.map((group) => {
          const ids = checkIds.filter((id) => serviceChecks[id].group === group && (!issuesOnly || (checks.has(id) && checks.get(id)?.status !== "passed" && checks.get(id)?.status !== "skipped")));
          if (ids.length === 0) return null;
          return (
            <section key={group} aria-label={group} className="min-w-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/75">
              <h2 className="border-b border-slate-800 bg-slate-900/60 px-4 py-3 text-base font-semibold text-slate-100 sm:px-5">{group}</h2>
              <ul className="divide-y divide-slate-800">
                {ids.map((id) => {
                  const { name, kind, detail, href } = serviceChecks[id];
                  const check = pending ? undefined : checks.get(id);
                  const label = check?.status === "passed" && kind === "configuration" ? "Configured" : check?.status;
                  return (
                    <li key={id} className="px-4 py-3.5 sm:px-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-100">{name}</h3>
                          <p className="mt-0.5 text-xs text-slate-400">{kind === "live" ? "Live check" : "Configuration"}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {typeof check?.durationMs === "number" && <span className="text-xs tabular-nums text-slate-300">{check.durationMs.toLocaleString("en-US")} ms</span>}
                          <Badge variant="outline" className={cn("border-slate-700 text-slate-300 capitalize", check && statusStyles[check.status])}>{label ?? (pending ? "Checking…" : "Not checked")}</Badge>
                        </div>
                      </div>
                      <p className="mt-2 text-sm text-slate-400">{detail}</p>
                      {check && check.status !== "passed" && (
                        <Link href={href} className="mt-2 inline-flex items-start gap-1 rounded text-sm text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">
                          {checkNextStep(id, check.status)}<ArrowUpRight aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
