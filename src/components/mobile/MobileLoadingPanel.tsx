"use client";

import type { ReactNode } from "react";
import { useMobileLayout } from "./MobileNavigation";
import { MobileSkeleton } from "./MobileSkeleton";

export default function MobileLoadingPanel({ label, children }: { label: string; children: ReactNode }) {
  return useMobileLayout() ? <MobileSkeleton variant="panel" label={label} /> : children;
}
