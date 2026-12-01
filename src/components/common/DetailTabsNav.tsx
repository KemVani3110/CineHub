"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { useId } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface DetailTabItem {
  value: string;
  label: string;
  icon: LucideIcon;
}

const railClass =
  "mx-auto max-w-5xl overflow-x-auto [scrollbar-width:thin]";
const listClass =
  "flex w-max min-w-full items-stretch border-b border-slate-300/30 lg:w-full";
const tabClass =
  "relative flex min-h-12 shrink-0 items-center justify-center px-3.5 pb-1 lg:min-h-20 lg:flex-1 lg:px-4";
const labelClass = "relative flex items-center gap-2 lg:flex-col lg:gap-2.5";

export default function DetailTabsNav({
  tabs,
  value: activeValue,
}: {
  tabs: DetailTabItem[];
  value: string;
}) {
  const layoutId = useId();
  const reduceMotion = useReducedMotion();

  return (
    <motion.div layoutScroll className={railClass}>
      <LayoutGroup id={layoutId}>
        <TabsPrimitive.List aria-label="Detail sections" className={listClass}>
          {tabs.map(({ value, label, icon: Icon }) => (
            <TabsPrimitive.Trigger
              key={value}
              value={value}
              className={cn(
                tabClass,
                "group cursor-pointer whitespace-nowrap text-sm font-semibold text-slate-300 lg:text-base",
                "hover:text-white focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-300",
                "data-[state=active]:text-teal-100 motion-safe:transition-colors motion-safe:duration-200",
              )}
            >
              {value === activeValue && (
                <motion.span
                  aria-hidden="true"
                  layoutId="active-detail-tab"
                  initial={false}
                  transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 35 }}
                  className="pointer-events-none absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-teal-300 shadow-[0_0_14px_rgba(94,234,212,0.6)] lg:inset-x-5"
                />
              )}
              <span
                className={cn(
                  labelClass,
                  "drop-shadow-md motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-data-[state=active]:-translate-y-0.5",
                )}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0 group-data-[state=active]:text-teal-300 lg:size-[1.375rem]" />
                {label}
              </span>
            </TabsPrimitive.Trigger>
          ))}
        </TabsPrimitive.List>
      </LayoutGroup>
    </motion.div>
  );
}

export function DetailTabsNavSkeleton({ count }: { count: number }) {
  return (
    <div aria-hidden="true" className={cn(railClass, "overflow-hidden")}>
      <div className={listClass}>
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className={tabClass}>
            <div className={labelClass}>
              <Skeleton className="size-4 rounded-sm bg-slate-700 lg:size-[1.375rem]" />
              <Skeleton className="h-4 w-20 rounded-sm bg-slate-700" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
