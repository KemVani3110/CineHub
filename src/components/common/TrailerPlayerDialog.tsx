"use client";

import type { RefObject } from "react";
import { X } from "lucide-react";
import { Content } from "@radix-ui/react-dialog";
import { Dialog, DialogClose, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import type { TrailerVideo } from "@/lib/trailer-utils";

export function TrailerPlayerDialog({ video, title, onClose, triggerRef }: {
  video: TrailerVideo | null;
  title: string;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <Dialog open={Boolean(video)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPortal>
        <DialogOverlay className="bg-black/80" />
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center [container-type:size]">
          <Content
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              triggerRef.current?.focus();
            }}
            className="pointer-events-auto w-[calc(100%_-_1.5rem)] max-w-[min(68rem,calc((100cqh_-_5.5rem)*16/9))] overflow-hidden rounded-xl border border-slate-700 bg-slate-950 shadow-2xl sm:rounded-2xl"
          >
            <header className="flex min-w-0 items-center justify-between gap-2 px-3 py-1 sm:gap-4 sm:px-4">
              <DialogTitle className="truncate text-sm leading-normal text-slate-100 sm:text-base">
                {video?.name || `${title} trailer`}
              </DialogTitle>
              <DialogClose aria-label="Close video" className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-300 transition-colors hover:bg-teal-300/15 hover:text-teal-100 focus-visible:outline-2 focus-visible:outline-teal-300">
                <X aria-hidden="true" className="size-5" />
              </DialogClose>
            </header>
            {video && (
              <iframe
                src={`https://www.youtube.com/embed/${encodeURIComponent(video.key)}?autoplay=1&rel=0`}
                title={video.name || `${title} trailer`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="block aspect-video w-full bg-black"
              />
            )}
          </Content>
        </div>
      </DialogPortal>
    </Dialog>
  );
}
