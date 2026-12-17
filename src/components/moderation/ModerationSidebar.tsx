"use client";

import { useState } from "react";
import Link, { useMobileLayout } from "@/components/mobile/MobileNavigation";
import { Activity, ArrowLeft, Flag, LayoutDashboard, ListTodo, ListVideo, Menu, Newspaper, ShieldCheck, Siren, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { moderationNewsPath } from "@/lib/news";

const moderationLinks: Partial<Record<string, string>> = { overview: "/moderation", news: moderationNewsPath };

const groups = [
  { label: "Workspace", items: [
    { view: "overview", title: "Overview", Icon: LayoutDashboard },
    { view: "mine", title: "My Work", Icon: ListTodo },
    { view: "activity", title: "My Activity", Icon: Activity },
  ] },
  { label: "Queues", items: [
    { view: "reviews", title: "Review Reports", Icon: Flag },
    { view: "sources", title: "Source Reports", Icon: ListVideo },
    { view: "priority", title: "Priority", Icon: Siren },
    { view: "escalated", title: "Admin Handoffs", Icon: TriangleAlert },
  ] },
  { label: "Content", items: [{ view: "news", title: "News Studio", Icon: Newspaper }] },
] as const;

export default function ModerationSidebar({ view, name, admin }: { view: string; name: string; admin: boolean }) {
  const mobile = useMobileLayout();
  const [open, setOpen] = useState(false);
  const links = (
    <nav aria-label="Moderation navigation" className="space-y-5">
      {groups.map((group) => <div key={group.label} className="space-y-1.5">
        <p className="px-3 text-xs font-semibold tracking-wide text-slate-400">{group.label}</p>
        {group.items.map(({ view: item, title, Icon }) => <Link key={item} href={moderationLinks[item] ?? `/moderation?queue=${item}`} onClick={() => setOpen(false)}
          aria-current={view === item ? "page" : undefined}
          className={cn("flex min-h-11 items-center gap-3 rounded-xl border border-transparent px-3 text-sm font-medium text-slate-300 hover:bg-slate-800/85 hover:text-white", item === view && "border-teal-300/25 bg-teal-300/10 text-teal-100")}>
          <Icon aria-hidden="true" className={cn("size-[18px] shrink-0 text-slate-400", item === view && "text-teal-300")} />{title}
        </Link>)}
      </div>)}
    </nav>
  );
  const account = (
    <div className="space-y-3 border-t border-slate-800 pt-4">
      <div className="flex min-w-0 items-center gap-3 rounded-xl bg-slate-900 p-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-teal-300/10 text-sm font-bold text-teal-100">{name.trim().slice(0, 1).toUpperCase() || "M"}</span>
        <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{name || "CineHub staff"}</p><p className="text-xs text-slate-400">{admin ? "Administrator" : "Moderator"}</p></div>
      </div>
      <div className="space-y-1">
        {admin && (
          <Link href={view === "sources" ? "/admin/source-reports?status=escalated" : "/admin/community-reviews"} onClick={() => setOpen(false)}
            className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm text-slate-300 hover:bg-slate-800 hover:text-white">
            {view === "sources" ? <ListVideo aria-hidden="true" className="size-4" /> : <Flag aria-hidden="true" className="size-4" />}
            {view === "sources" ? "Admin Source Reports" : "Community Reviews"}
          </Link>
        )}
        <Link href={admin ? "/admin/dashboard" : "/home"} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-slate-300 hover:bg-slate-800 hover:text-white">
          <ArrowLeft aria-hidden="true" className="size-4" />{admin ? "Admin Dashboard" : "Back to CineHub"}
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {!mobile && <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 self-start flex-col overflow-y-auto border-r border-slate-800 bg-[#0a111e] p-4 md:flex xl:w-64">
        <Link href="/moderation" className="mb-7 flex items-center gap-3 rounded-xl p-2 text-white hover:bg-slate-900">
          <span className="grid size-10 place-items-center rounded-xl border border-teal-300/25 bg-teal-300/10 text-teal-200"><ShieldCheck aria-hidden="true" className="size-5" /></span>
          <div><p className="text-base font-semibold">CineHub</p><p className="text-xs text-slate-400">Moderation workspace</p></div>
        </Link>
        {links}
        <div className="mt-auto pt-6">{account}</div>
      </aside>}
      <div className={mobile ? "cine-mobile-top cine-mobile-staff-top" : "sticky top-0 z-30 flex items-center gap-3 border-b border-slate-800 bg-[#0a111e]/95 px-3 py-2 backdrop-blur md:hidden"}>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild><Button type="button" variant="outline" size="icon" className={mobile ? "size-11" : "size-10"} aria-label="Open moderation navigation"><Menu aria-hidden="true" /></Button></SheetTrigger>
          <SheetContent side="left" className="w-[min(18rem,85vw)] overflow-y-auto border-slate-800 bg-[#0a111e] p-4">
            <div className="flex items-center gap-2"><ShieldCheck aria-hidden="true" className="size-5 text-teal-300" /><SheetTitle className="text-white">CineHub Moderation</SheetTitle></div>
            <SheetDescription className="sr-only">Choose a moderation queue or workspace view.</SheetDescription>
            {links}
            <div className="mt-auto">{account}</div>
          </SheetContent>
        </Sheet>
        {mobile ? <Link href="/moderation" className="cine-mobile-brand">Moderation</Link> : <p className="text-sm font-semibold text-white">CineHub Moderation</p>}
        {mobile && <Link href="/mobile/account" className="cine-mobile-icon ml-auto" aria-label="Back to account"><ArrowLeft size={21} aria-hidden="true" /></Link>}
      </div>
    </>
  );
}
