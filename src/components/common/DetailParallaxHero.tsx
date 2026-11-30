"use client";

import { useRef, type ReactNode } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { useParallaxPreference } from "@/hooks/useParallaxPreference";

export default function DetailParallaxHero({
  backdropUrl,
  children,
}: {
  backdropUrl?: string;
  children: ReactNode;
}) {
  const heroRef = useRef<HTMLDivElement>(null);
  const { enabled } = useParallaxPreference();
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start 12%", "end start"],
  });
  // The backdrop is 135% of the hero height. Moving it by 25% uses
  // most of the extra image while keeping the hero covered.
  const backdropY = useTransform(scrollYProgress, [0, 1], ["0%", "25%"]);

  return (
    <div ref={heroRef} className="relative min-h-screen overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-slate-900">
        {backdropUrl && (
          <motion.div
            className={"absolute inset-x-0 bottom-0 bg-cover bg-center bg-no-repeat " + (enabled ? "-top-[35%]" : "top-0")}
            style={{
              backgroundImage: `url(${backdropUrl})`,
              y: enabled ? backdropY : 0,
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/55 to-slate-950/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/15 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/20 via-transparent to-slate-950/45" />
      </div>
      {children}
    </div>
  );
}
