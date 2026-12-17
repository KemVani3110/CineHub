import {
  Activity, BarChart3, Bell, CalendarDays, CircleUser, Clapperboard, Flag, Gauge,
  LayoutDashboard, MessageSquare, Newspaper, Settings, ShieldCheck, Star, Stethoscope, Users,
} from "lucide-react";

export const dashboardHref = "/admin/dashboard";

export const adminNavigation = [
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
