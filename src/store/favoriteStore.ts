import { create } from "zustand";
import { persist } from "zustand/middleware";
import { auth } from "@/lib/firebase";
import { authenticatedFetch } from "@/lib/firebase-auth-api";

interface FavoriteActor {
  id: number;
  actor_id: number;
  name: string;
  profile_path: string;
  added_at: string;
}

interface FavoriteState {
  actors: FavoriteActor[];
  isLoading: boolean;
  error: string | null;
  addFavoriteActor: (
    actor: Omit<FavoriteActor, "id" | "added_at">
  ) => Promise<FavoriteActor | null>;
  removeFavoriteActor: (actorId: number) => Promise<boolean | null>;
  fetchFavoriteActors: () => Promise<void>;
  isFavoriteActor: (actorId: number) => boolean;
  resetFavorites: () => void;
  clearUserData: () => void;
}

export const useFavoriteStore = create<FavoriteState>()(
  persist(
    (set, get) => ({
      actors: [],
      isLoading: false,
      error: null,

      addFavoriteActor: async (actor) => {
        const owner = auth.currentUser?.uid;
        try {
          if (get().isFavoriteActor(actor.actor_id)) {
            return (
              get().actors.find((item) => item.actor_id === actor.actor_id) ||
              null
            );
          }

          set({ isLoading: true, error: null });
          const response = await authenticatedFetch("/api/favorites", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              actorId: actor.actor_id,
              name: actor.name,
              profilePath: actor.profile_path,
            }),
          });

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.error || "Failed to add to favorites");
          }

          if (auth.currentUser?.uid !== owner) return null;
          set((state) => ({
            actors: [...state.actors, data],
            isLoading: false,
          }));
          return data;
        } catch (error) {
          if (auth.currentUser?.uid !== owner) return null;
          console.error("Error adding favorite:", error);
          set({
            error: error instanceof Error ? error.message : "An error occurred",
            isLoading: false,
          });
          return null;
        }
      },

      removeFavoriteActor: async (actorId) => {
        const owner = auth.currentUser?.uid;
        try {
          set({ isLoading: true, error: null });
          const response = await authenticatedFetch(
            `/api/favorites?actorId=${actorId}`,
            {
              method: "DELETE",
            }
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.error || "Failed to remove from favorites");
          }

          if (auth.currentUser?.uid !== owner) return null;
          set((state) => ({
            actors: state.actors.filter((actor) => actor.actor_id !== actorId),
            isLoading: false,
          }));
          return true;
        } catch (error) {
          if (auth.currentUser?.uid !== owner) return null;
          console.error("Error removing favorite:", error);
          set({
            error: error instanceof Error ? error.message : "An error occurred",
            isLoading: false,
          });
          return null;
        }
      },

      fetchFavoriteActors: async () => {
        const owner = auth.currentUser?.uid;
        try {
          set({ isLoading: true, error: null });
          const response = await authenticatedFetch("/api/favorites");

          if (!response.ok) {
            throw new Error("Failed to fetch favorites");
          }

          const data = await response.json();
          if (auth.currentUser?.uid === owner) set({ actors: data, isLoading: false });
        } catch (error) {
          if (auth.currentUser?.uid !== owner) return;
          set({
            error: error instanceof Error ? error.message : "An error occurred",
            isLoading: false,
          });
        }
      },

      isFavoriteActor: (actorId) => {
        return get().actors.some((actor) => actor.actor_id === actorId);
      },

      resetFavorites: () => {
        set({ actors: [], isLoading: false, error: null });
      },

      // Clear favorites when user authentication changes
      clearUserData: () => {
        set({ actors: [], isLoading: false, error: null });
      },
    }),
    {
      name: "favorites-storage",
    }
  )
); 
