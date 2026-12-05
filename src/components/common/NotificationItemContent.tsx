import { Bookmark, CalendarDays, ChevronRight, Flag, Info, MessageSquare, Play } from "lucide-react";

const sourceLabels = {
  series_release: { label: "Episode released", icon: CalendarDays },
  series_source: { label: "Source available", icon: Play },
  watchlist: { label: "Watchlist", icon: Bookmark },
  source_report: { label: "Source report", icon: Flag },
  contact: { label: "Contact", icon: MessageSquare },
  admin: { label: "Admin", icon: Info },
};

export function NotificationItemContent({ title, message, source = "system", unread, hasLink, timestamp }: {
  title: string;
  message: string;
  source?: string;
  unread: boolean;
  hasLink: boolean;
  timestamp: React.ReactNode;
}) {
  const { icon: Icon, label } = sourceLabels[source as keyof typeof sourceLabels] || { icon: Info, label: "System" };

  return (
    <>
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-slate-800 text-teal-200">
        <Icon size={17} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="min-w-0 break-words font-semibold leading-snug">{title}</span>
          {unread && <span className="size-2 shrink-0 rounded-full bg-teal-300" aria-label="Unread" />}
        </span>
        <span className="mt-1 block break-words text-sm text-slate-300">{message}</span>
        <span className="mt-1.5 flex flex-wrap gap-x-2 text-xs text-slate-400"><span>{label}</span>{timestamp}</span>
      </span>
      {hasLink && <ChevronRight size={16} aria-hidden="true" className="mt-1 shrink-0 text-slate-400" />}
    </>
  );
}
