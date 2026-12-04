"use client";

import { useRef, useState } from "react";
import { Bell, ChevronDown, ChevronRight, Megaphone } from "lucide-react";
import type { Announcement, AnnouncementContent } from "@/lib/admin-announcements";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const empty = { title: "", message: "", href: "" };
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

export default function AnnouncementsPanel({ initialItems }: { initialItems: Announcement[] }) {
  const [items, setItems] = useState(initialItems);
  const [content, setContent] = useState<AnnouncementContent>(empty);
  const [id, setId] = useState<string | null>(null);
  const [pending, setPending] = useState<"save" | "test" | "publish" | null>(null);
  const [result, setResult] = useState({ message: "", error: false });
  const [preview, setPreview] = useState<"desktop" | "mobile">("desktop");
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const current = items.find((item) => item.id === id);
  const valid = Boolean(content.title.trim() && content.message.trim());
  const dirty = !current || current.title !== content.title.trim() || current.message !== content.message.trim() || current.href !== content.href.trim();
  const readOnly = Boolean(current && current.status !== "draft");

  function openDraft(draft?: Announcement) {
    setId(draft?.id ?? null);
    setContent(draft ? { title: draft.title, message: draft.message, href: draft.href } : empty);
    setResult({ message: "", error: false });
    heading.current?.focus();
  }

  function keep(announcement: Announcement) {
    setItems((state) => [announcement, ...state.filter((item) => item.id !== announcement.id)]);
  }

  async function perform(action: "save" | "test" | "publish") {
    if (submitting.current) return;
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
      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]" aria-label="Announcement editor">
        <form onSubmit={(event) => { event.preventDefault(); if (valid && !readOnly) void perform("save"); }}
          className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 ref={heading} tabIndex={-1} className="flex items-center gap-2 text-lg font-semibold outline-none">
              <Megaphone size={18} aria-hidden="true" className="text-primary" />
              {readOnly ? "Announcement" : current ? "Edit draft" : "New announcement"}
            </h2>
            {current && <Button type="button" variant="ghost" size="sm" disabled={Boolean(pending)} onClick={() => openDraft()}>New draft</Button>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="announcement-title">Title</Label>
            <Input id="announcement-title" required maxLength={100} value={content.title} readOnly={readOnly || Boolean(pending)}
              onChange={(event) => setContent({ ...content, title: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="announcement-message">Message</Label>
            <textarea id="announcement-message" rows={4} required maxLength={500} value={content.message} readOnly={readOnly || Boolean(pending)}
              onChange={(event) => setContent({ ...content, message: event.target.value })}
              className="w-full rounded-md border border-input bg-background/40 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="announcement-link">CineHub link (optional)</Label>
            <Input id="announcement-link" placeholder="/home" maxLength={200} value={content.href} readOnly={readOnly || Boolean(pending)}
              onChange={(event) => setContent({ ...content, href: event.target.value })} />
          </div>
          <div className="flex flex-wrap gap-2">
            {!readOnly && (
              <>
                <Button type="submit" variant="outline" disabled={Boolean(pending) || !valid || !dirty}>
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
                  <Button type="button" disabled={Boolean(pending) || dirty}>Publish announcement</Button>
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

        <section aria-labelledby="announcement-preview-title" className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="announcement-preview-title" className="text-lg font-semibold">Bell preview</h2>
            <div aria-label="Preview size" className="flex items-center gap-1 rounded-lg bg-muted/60 p-1">
              {(["desktop", "mobile"] as const).map((device) => (
                <Button key={device} type="button" variant={preview === device ? "secondary" : "ghost"} size="sm"
                  aria-pressed={preview === device} className="capitalize" onClick={() => setPreview(device)}>{device}</Button>
              ))}
            </div>
          </div>
          <div className={`mx-auto flex w-full items-start gap-3 rounded-xl border border-border bg-background px-3 py-3 ${preview === "mobile" ? "max-w-[17rem]" : "max-w-sm"}`}>
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-primary"><Bell size={17} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1 break-words">
              <p className="text-sm font-semibold">{content.title || "Announcement title"}</p>
              <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{content.message || "Your message appears here."}</p>
              <p className="mt-2 text-xs text-muted-foreground">Admin</p>
            </div>
            {content.href && <ChevronRight aria-hidden="true" size={16} className="shrink-0 text-muted-foreground" />}
          </div>
        </section>
      </section>

      <section aria-labelledby="announcement-history-title" className="overflow-hidden rounded-2xl border border-border bg-card">
        <h2 id="announcement-history-title" className="border-b border-border px-4 py-4 text-lg font-semibold sm:px-6">Announcement history</h2>
        {items.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted-foreground sm:px-6">No announcements yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => (
              <li key={item.id}>
                <details className="group">
                  <summary className="flex list-none items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50 sm:px-6 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 break-words text-sm font-medium">{item.title}</span>
                    <span className="flex shrink-0 items-center gap-2 text-xs capitalize text-muted-foreground">
                      {item.status}<ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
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
      </section>
    </div>
  );
}
