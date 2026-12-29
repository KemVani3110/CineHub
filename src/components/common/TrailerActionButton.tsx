"use client";

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Play, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TrailerPlayerDialog } from "@/components/common/TrailerPlayerDialog";
import { cn } from "@/lib/utils";
import { selectBestTrailer } from "@/lib/trailer-utils";
import { TMDBVideos } from "@/types/tmdb";

interface TrailerActionButtonProps {
  videos?: TMDBVideos | null;
  title: string;
  className?: string;
}

const PressButton = motion.create(Button);

export function TrailerActionButton({
  videos,
  title,
  className,
}: TrailerActionButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();
  const trailer = selectBestTrailer(videos);

  if (!trailer) {
    return (
      <Button
        disabled
        className={cn(
          "flex h-14 w-full items-center justify-center rounded-full px-6 text-base font-bold sm:w-[210px]",
          "border border-slate-600 bg-slate-900/40 text-slate-500",
          "disabled:cursor-not-allowed disabled:opacity-70",
          className
        )}
      >
        <Video className="mr-2 h-5 w-5" />
        <span>No Trailer Yet</span>
      </Button>
    );
  }

  return (
    <>
      <PressButton
        ref={triggerRef}
        type="button"
        // beUI Button Base press feedback, using CineHub's existing button.
        whileTap={reduceMotion ? undefined : { scale: 0.96 }}
        transition={{ type: "spring", stiffness: 520, damping: 30 }}
        onClick={() => setIsOpen(true)}
        className={cn(
          "flex h-14 w-full items-center justify-center rounded-full px-6 text-base font-bold sm:w-[210px]",
          "border-none bg-cinehub-accent text-slate-950 shadow-none transition-colors hover:bg-cinehub-accent-hover",
          className
        )}
      >
        <Play className="mr-2 h-5 w-5 fill-current" />
        <span>Play Trailer</span>
      </PressButton>

      <TrailerPlayerDialog video={isOpen ? trailer : null} title={title} onClose={() => setIsOpen(false)} triggerRef={triggerRef} />
    </>
  );
}
