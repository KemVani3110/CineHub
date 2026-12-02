"use client";

import { useProtectedPage } from "@/hooks/useAuth";
import { WatchlistPage } from "@/components/watch/WatchlistPage";
import Header from "@/components/common/Header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
export default function Page() {
  const { user, sessionError, retrySession } = useProtectedPage("/watchlist");

  return (
    <>
      <Header />
      {user ? <WatchlistPage key={user.uid ?? user.email} userKey={user.uid ?? user.email} /> : sessionError ? (
        <main role="alert" className="mx-auto max-w-xl space-y-3 p-6">
          <p>{sessionError}</p>
          <Button variant="outline" onClick={() => void retrySession()}>Try Again</Button>
        </main>
      ) : <Skeleton className="mx-auto mt-8 h-40 max-w-7xl rounded-xl" />}
    </>
  );
}
