import { Button } from "@/components/ui/button";
import { useWatchlistStore } from "@/store/watchlistStore";
import { BookmarkPlus, BookmarkCheck } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { useRequireSession } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/authStore";
import { useRef, useState } from "react";

import styles from "./WatchlistButton.module.css";

interface WatchlistButtonProps {
  id: number;
  mediaType: 'movie' | 'tv';
  title: string;
  posterPath: string;
  className?: string;
}

export function WatchlistButton({ id, mediaType, title, posterPath, className }: WatchlistButtonProps) {
  const saved = useWatchlistStore((state) => state.isInWatchlist(id, mediaType));
  const { toast } = useToast();
  const requireSession = useRequireSession();
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [playSaveEffect, setPlaySaveEffect] = useState(false);

  const handleWatchlistToggle = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    try {
      const user = await requireSession();
      if (!user) return;
      const owner = user.uid ?? user.email;
      const isCurrentAccount = () => {
        const current = useAuthStore.getState().user;
        return (current?.uid ?? current?.email) === owner;
      };

      await useWatchlistStore.getState().fetchWatchlist();
      if (!isCurrentAccount()) return;
      const store = useWatchlistStore.getState();
      if (store.error) throw new Error(store.error);
      const item = store.items.find((entry) => entry.id === id && entry.mediaType === mediaType);
      if (item) {
        await store.removeFromWatchlist(id, mediaType);
        setPlaySaveEffect(false);
        toast({
          stack: "watchlist",
          title: "Removed from Watchlist",
          description: `${title} has been removed from your watchlist.`,
          action: (
            <ToastAction altText="Undo removal from Watchlist" onClick={async () => {
              if (!isCurrentAccount()) return;
              try {
                await useWatchlistStore.getState().editWatchlist({ action: "restore", items: [item] });
                if (!isCurrentAccount()) return;
                setPlaySaveEffect(true);
                toast({ title: "Restored to Watchlist", stack: "watchlist" });
              } catch {
                toast({ title: "Couldn’t restore this title. Please try again.", variant: "destructive", stack: "watchlist" });
              }
            }}>Undo</ToastAction>
          ),
        });
      } else {
        await store.addToWatchlist({ id, mediaType, title, posterPath });
        if (!isCurrentAccount()) return;
        setPlaySaveEffect(useWatchlistStore.getState().isInWatchlist(id, mediaType));
        toast({
          stack: "watchlist",
          title: "Added to Watchlist",
          description: `${title} has been added to your watchlist.`,
          variant: "default",
        });
      }
    } catch {
      toast({
        stack: "watchlist",
        title: "Error",
        description: "Failed to update watchlist. Please try again.",
        variant: "destructive",
      });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  return (
    <Button
      onClick={handleWatchlistToggle}
      disabled={pending}
      aria-busy={pending}
      aria-pressed={saved}
      variant="outline"
      size="default"
      className={className || "border-[#2e3c51] text-[#e0e6ed] hover:bg-[#1b263b] hover:border-[#4fd1c5] hover:text-[#4fd1c5] px-4 sm:px-6 py-2 sm:py-3 rounded-full cursor-pointer transition-all duration-300 hover:scale-105 flex-1 sm:flex-none"}
    >
      {saved ? (
        <>
          <BookmarkCheck
            aria-hidden="true"
            className="w-4 h-4 sm:w-5 sm:h-5 mr-1 sm:mr-2"
            data-save-effect={playSaveEffect || undefined}
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) setPlaySaveEffect(false);
            }}
          >
            {playSaveEffect && <circle className={styles.bloom} cx="12" cy="12" r="10" />}
          </BookmarkCheck>
          <span className="text-sm sm:text-base">In Watchlist</span>
        </>
      ) : (
        <>
          <BookmarkPlus className="w-4 h-4 sm:w-5 sm:h-5 mr-1 sm:mr-2" />
          <span className="text-sm sm:text-base">Add to Watchlist</span>
        </>
      )}
    </Button>
  );
}
