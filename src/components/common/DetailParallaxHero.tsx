"use client";

import { useRef, type ReactNode } from "react";
import { motion, useScroll, useTransform, type MotionStyle } from "framer-motion";
import { useParallaxPreference } from "@/hooks/useParallaxPreference";
import { cn } from "@/lib/utils";

export default function DetailParallaxHero({
  backdropUrl,
  mobileBackdropUrl,
  children,
}: {
  backdropUrl?: string;
  mobileBackdropUrl?: string;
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
  const mobileBackdropY = useTransform(scrollYProgress, [0, 1], [0, 54]);

  return (
    <div ref={heroRef} className="relative min-h-screen overflow-clip">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-slate-900">
        {backdropUrl && (
          <>
            <motion.div
              className={cn("absolute inset-x-0 bottom-0 hidden bg-cover bg-center bg-no-repeat sm:block", enabled ? "-top-[35%]" : "top-0")}
              style={{
                backgroundImage: `url(${backdropUrl})`,
                y: enabled ? backdropY : 0,
              }}
            />
            <motion.div
              className={cn("absolute inset-x-0 bottom-0 sm:hidden", enabled ? "-top-14" : "top-0")}
              style={{
                "--detail-mobile-artwork": `url(${mobileBackdropUrl || backdropUrl})`,
                y: enabled ? mobileBackdropY : 0,
              } as MotionStyle}
            >
              <div className="absolute inset-0 bg-(image:--detail-mobile-artwork) bg-cover bg-center opacity-70" />
              <div className="absolute inset-x-0 top-0 h-[clamp(23rem,72svh,36rem)] bg-(image:--detail-mobile-artwork) bg-cover bg-[position:50%_35%] [mask-image:linear-gradient(to_bottom,black_35%,transparent_100%)]" />
            </motion.div>
          </>
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/55 via-slate-950/25 to-slate-950/35 sm:from-slate-950/85 sm:via-slate-950/55 sm:to-slate-950/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-slate-950/15 to-transparent sm:from-slate-950/55" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/20 via-transparent to-slate-950/25 sm:to-slate-950/45" />
        <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-slate-950 to-transparent" />
      </div>
      {children}
    </div>
  );
}
