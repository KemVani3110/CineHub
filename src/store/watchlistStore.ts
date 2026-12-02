import { create } from "zustand";
import { authenticatedFetch } from "@/lib/firebase-auth-api";

export type WatchStatus = "planned" | "watching" | "watched";

export interface WatchlistItem {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string;
  addedAt: string;
  status: WatchStatus;
}

type WatchlistKey = Pick<WatchlistItem, "id" | "mediaType">;
type WatchlistEdit =
  | { action: "remove"; items: WatchlistKey[] }
  | { action: "restore"; items: WatchlistItem[] }
  | { action: "status"; items: WatchlistKey[]; status: WatchStatus };

interface WatchlistStore {
  items: WatchlistItem[];
  isLoading: boolean;
  hasLoaded: boolean;
  error: string | null;
  currentUserKey: string | null;
  addToWatchlist: (item: Omit<WatchlistItem, "addedAt" | "status">) => Promise<void>;
  removeFromWatchlist: (id: number, mediaType: WatchlistItem["mediaType"]) => Promise<void>;
  editWatchlist: (edit: WatchlistEdit) => Promise<void>;
  fetchWatchlist: (force?: boolean) => Promise<void>;
  isInWatchlist: (id: number, mediaType: WatchlistItem["mediaType"]) => boolean;
  setCurrentUser: (ownerKey: string | null) => void;
}

interface SavedWatchlistItem {
  id: number;
  media_type: WatchlistItem["mediaType"];
  title: string;
  poster_path: string;
  added_at: string;
  watch_status?: WatchStatus;
}

const itemKey = ({ mediaType, id }: WatchlistKey) => `${mediaType}:${id}`;

export const useWatchlistStore = create<WatchlistStore>((set, get) => {
  let load: Promise<void> | undefined;
  let accountScope = 0;

  return {
    items: [],
    isLoading: false,
    hasLoaded: false,
    error: null,
    currentUserKey: null,

    setCurrentUser: (ownerKey) => {
      if (get().currentUserKey === ownerKey) return;
      accountScope++;
      load = undefined;
      set({ items: [], currentUserKey: ownerKey, isLoading: false, hasLoaded: false, error: null });
    },

    fetchWatchlist: async (force = false) => {
      if (!get().currentUserKey) return;
      if (load) return load;
      if (get().hasLoaded && !force) return;

      const scope = accountScope;
      set({ isLoading: true, error: null });
      load = (async () => {
        try {
          const response = await authenticatedFetch("/api/watchlist");
          if (!response.ok) throw new Error("Failed to fetch watchlist");
          const { watchlist }: { watchlist: SavedWatchlistItem[] } = await response.json();
          const items: WatchlistItem[] = watchlist
            .filter((item) => item.id && ["movie", "tv"].includes(item.media_type))
            .map((item) => ({
              id: item.id,
              mediaType: item.media_type,
              title: item.title,
              posterPath: item.poster_path,
              addedAt: item.added_at,
              status: item.watch_status ?? "planned",
            }));
          if (accountScope === scope) set({ items, hasLoaded: true });
        } catch {
          if (accountScope === scope) set({ error: "Failed to fetch watchlist" });
        } finally {
          if (accountScope === scope) {
            load = undefined;
            set({ isLoading: false });
          }
        }
      })();
      return load;
    },

    addToWatchlist: async (item) => {
      const scope = accountScope;
      const response = await authenticatedFetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movie_id: item.mediaType === "movie" ? item.id : null,
          tv_id: item.mediaType === "tv" ? item.id : null,
          media_type: item.mediaType,
          title: item.title,
          poster_path: item.posterPath,
        }),
      });
      if (!response.ok && response.status !== 409) throw new Error("Failed to add to watchlist");

      if (accountScope === scope) {
        if (response.status === 409) {
          await get().fetchWatchlist(true);
          return;
        }
        const saved: WatchlistItem = { ...item, status: "planned", addedAt: new Date().toISOString() };
        set(({ items }) => ({ items: [...items.filter((entry) => itemKey(entry) !== itemKey(item)), saved] }));
      }
    },

    editWatchlist: async (edit) => {
      const scope = accountScope;
      const response = await authenticatedFetch("/api/watchlist", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(edit),
      });
      if (!response.ok) throw new Error("Failed to update watchlist");
      if (accountScope !== scope) return;

      const keys = new Set(edit.items.map(itemKey));
      switch (edit.action) {
        case "remove":
          set(({ items }) => ({ items: items.filter((item) => !keys.has(itemKey(item))) }));
          break;
        case "status":
          set(({ items }) => ({
            items: items.map((item) => keys.has(itemKey(item)) ? { ...item, status: edit.status } : item),
          }));
          break;
        case "restore":
          await get().fetchWatchlist(true);
          break;
      }
    },

    removeFromWatchlist: (id, mediaType) => get().editWatchlist({ action: "remove", items: [{ id, mediaType }] }),

    isInWatchlist: (id, mediaType) => get().items.some((item) => item.id === id && item.mediaType === mediaType),
  };
});

export const useWatchlistWithUser = useWatchlistStore;
