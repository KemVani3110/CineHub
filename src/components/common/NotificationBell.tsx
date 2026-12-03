"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Bookmark, CalendarDays, CheckCheck, ChevronRight, Flag, Inbox, Info, Loader2, MessageSquare, Play, RefreshCw, Trash2, Tv, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSeriesFollows } from "@/hooks/useSeriesFollows";
import { type Notification, useNotificationStore } from "@/store/notificationStore";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { toast } from "@/components/ui/use-toast";
import { useExploreStore } from "@/store/exploreStore";

const sourceLabels = {
  series_release: { label: "Episode released", icon: CalendarDays },
  series_source: { label: "Source available", icon: Play },
  watchlist: { label: "Watchlist", icon: Bookmark },
  source_report: { label: "Source report", icon: Flag },
  contact: { label: "Contact", icon: MessageSquare },
  admin: { label: "Admin", icon: Info },
};

function formatTime(date: Date, timeZone?: string) {
  const options = { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" } as const;
  try {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", options).format(date);
  }
}

export default function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("inbox");
  const { data: followed = [], isLoading: followsLoading, isError: followsError, refetch: reloadFollows, save, owner } = useSeriesFollows(open && tab === "following");
  const { notifications, unreadCount, isLoading, error, timeZone, fetchNotifications, markAsRead, markAllAsRead, removeNotification, clearRead } = useNotificationStore();
  const checking = useRef(false);
  const checkSeries = useCallback(async () => {
    if (!owner || checking.current || document.visibilityState === "hidden") return;
    checking.current = true;
    try {
      const response = await authenticatedFetch("/api/series-follows", { method: "POST" }, owner);
      if (response.ok && (await response.json()).updated) await fetchNotifications();
    } catch {
      // The next check can recover independently of the notification inbox.
    } finally {
      checking.current = false;
    }
  }, [owner, fetchNotifications]);

  useEffect(() => {
    if (!owner) return;
    void fetchNotifications();
    const firstCheck = window.setTimeout(() => void checkSeries(), 1_000);
    const polling = window.setInterval(() => void checkSeries(), 5 * 60_000);
    const inbox = window.setInterval(() => {
      if (document.visibilityState === "visible") void fetchNotifications();
    }, 60_000);
    return () => {
      window.clearTimeout(firstCheck);
      window.clearInterval(polling);
      window.clearInterval(inbox);
    };
  }, [owner, fetchNotifications, checkSeries]);

  async function openItem(item: Notification) {
    if (!item.read) await markAsRead(item.id);
    if (!item.href?.startsWith("/") || item.href.startsWith("//")) return;
    setOpen(false);
    if (item.href.includes("#episode-") && item.href.split("#")[0] === window.location.pathname) {
      window.location.hash = item.href.split("#")[1];
    } else {
      router.push(item.href);
    }
  }

  return (
    <Popover open={open} onOpenChange={(value) => {
      setOpen(value);
      if (value) { void fetchNotifications(); void checkSeries(); }
    }}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative size-11 shrink-0 rounded-full hover:bg-teal-300/10" aria-label="Open notifications">
          <Bell size={21} className={unreadCount ? "text-teal-300" : undefined} />
          {unreadCount > 0 && <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-teal-300 px-1 text-[11px] font-bold text-slate-950">{unreadCount > 99 ? "99+" : unreadCount}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={10} collisionPadding={12} aria-label="Notifications"
        className="w-[min(420px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border-slate-700 bg-slate-950 p-0 text-white shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-3">
          <div><h2 className="font-semibold">Notifications</h2><p className="text-xs text-slate-400">{unreadCount ? `${unreadCount} unread` : "All caught up"}</p></div>
          <div className="flex items-center">
            <Button variant="ghost" size="icon" className="max-sm:size-11" aria-label="Refresh notifications" onClick={() => { void fetchNotifications(); void checkSeries(); }}><RefreshCw size={16} /></Button>
            <Button variant="ghost" size="icon" className="max-sm:size-11" aria-label="Close notifications" onClick={() => setOpen(false)}><X size={17} /></Button>
          </div>
        </div>
        <Tabs value={tab} onValueChange={setTab} className="gap-0">
          <TabsList className="mx-3 my-2 grid w-auto grid-cols-2 bg-slate-900 max-sm:h-auto">
            <TabsTrigger value="inbox" className="max-sm:min-h-11">Inbox</TabsTrigger>
            <TabsTrigger value="following" className="max-sm:min-h-11">Following</TabsTrigger>
          </TabsList>
          <TabsContent value="inbox" className="min-h-0">
            {(unreadCount > 0 || notifications.some((item) => item.read)) && <div className="flex flex-wrap justify-end border-b border-slate-800 px-3">
              {unreadCount > 0 && <Button variant="ghost" size="sm" className="text-teal-200" onClick={() => void markAllAsRead()}><CheckCheck size={15} /> Mark all read</Button>}
              {notifications.some((item) => item.read) && <Button variant="ghost" size="sm" onClick={() => void clearRead()}>Clear read</Button>}
            </div>}
            <div className="max-h-[min(53vh,440px)] overflow-y-auto overscroll-contain px-2 pb-2">
              {error && <div className="px-4 py-5 text-sm"><p>Could not load notifications.</p><Button variant="outline" size="sm" className="mt-2" onClick={() => void fetchNotifications()}>Try again</Button></div>}
              {isLoading && !notifications.length && <div className="flex items-center gap-2 p-5 text-sm text-slate-400" role="status"><Loader2 size={16} className="animate-spin" /> Loading notifications</div>}
              {!error && !isLoading && !notifications.length && <div className="grid place-items-center gap-2 p-7 text-center"><Inbox size={24} className="text-teal-300" /><p className="font-medium">No notifications yet</p><p className="text-sm text-slate-400">Follow a TV show to get episode updates here.</p></div>}
              {notifications.map((item) => {
                const { icon: Icon, label } = sourceLabels[item.source as keyof typeof sourceLabels] || { icon: Info, label: "System" };
                return <div key={item.id} className={`group flex items-center rounded-xl border-b border-slate-800/80 ${item.read ? "" : "bg-teal-300/5"}`}>
                  <button type="button" onClick={() => void openItem(item)} className="flex min-w-0 flex-1 items-start gap-3 rounded-xl px-3 py-3 text-left hover:bg-slate-800/70">
                    <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-slate-800 text-teal-200"><Icon size={17} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2"><span className="font-semibold leading-snug">{item.title}</span>{!item.read && <span className="size-2 shrink-0 rounded-full bg-teal-300" aria-label="Unread" />}</span>
                      <span className="mt-1 block break-words text-sm text-slate-300">{item.message}</span>
                      <span className="mt-1.5 flex flex-wrap gap-x-2 text-xs text-slate-400"><span>{label}</span><time dateTime={item.createdAt.toISOString()}>{formatTime(item.createdAt, timeZone)}</time></span>
                    </span>
                    {item.href && <ChevronRight size={16} className="mt-1 shrink-0 text-slate-400" />}
                  </button>
                  {item.read && <Button variant="ghost" size="icon" className="mr-1 shrink-0 text-slate-400" aria-label={`Remove notification for ${item.title}`} onClick={() => void removeNotification(item.id)}><Trash2 size={15} /></Button>}
                </div>;
              })}
            </div>
          </TabsContent>
          <TabsContent value="following" className="max-h-[min(53vh,440px)] overflow-y-auto overscroll-contain px-3 pb-3">
            {followsLoading && <p className="p-4 text-sm text-slate-400" role="status">Loading followed shows…</p>}
            {followsError && <div className="p-4 text-sm"><p>Could not load followed shows.</p><Button variant="outline" size="sm" className="mt-2" onClick={() => void reloadFollows()}>Try again</Button></div>}
            {!followsLoading && !followsError && !followed.length && <div className="grid place-items-center gap-2 p-5 text-center"><Tv size={24} className="text-teal-300" /><p className="font-semibold">No followed shows</p><Button variant="outline" onClick={() => { useExploreStore.getState().setActiveTab("tv"); setOpen(false); router.push("/explore"); }}>Explore TV shows</Button></div>}
            {[...followed].sort((a, b) => a.title.localeCompare(b.title)).map((show) => (
              <div key={show.id} className="border-b border-slate-800 px-2 py-3 last:border-b-0">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <button className="text-left font-semibold hover:text-teal-300" onClick={() => { setOpen(false); router.push(`/tv/${show.id}`); }}>{show.title}</button>
                  <Button variant="ghost" size="sm" disabled={save.isPending} onClick={() => save.mutate({ ...show, followed: false }, { onError: (failure) => toast({ title: failure.message, variant: "destructive" }) })}>Unfollow</Button>
                </div>
                {(["release", "sources"] as const).map((field) => (
                  <label key={field} className="flex min-h-11 items-center justify-between gap-3 text-sm text-slate-300">
                    {field === "release" ? "Episode released" : "Source available"}
                    <input type="checkbox" checked={show[field]} disabled={save.isPending} className="size-5 accent-teal-400"
                      onChange={(event) => save.mutate({ ...show, followed: true, [field]: event.target.checked }, { onError: (failure) => toast({ title: failure.message, variant: "destructive" }) })} />
                  </label>
                ))}
              </div>
            ))}
          </TabsContent>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}
