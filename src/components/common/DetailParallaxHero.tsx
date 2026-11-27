"use client";

import { useRef, type ReactNode } from "react";
import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

export default function DetailParallaxHero({
  backdropUrl,
  children,
}: {
  backdropUrl?: string;
  children: ReactNode;
}) {
  const artworkRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: artworkRef,
    offset: ["start 12%", "end start"],
  });
  // Extra height keeps the artwork behind the entire stage as it moves.
  const backdropY = useTransform(scrollYProgress, [0, 1], ["0%", "21%"]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950">
      <div
        ref={artworkRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[78svh] max-h-full overflow-hidden bg-slate-900 sm:h-[88svh] lg:h-full"
      >
        {backdropUrl && (
          <motion.div
            className="absolute inset-x-0 -top-[28%] bottom-0 motion-reduce:top-0"
            style={{ y: reduceMotion ? 0 : backdropY }}
          >
            <Image
              src={backdropUrl}
              alt=""
              fill
              sizes="100vw"
              className="object-cover object-[center_35%] lg:object-[center_30%]"
              priority
            />
          </motion.div>
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/70 via-slate-950/50 to-slate-950/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-slate-950/15" />
      </div>
      {children}
    </div>
  );
}
