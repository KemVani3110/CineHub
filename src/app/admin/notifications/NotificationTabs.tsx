"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

const triggerClass = "min-h-11 border-b-2 border-transparent px-3 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring data-[state=active]:border-primary data-[state=active]:text-primary";
const panelClass = "focus-visible:outline-2 focus-visible:outline-ring data-[state=inactive]:hidden";

export default function NotificationTabs({ announcements, password }: {
  announcements: ReactNode;
  password: ReactNode;
}) {
  const tab = useSearchParams().get("tab") === "password" ? "password" : "announcements";

  function selectTab(value: string) {
    const url = new URL(window.location.href);
    if (value === "password") url.searchParams.set("tab", "password");
    else url.searchParams.delete("tab");
    window.history.pushState(null, "", url);
  }

  return (
    <Tabs.Root value={tab} onValueChange={selectTab} className="space-y-6">
      <Tabs.List aria-label="Admin notification sections" className="flex flex-wrap gap-2 border-b border-border">
        <Tabs.Trigger value="announcements" className={triggerClass}>Announcements</Tabs.Trigger>
        <Tabs.Trigger value="password" className={triggerClass}>Forgot Password</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="announcements" forceMount className={panelClass}>{announcements}</Tabs.Content>
      <Tabs.Content value="password" forceMount className={panelClass}>{password}</Tabs.Content>
    </Tabs.Root>
  );
}
