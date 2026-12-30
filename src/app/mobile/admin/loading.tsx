"use client";

import { usePathname } from "next/navigation";
import { adminNavigation } from "@/components/admin/admin-navigation";
import { cn } from "@/lib/utils";

function Block({ className }: { className: string }) {
  return <div className={cn("cine-mobile-skeleton-block", className)} />;
}

function Rows({ rows }: { rows: number }) {
  return (
    <div className="cine-mobile-list">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="cine-mobile-row">
          <Block className="size-5 shrink-0 rounded-md" />
          <Block className={cn("h-3.5", index % 2 === 0 ? "w-32" : "w-24")} />
          <Block className="ml-auto size-3 shrink-0 rounded-sm" />
        </div>
      ))}
    </div>
  );
}

export default function MobileAdminLoading() {
  const section = usePathname().split("/")[3];
  const workspace = !section;
  const dashboard = section === "dashboard";
  const analytics = section === "analytics";

  return (
    <div role="status" aria-label={workspace ? "Loading admin workspace" : "Loading admin page"}>
      <div aria-hidden="true" className={cn("cine-mobile-admin-skeleton", workspace ? "cine-mobile-admin-index" : "grid gap-6")}>
        <div className="grid gap-2">
          <Block className="h-8 w-52 max-w-full" />
          {!workspace && <Block className="h-4 w-64 max-w-[85%]" />}
        </div>

        {workspace ? adminNavigation.slice(0, 2).map(({ label, links }) => (
          <div key={label} className="cine-mobile-section">
            <Block className="h-5 w-20" />
            <Rows rows={links.length} />
          </div>
        )) : dashboard || analytics ? (
          <>
            {dashboard && (
              <div className="cine-mobile-section">
                <Block className="h-5 w-28" />
                <Rows rows={3} />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="grid min-w-0 gap-3 rounded-xl border border-border bg-bg-card/55 p-4">
                  <Block className="h-3.5 w-3/4" />
                  <Block className="h-7 w-10" />
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="cine-mobile-section">
            <Block className="h-11 w-full" />
            <Rows rows={4} />
          </div>
        )}
      </div>
    </div>
  );
}
