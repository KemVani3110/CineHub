"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { useParallaxPreference } from "@/hooks/useParallaxPreference";
import styles from "./CatalogBackdrop.module.css";

const travel = 96;

function supportsViewTimeline() {
  return typeof CSS !== "undefined" &&
    CSS.supports("animation-timeline", "view()") &&
    CSS.supports("view-timeline-name", "--home-catalog");
}

export default function CatalogBackdrop({ path }: { path?: string }) {
  const { enabled } = useParallaxPreference();
  const trackRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    const image = imageRef.current;
    if (!path || !enabled || !track || !image || supportsViewTimeline()) return;

    let frame: number | undefined;
    let listening = false;
    const queue = () => {
      if (frame !== undefined) return;
      frame = window.requestAnimationFrame(() => {
        frame = undefined;
        const { top, height } = track.getBoundingClientRect();
        const viewport = document.documentElement.clientHeight;
        const progress = Math.min(1, Math.max(0, (viewport - top) / (viewport + height)));
        image.style.transform = "translate3d(0, " + ((2 * progress - 1) * travel) + "px, 0)";
      });
    };

    const start = () => {
      if (listening) return;
      listening = true;
      window.addEventListener("scroll", queue, { passive: true });
      window.addEventListener("resize", queue);
      queue();
    };
    const stop = () => {
      if (!listening) return;
      listening = false;
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      frame = undefined;
    };

    const observer = typeof IntersectionObserver === "undefined" ? null
      : new IntersectionObserver(([entry]) => {
          if (entry.isIntersecting) start();
          else stop();
        }, { rootMargin: "160px 0px" });

    if (observer) observer.observe(track);
    else start();

    return () => {
      observer?.disconnect();
      stop();
      image.style.removeProperty("transform");
    };
  }, [enabled, path]);

  if (!path) return null;

  return (
    <div ref={trackRef} aria-hidden="true" data-parallax={enabled ? "on" : "off"} className="pointer-events-none absolute inset-0 -z-10">
      <div className={styles.stage + " relative h-svh max-h-full overflow-clip"}>
        <div ref={imageRef} className={styles.image + " absolute inset-0"}>
          <Image
            src={"https://image.tmdb.org/t/p/w1280" + path}
            alt=""
            fill
            sizes="100vw"
            className="object-cover object-[57%_center] md:object-center"
          />
        </div>
        <div className="absolute inset-0 bg-[#0D1B2A]/58" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0D1B2A] via-transparent to-[#0D1B2A]" />
      </div>
    </div>
  );
}

export const catalogBackdropScope = styles.catalog;
