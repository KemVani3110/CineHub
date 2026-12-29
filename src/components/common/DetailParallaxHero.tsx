"use client";

import { useRef, type ReactNode } from "react";
import Image from "next/image";
import { motion, useScroll, useTransform, type MotionStyle } from "framer-motion";

const detailBackdropSizes = "max(100vw, 240svh)";

export default function DetailParallaxHero({
  backdropUrl,
  children,
}: {
  backdropUrl?: string;
  children: ReactNode;
}) {
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start 12%", "end start"],
  });
  // The backdrop is 135% of the hero height. Moving it by 25% uses
  // most of the extra image while keeping the hero covered.
  const backdropY = useTransform(scrollYProgress, [0, 1], ["0%", "25%"]);
  const mobileBackdropY = useTransform(scrollYProgress, [0, 1], ["0px", "54px"]);

  return (
    <div ref={heroRef} className="relative min-h-screen overflow-clip">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-slate-900">
        {backdropUrl && (
          <motion.div
            className="absolute inset-x-0 -top-14 bottom-0 [translate:0_var(--detail-mobile-y)] sm:-top-[35%] sm:[translate:0_var(--detail-desktop-y)]"
            style={{
              "--detail-mobile-y": mobileBackdropY,
              "--detail-desktop-y": backdropY,
            } as MotionStyle}
          >
            <Image
              src={backdropUrl}
              alt=""
              fill
              sizes={detailBackdropSizes}
              quality={85}
              loading="eager"
              fetchPriority="high"
              className="object-cover opacity-70 sm:opacity-100"
            />
            <div className="absolute inset-x-0 top-0 h-[clamp(23rem,72svh,36rem)] [mask-image:linear-gradient(to_bottom,black_35%,transparent_100%)] sm:hidden">
              <Image src={backdropUrl} alt="" fill sizes={detailBackdropSizes} quality={85} className="object-cover object-[50%_35%]" />
            </div>
          </motion.div>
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
