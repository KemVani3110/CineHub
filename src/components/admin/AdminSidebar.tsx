"use client";

import Link, { useLinkStatus } from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Activity, ArrowLeft, BarChart3, Bell, CalendarDays, CircleUser, Clapperboard, Flag, Gauge,
  LayoutDashboard, LoaderCircle, LogOut, Menu, MessageSquare, Newspaper, PanelLeftClose, PanelLeftOpen, Star,
  Settings, ShieldCheck, Stethoscope, Users, X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const dashboardHref = "/admin/dashboard";

const navigation = [
  {
    label: "Core",
    links: [
      { label: "Dashboard", href: dashboardHref, icon: LayoutDashboard },
      { label: "Operations", href: "/admin/operations", icon: Gauge },
      { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Content",
    links: [
      { label: "News Studio", href: "/admin/news", icon: Newspaper },
      { label: "Release Calendar", href: "/admin/releases", icon: CalendarDays },
      { label: "Vietnamese Films", href: "/admin/vietnamese-films", icon: Clapperboard },
    ],
  },
  {
    label: "Management",
    links: [
      { label: "User Management", href: "/admin/users", icon: Users },
      { label: "Community Reviews", href: "/admin/community-reviews", icon: Star },
      { label: "Moderation Workspace", href: "/moderation", icon: ShieldCheck },
      { label: "Source Reports", href: "/admin/source-reports", icon: Flag },
      { label: "Contact Messages", href: "/admin/contact-messages", icon: MessageSquare },
    ],
  },
  {
    label: "System",
    links: [
      { label: "User Avatar", href: "/admin/avatar", icon: CircleUser },
      { label: "Notifications", href: "/admin/notifications", icon: Bell },
      { label: "Activity Logs", href: "/admin/activity-logs", icon: Activity },
      { label: "Service Health", href: "/admin/service-health", icon: Stethoscope },
      { label: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
] as const;

const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const controlStyle = "size-9 shrink-0 rounded-lg text-slate-400 hover:bg-white/8 hover:text-slate-50";

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "A";
}

function NavigationIcon({ icon: Icon, active }: { icon: LucideIcon; active: boolean }) {
  const { pending } = useLinkStatus();

  if (pending) {
    return <LoaderCircle size={17} aria-hidden="true" data-navigation-pending className="shrink-0 text-primary motion-safe:animate-spin" />;
  }

  return <Icon size={17} aria-hidden="true" className={cn("shrink-0", active ? "text-primary" : "text-slate-400")} />;
}

export default function AdminSidebar({ className }: { className?: string }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const drawerWasOpen = useRef(false);
  const collapsed = !isMobile && desktopCollapsed;
  const name = user?.name || user?.email || "Admin";

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 48rem)");
    const update = () => {
      setIsMobile(!desktop.matches);
      if (desktop.matches) setMobileOpen(false);
    };
    update();
    desktop.addEventListener("change", update);
    return () => desktop.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (mobileOpen) closeButton.current?.focus();
    else if (drawerWasOpen.current && isMobile) openButton.current?.focus();
    drawerWasOpen.current = mobileOpen;
  }, [isMobile, mobileOpen]);

  const homeLink = (
    <Link
      href="/home"
      aria-label="Back to CineHub"
      onClick={() => setMobileOpen(false)}
      className={cn("flex min-h-10 min-w-0 items-center gap-2 rounded-lg text-sm font-medium text-slate-300 transition-colors hover:bg-white/8 hover:text-white", focusStyle, collapsed ? "justify-center" : "px-2")}
    >
      <ArrowLeft size={16} aria-hidden="true" className="shrink-0" />
      {!collapsed && <span className="truncate">Back to CineHub</span>}
    </Link>
  );

  const logoutButton = (
    <Button
      type="button"
      variant="ghost"
      aria-label="Log out"
      className={cn("min-h-10 gap-2 rounded-lg text-slate-300 hover:bg-rose-500/10 hover:text-rose-300", collapsed ? "w-full px-0" : "px-2 text-sm")}
    >
      <LogOut size={16} aria-hidden="true" />
      {!collapsed && "Log out"}
    </Button>
  );

  return (
    <>
      <Button
        ref={openButton}
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setMobileOpen(true)}
        className={cn("fixed left-3 top-3 z-50 size-11 rounded-xl border border-slate-700 bg-slate-950 text-slate-200 shadow-lg md:hidden", mobileOpen && "hidden")}
        aria-label="Open admin navigation"
        aria-controls="admin-sidebar"
        aria-expanded={mobileOpen}
      >
        <Menu size={21} aria-hidden="true" />
      </Button>

      <aside
        id="admin-sidebar"
        aria-label="CineHub Admin"
        inert={isMobile && !mobileOpen}
        onKeyDown={(event) => {
          if (mobileOpen && event.key === "Escape" && !event.defaultPrevented) setMobileOpen(false);
        }}
        className={cn(
          "fixed top-0 left-0 z-50 flex h-dvh w-72 max-w-[calc(100vw-2rem)] shrink-0 flex-col border-r border-slate-800 bg-[#0b1220] text-slate-100 shadow-2xl motion-safe:transition-[translate,width] motion-safe:duration-200 md:sticky md:z-20 md:max-w-none md:self-start md:visible md:translate-x-0 md:shadow-none",
          collapsed ? "md:w-[4.5rem]" : "md:w-64 xl:w-[17.5rem]",
          mobileOpen ? "translate-x-0" : "invisible -translate-x-full",
          className,
        )}
      >
        <header className={cn(
          "flex shrink-0 items-center gap-2 border-b border-primary/15 bg-gradient-to-br from-primary/16 via-slate-900 to-transparent",
          collapsed ? "flex-col px-2 py-3" : "h-[4.5rem] px-3.5 md:h-16",
        )}>
          <Link
            href={dashboardHref}
            aria-label="CineHub admin dashboard"
            onClick={() => setMobileOpen(false)}
            className={cn("flex min-w-0 items-center gap-2.5 rounded-lg", focusStyle, !collapsed && "flex-1")}
          >
            <span className="relative size-9 shrink-0 overflow-hidden rounded-xl border border-primary/25 bg-slate-950">
              <Image src="/logo.png" alt="" fill sizes="36px" className="object-contain" />
            </span>
            {!collapsed && (
              <span className="min-w-0">
                <span className="block truncate text-xl font-bold leading-tight tracking-tight text-slate-50">CineHub</span>
                <span className="block truncate text-xs leading-4 text-teal-100/75">Admin workspace</span>
              </span>
            )}
          </Link>
          <Button
            ref={closeButton}
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => mobileOpen ? setMobileOpen(false) : setDesktopCollapsed(!desktopCollapsed)}
            aria-label={mobileOpen ? "Close admin navigation" : collapsed ? "Expand admin sidebar" : "Collapse admin sidebar"}
            className={controlStyle}
          >
            {mobileOpen ? <X aria-hidden="true" /> : collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
          </Button>
        </header>

        <nav
          aria-label="Admin navigation"
          className={cn(
            "min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-color:#334155_transparent] [scrollbar-width:thin]",
            collapsed ? "space-y-2 px-2 py-2" : "space-y-3 px-3 py-3 md:space-y-1.5 md:py-1 md:[@media(min-height:800px)]:space-y-2 md:[@media(min-height:800px)]:py-2",
          )}
        >
          {navigation.map(({ label, links }) => (
            <div key={label} role="group" aria-label={label} className={cn(collapsed && "border-b border-white/8 pb-2 last:border-b-0")}>
              {!collapsed && <p aria-hidden="true" className="mb-1 flex items-center gap-2 px-2 text-xs font-bold uppercase tracking-[0.12em] text-teal-100/90 after:h-px after:flex-1 after:bg-teal-300/15 md:mb-0.5 md:leading-[13px]">{label}</p>}
              <ul className="space-y-0.5 md:space-y-px">
                {links.map(({ label, href, icon: Icon }) => {
                  const active = pathname === href || (href === dashboardHref && pathname === "/admin");
                  const link = (
                    <Link
                      href={href}
                      aria-label={collapsed ? label : undefined}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "relative flex min-h-11 items-center gap-2 rounded-lg border text-[15.25px] leading-5 font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary has-[[data-navigation-pending]]:border-primary/35 has-[[data-navigation-pending]]:bg-primary/10 has-[[data-navigation-pending]]:text-teal-50",
                        collapsed ? "justify-center md:min-h-7" : "px-2.5 md:min-h-[1.875rem] md:[@media(min-height:800px)]:min-h-[1.9375rem]",
                        active
                          ? "border-primary/35 bg-gradient-to-r from-primary/22 to-primary/7 text-teal-50 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-full before:bg-primary"
                          : "border-transparent text-slate-300 hover:bg-white/7 hover:text-slate-50",
                      )}
                    >
                      <NavigationIcon icon={Icon} active={active} />
                      {!collapsed && <span className="truncate">{label}</span>}
                    </Link>
                  );

                  return (
                    <li key={href}>
                      {collapsed ? (
                        <Tooltip>
                          <TooltipTrigger asChild>{link}</TooltipTrigger>
                          <TooltipContent side="right" sideOffset={8}>{label}</TooltipContent>
                        </Tooltip>
                      ) : link}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <footer className={cn("shrink-0 space-y-2 border-t border-white/10 bg-slate-950/35 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5", collapsed ? "px-2" : "px-3")}>
          {user && (
            <div className={cn("flex min-w-0 items-center gap-2.5 rounded-xl", collapsed ? "justify-center p-1.5" : "border border-white/8 bg-white/4 p-2")}>
              <Avatar className="size-8 shrink-0 rounded-lg ring-1 ring-primary/25">
                <AvatarImage src={user.avatar || undefined} alt={collapsed ? name : ""} className="object-cover" referrerPolicy="no-referrer" />
                <AvatarFallback className="rounded-lg bg-primary/12 text-xs font-semibold text-primary">{initials(name)}</AvatarFallback>
              </Avatar>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-100" title={name}>{name}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                    <ShieldCheck size={12} aria-hidden="true" className="text-primary" /> Administrator
                  </p>
                </div>
              )}
            </div>
          )}
          <div className={cn("grid items-center gap-1", !collapsed && "grid-cols-[minmax(0,1fr)_auto]")}>
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>{homeLink}</TooltipTrigger>
                <TooltipContent side="right" sideOffset={8}>Back to CineHub</TooltipContent>
              </Tooltip>
            ) : homeLink}
            <AlertDialog>
              {collapsed ? (
                <Tooltip>
                  <AlertDialogTrigger asChild>
                    <TooltipTrigger asChild>{logoutButton}</TooltipTrigger>
                  </AlertDialogTrigger>
                  <TooltipContent side="right" sideOffset={8}>Log out</TooltipContent>
                </Tooltip>
              ) : <AlertDialogTrigger asChild>{logoutButton}</AlertDialogTrigger>}
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Log out of CineHub?</AlertDialogTitle>
                  <AlertDialogDescription>You will be signed out of your admin account and returned to the login page.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={logout} className="bg-destructive hover:bg-destructive/90">Log out</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </footer>
      </aside>
      {mobileOpen && (
        <div aria-hidden="true" className="fixed inset-0 z-40 touch-none bg-slate-950/65 backdrop-blur-sm md:hidden" onClick={() => setMobileOpen(false)} />
      )}
    </>
  );
}
