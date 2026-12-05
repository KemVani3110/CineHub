"use client";

import { useRef, useState } from "react";
import { Bell, ChevronDown, ClipboardList, Link2, Megaphone, Save, Search, Send } from "lucide-react";
import { PreviewSizeControl, type PreviewSize } from "@/components/admin/PreviewSizeControl";
import { NotificationItemContent } from "@/components/common/NotificationItemContent";
import type { Announcement, AnnouncementContent, AnnouncementPage } from "@/lib/admin-announcements";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const empty = { title: "", message: "", href: "" };
const statusStyle = {
  draft: "border-slate-600 bg-slate-800 text-slate-200",
  publishing: "border-amber-400/30 bg-amber-400/10 text-amber-200",
  published: "border-teal-300/30 bg-teal-300/10 text-teal-200",
};
const dateTime = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh", hourCycle: "h23",
});

async function request(input: Record<string, string>) {
  const response = await fetch("/api/admin/announcements", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.message || "Could not complete the request. Please try again.");
  return data as { announcement?: Announcement; message?: string };
}

export default function AnnouncementsPanel({ initialPage }: { initialPage: AnnouncementPage }) {
  const [items, setItems] = useState(initialPage.items);
  const [nextCursor, setNextCursor] = useState(initialPage.nextCursor);
  const [filters, setFilters] = useState({ search: "", status: "" });
  const [historyPending, setHistoryPending] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [content, setContent] = useState<AnnouncementContent>(empty);
  const [id, setId] = useState<string | null>(null);
  const [current, setCurrent] = useState<Announcement | undefined>();
  const [pending, setPending] = useState<"save" | "test" | "publish" | null>(null);
  const [result, setResult] = useState({ message: "", error: false });
  const [preview, setPreview] = useState<PreviewSize>("desktop");
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const valid = Boolean(content.title.trim() && content.message.trim());
  const dirty = !current || current.title !== content.title.trim() || current.message !== content.message.trim() || current.href !== content.href.trim();
  const readOnly = Boolean(current && current.status !== "draft");

  function openDraft(draft?: Announcement) {
    setId(draft?.id ?? null);
    setCurrent(draft);
    setContent(draft ? { title: draft.title, message: draft.message, href: draft.href } : empty);
    setResult({ message: "", error: false });
    heading.current?.focus();
  }

  function keep(announcement: Announcement) {
    setCurrent(announcement);
    const matches = (!filters.status || filters.status === announcement.status) &&
      announcement.title.toLowerCase().includes(filters.search.toLowerCase());
    setItems((state) => {
      const others = state.filter((item) => item.id !== announcement.id);
      return matches ? [announcement, ...others] : others;
    });
  }

  async function loadHistory(nextFilters: typeof filters, cursor?: string) {
    if (historyPending || submitting.current) return;
    setHistoryPending(true);
    setHistoryError("");
    try {
      const query = new URLSearchParams({ ...nextFilters, ...(cursor ? { cursor } : {}) });
      const response = await fetch(`/api/admin/announcements?${query}`);
      if (!response.ok) throw new Error("Could not load announcement history. Please try again.");
      const page: AnnouncementPage = await response.json();
      setItems((previous) => cursor
        ? [...previous, ...page.items.filter((item) => !previous.some((existing) => existing.id === item.id))]
        : page.items);
      setNextCursor(page.nextCursor);
      setFilters(nextFilters);
    } catch {
      setHistoryError("Could not load announcement history. Please try again.");
    } finally {
      setHistoryPending(false);
    }
  }

  async function perform(action: "save" | "test" | "publish") {
    if (submitting.current || historyPending) return;
    submitting.current = true;
    setPending(action);
    setResult({ message: "", error: false });
    try {
      if (action === "publish") {
        if (!id) return;
        let announcement: Announcement | undefined;
        do {
          ({ announcement } = await request({ action, id }));
          if (!announcement) throw new Error("Could not load the announcement.");
          keep(announcement);
        } while (announcement.status === "publishing");
        setResult({ message: `Published to ${announcement.recipients} ${announcement.recipients === 1 ? "account" : "accounts"}.`, error: false });
      } else {
        const target = id ?? crypto.randomUUID();
        if (action === "save") setId(target);
        const { announcement, message } = await request({ action, id: target, ...content });
        if (announcement) {
          keep(announcement);
          setContent({ title: announcement.title, message: announcement.message, href: announcement.href });
        }
        setResult({ message: message ?? "Draft saved.", error: false });
      }
    } catch (error) {
      setResult({ message: error instanceof Error ? error.message : "Please try again.", error: true });
    } finally {
      setPending(null);
      submitting.current = false;
    }
  }

  return (
    <div className="space-y-6">
      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]" aria-label="Announcement editor">
        <form onSubmit={(event) => { event.preventDefault(); if (valid && !readOnly) void perform("save"); }}
          className="space-y-5 overflow-hidden rounded-2xl border border-slate-700/80 bg-card p-4 sm:p-6">
          <div className="-mx-4 -mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-linear-to-r from-teal-300/10 to-transparent px-4 py-4 sm:-mx-6 sm:-mt-6 sm:px-6">
            <h2 ref={heading} tabIndex={-1} className="flex items-center gap-3 text-lg font-semibold outline-none">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-teal-300/25 bg-teal-300/10 text-teal-200">
                <Megaphone size={19} aria-hidden="true" />
              </span>
              {readOnly ? "Announcement" : current ? "Edit draft" : "New announcement"}
            </h2>
            {current && (
              <span className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${statusStyle[current.status]}`}>{current.status}</span>
                <Button type="button" variant="ghost" size="sm" disabled={Boolean(pending)} onClick={() => openDraft()}>New draft</Button>
              </span>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="announcement-title">Title</Label>
              <span className="text-xs tabular-nums text-muted-foreground" aria-hidden="true">{content.title.length}/100</span>
            </div>
            <Input id="announcement-title" required maxLength={100} value={content.title} readOnly={readOnly || Boolean(pending)}
              placeholder="Enter a title" className="h-11 bg-background/55"
              onChange={(event) => setContent({ ...content, title: event.target.value })} />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="announcement-message">Message</Label>
              <span className="text-xs tabular-nums text-muted-foreground" aria-hidden="true">{content.message.length}/500</span>
            </div>
            <textarea id="announcement-message" rows={4} required maxLength={500} value={content.message} readOnly={readOnly || Boolean(pending)}
              onChange={(event) => setContent({ ...content, message: event.target.value })}
              placeholder="Write a message" className="block w-full resize-y rounded-lg border border-input bg-background/55 px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-ring md:text-sm" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="announcement-link"><Link2 aria-hidden="true" className="size-4 text-muted-foreground" /> CineHub link (optional)</Label>
            <Input id="announcement-link" placeholder="/home" className="h-11 bg-background/55" maxLength={200} value={content.href} readOnly={readOnly || Boolean(pending)}
              onChange={(event) => setContent({ ...content, href: event.target.value })} />
          </div>
          <div className="flex flex-wrap gap-2 border-t border-border pt-4 max-sm:[&_button]:min-h-11">
            {!readOnly && (
              <>
                <Button type="submit" variant="outline" disabled={Boolean(pending) || !valid || !dirty}>
                  <Save aria-hidden="true" />
                  {pending === "save" ? "Saving…" : "Save draft"}
                </Button>
                <Button type="button" variant="outline" disabled={Boolean(pending) || !valid} onClick={() => void perform("test")}>
                  {pending === "test" ? "Sending test…" : "Send test to my bell"}
                </Button>
              </>
            )}
            {current?.status === "draft" && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type="button" disabled={Boolean(pending) || dirty}><Send aria-hidden="true" /> Publish announcement</Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Publish announcement?</AlertDialogTitle>
                    <AlertDialogDescription>This sends “{current.title}” to the notification bell of all active CineHub accounts.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={() => void perform("publish")}>Publish now</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
            {current?.status === "publishing" && (
              <Button type="button" disabled={Boolean(pending)} onClick={() => void perform("publish")}>
                {pending ? "Publishing…" : "Resume publishing"}
              </Button>
            )}
          </div>
          {pending === "publish" && <p className="text-sm text-muted-foreground" role="status">Publishing… {current?.recipients ?? 0} sent</p>}
          {result.message && <p className={`text-sm ${result.error ? "text-rose-300" : "text-primary"}`} role={result.error ? "alert" : "status"}>{result.message}</p>}
        </form>

        <section aria-labelledby="announcement-preview-title" className="min-w-0 rounded-2xl border border-slate-700/80 bg-card p-4 sm:p-6 xl:sticky xl:top-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="announcement-preview-title" className="flex items-center gap-2 text-lg font-semibold">
              <Bell aria-hidden="true" size={18} className="text-primary" /> Bell preview
            </h2>
            <PreviewSizeControl value={preview} onChange={setPreview} />
          </div>
          <div className="rounded-xl border border-slate-700/80 bg-[radial-gradient(ellipse_at_top,rgba(45,212,191,0.11),transparent_70%)] p-2 sm:p-4">
            <div className={`mx-auto w-full overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 text-white shadow-xl shadow-black/25 ${preview === "mobile" ? "max-w-[17.5rem]" : "max-w-[420px]"}`}>
              <div className="border-b border-slate-800 bg-slate-900 px-4 py-3">
                <p className="font-semibold">Notifications</p>
                <p className="text-xs text-slate-400">1 unread</p>
              </div>
              <div className="p-2">
                <div className="flex min-w-0 items-start gap-3 rounded-xl border-b border-slate-800/80 bg-teal-300/5 px-3 py-3 text-left">
                  <NotificationItemContent source="admin" title={content.title.trim() || "Announcement title"}
                    message={content.message.trim() || "Your message appears here."}
                    unread hasLink={Boolean(content.href.trim())} timestamp={<span>Just now</span>} />
                </div>
              </div>
            </div>
          </div>
        </section>
      </section>

      <section aria-labelledby="announcement-history-title" className="overflow-hidden rounded-2xl border border-border bg-card">
        <h2 id="announcement-history-title" className="flex items-center gap-2 border-b border-border px-4 py-4 text-lg font-semibold sm:px-6">
          <ClipboardList aria-hidden="true" size={18} className="text-primary" /> Announcement history
        </h2>
        <form aria-label="Filter announcement history" className="flex flex-wrap items-end gap-3 border-b border-border px-4 py-3 sm:px-6"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void loadHistory({ search: String(form.get("search") ?? "").trim(), status: String(form.get("status") ?? "") });
          }}>
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="history-search">Search by title</Label>
            <Input id="history-search" name="search" maxLength={100} placeholder="Search announcements" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="history-status">Status</Label>
            <select id="history-status" name="status" className="h-9 rounded-md border border-input bg-background px-2 text-sm">
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="publishing">Publishing</option>
            </select>
          </div>
          <Button type="submit" variant="outline" disabled={historyPending || Boolean(pending)}>
            <Search aria-hidden="true" /> Search
          </Button>
        </form>
        {historyError && <p role="alert" className="px-4 py-3 text-sm text-rose-300 sm:px-6">{historyError}</p>}
        {items.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted-foreground sm:px-6">
            {filters.search || filters.status ? (nextCursor ? "No matches in this section of history." : "No matching announcements.") : "No announcements yet."}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => (
              <li key={item.id}>
                <details className="group">
                  <summary className="flex list-none items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50 sm:px-6 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 break-words text-sm font-medium">{item.title}</span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                      <span className={`rounded-full border px-2 py-1 font-medium capitalize ${statusStyle[item.status]}`}>{item.status}</span>
                      <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
                    </span>
                  </summary>
                  <div className="border-t border-border bg-muted/25 px-4 py-3 text-sm sm:px-6">
                    <p className="whitespace-pre-line break-words">{item.message}</p>
                    {item.href && <p className="mt-1 break-all text-muted-foreground">{item.href}</p>}
                    {item.publishedAt ? (
                      <p className="mt-2 text-muted-foreground">{dateTime.format(new Date(item.publishedAt))} (UTC+7) · {item.recipients} sent</p>
                    ) : (
                      <Button type="button" variant="outline" size="sm" className="mt-3" disabled={Boolean(pending)} onClick={() => openDraft(item)}>
                        {item.status === "draft" ? "Edit draft" : "View publishing progress"}
                      </Button>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
        {nextCursor && (
          <div className="border-t border-border px-4 py-3 sm:px-6">
            <Button type="button" variant="outline" disabled={historyPending || Boolean(pending)} onClick={() => void loadHistory(filters, nextCursor)}>
              {historyPending ? "Loading…" : "Load more"}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
