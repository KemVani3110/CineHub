"use client";

import { Toaster } from "@/components/ui/toaster";
import { useEffect } from "react";
import { observeSession, useAuthStore } from "@/store/authStore";
import { useWatchlistStore } from "@/store/watchlistStore";
import { useProfileStore } from "@/store/profileStore";
import { useFavoriteStore } from "@/store/favoriteStore";
import { useNotificationStore } from "@/store/notificationStore";

function syncUserStores(user: ReturnType<typeof useAuthStore.getState>["user"]) {
  const watchlist = useWatchlistStore.getState();
  watchlist.setCurrentUser(user?.uid ?? user?.email ?? null);
  if (user) void watchlist.fetchWatchlist();

  const profile = useProfileStore.getState();
  if (!user || (profile.user?.uid ?? profile.user?.email) !== (user.uid ?? user.email)) {
    useProfileStore.setState({ user: null, formData: {}, isEditing: false, isAvatarDialogOpen: false });
  }
  useFavoriteStore.getState().resetFavorites();
  useNotificationStore.getState().reset();
}

export default function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const stopSync = useAuthStore.subscribe(({ user }, previous) => {
      if ((user?.uid ?? user?.email) !== (previous.user?.uid ?? previous.user?.email)) syncUserStores(user);
    });
    syncUserStores(useAuthStore.getState().user);
    const stopObserving = observeSession();
    return () => {
      stopObserving();
      stopSync();
    };
  }, []);

  return (
    <>
      {children}
      <Toaster />
    </>
  );
}
