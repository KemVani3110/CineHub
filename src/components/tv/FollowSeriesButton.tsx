"use client";

import { Bell, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRequireSession } from "@/hooks/useAuth";
import { useSeriesFollows } from "@/hooks/useSeriesFollows";
import { toast } from "@/components/ui/use-toast";

export function FollowSeriesButton({ id, title }: { id: number; title: string }) {
  const requireSession = useRequireSession();
  const { data, isPending, isError, refetch, save, owner } = useSeriesFollows();
  const current = data?.find((follow) => follow.id === id);
  const following = Boolean(current);

  async function toggle() {
    if (!await requireSession()) return;
    if (isError) {
      const result = await refetch();
      if (result.isError) toast({ title: "Could not load your followed shows.", variant: "destructive" });
      return;
    }
    save.mutate({ id, title, release: true, sources: true, followed: !following }, {
      onError: (error) => toast({ title: error.message, variant: "destructive" }),
    });
  }

  return (
    <Button type="button" variant="outline" aria-pressed={following}
      className="col-span-2 h-11 w-full gap-2 rounded-full sm:h-14 border-2 border-slate-600 bg-slate-900/40 px-6 text-base font-semibold text-white hover:border-teal-300 hover:text-teal-200 sm:w-auto"
      disabled={save.isPending || Boolean(owner && isPending && !isError)} onClick={() => void toggle()}>
      {following ? <BellRing size={19} /> : <Bell size={19} />}{following ? "Following" : "Follow series"}
    </Button>
  );
}
