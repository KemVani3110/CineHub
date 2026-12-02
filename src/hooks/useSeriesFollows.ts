import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { useAuth } from "@/hooks/useAuth";

export interface SeriesFollow {
  id: number;
  title: string;
  release: boolean;
  sources: boolean;
}

export function useSeriesFollows(enabled = true) {
  const { user } = useAuth();
  const owner = user?.uid;
  const queryClient = useQueryClient();
  const queryKey = ["series-follows", owner];
  const query = useQuery({
    queryKey,
    enabled: enabled && Boolean(owner),
    staleTime: 60_000,
    retry: false,
    queryFn: async () => {
      const response = await authenticatedFetch("/api/series-follows", { cache: "no-store" }, owner);
      if (!response.ok) throw new Error("Could not load followed shows.");
      const data: { follows: SeriesFollow[] } = await response.json();
      return data.follows;
    },
  });
  const save = useMutation({
    mutationFn: async (show: SeriesFollow & { followed: boolean }) => {
      const response = await authenticatedFetch("/api/series-follows", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(show),
      }, owner);
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.message || "Could not save notification preferences.");
      }
      return show;
    },
    onSuccess: ({ followed, ...show }) => {
      queryClient.setQueryData<SeriesFollow[]>(queryKey, (previous) => {
        const otherShows = (previous || []).filter((entry) => entry.id !== show.id);
        return followed ? [...otherShows, show] : otherShows;
      });
      void queryClient.invalidateQueries({ queryKey });
    },
  });
  return { ...query, save, owner };
}
