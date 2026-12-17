"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useProtectedPage } from "@/hooks/useAuth";
import { useFavoriteStore } from "@/store/favoriteStore";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ActorCard } from "@/components/common/ActorCard";
import Header from "@/components/common/Header";
import {
  Heart,
  Users,
  Star,
  Calendar,
  Grid3X3,
  List,
  Filter,
  Search,
  Trash2,
  Eye,
  ArrowUpDown,
  X,
} from "lucide-react";
import Link from "@/components/mobile/MobileNavigation";
import Loading from "@/components/common/Loading";
import { getImageUrl } from "@/services/tmdb";
import { useToast } from "@/components/ui/use-toast";

interface FavoriteActor {
  id: number;
  actor_id: number;
  name: string;
  profile_path: string;
  added_at: string;
}

function FavoriteActorsPage() {
  const { toast } = useToast();
  const { user, loading: authLoading, sessionError, retrySession } = useProtectedPage("/favorite-actors");
  const userId = user?.id;
  const {
    actors,
    isLoading: favoriteLoading,
    fetchFavoriteActors,
    removeFavoriteActor,
  } = useFavoriteStore();
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState<"recent" | "oldest" | "name">("recent");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [removingActorId, setRemovingActorId] = useState<number | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    setIsLoading(true);
    void fetchFavoriteActors().finally(() => {
      if (active) setIsLoading(false);
    });
    return () => { active = false; };
  }, [userId, fetchFavoriteActors]);

  if (sessionError) {
    return (
      <>
        <Header />
        <main className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-16 text-center">
          <p role="alert">{sessionError}</p>
          <Button onClick={() => void retrySession()}>Try Again</Button>
        </main>
      </>
    );
  }
  if (isLoading || authLoading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-gradient-to-br from-gray-900 via-slate-900 to-black">
        <Loading message="Loading favorite actors..." />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredActors = actors.filter((actor) =>
    actor.name.toLowerCase().includes(normalizedSearch)
  );

  const sortedActors = [...filteredActors].sort((a, b) => {
    if (sortBy === "recent") {
      return new Date(b.added_at).getTime() - new Date(a.added_at).getTime();
    }
    if (sortBy === "oldest") {
      return new Date(a.added_at).getTime() - new Date(b.added_at).getTime();
    }
    return a.name.localeCompare(b.name);
  });

  const handleRemoveActor = async (actor: FavoriteActor) => {
    try {
      setRemovingActorId(actor.actor_id);
      const success = await removeFavoriteActor(actor.actor_id);
      if (!success) {
        throw new Error("Failed to remove actor");
      }

      toast({
        title: "Removed from favorites",
        description: `${actor.name} has been removed from your favorite actors.`,
      });
    } catch (error) {
      toast({
        title: "Could not remove actor",
        description: "Please try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setRemovingActorId(null);
    }
  };

  return (
    <>
      <Header />
      <div className="min-h-screen bg-gradient-to-br from-bg-main via-bg-main to-bg-card">
        <div className="container mx-auto px-4 py-8">
          {/* Hero Section */}
          <div className="relative mb-12">
            <div className="absolute inset-0 bg-gradient-accent opacity-10 rounded-3xl blur-3xl"></div>
            <Card className="relative bg-gradient-card border-border/50 backdrop-blur-sm">
              <CardContent className="p-8">
                <div className="flex items-center gap-4 mb-4">
                  <div className="p-3 bg-cinehub-accent/20 rounded-xl">
                    <Heart className="w-8 h-8 text-cinehub-accent" />
                  </div>
                  <div>
                    <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">
                      Favorite Actors
                    </h1>
                    <p className="text-text-sub text-lg">
                      Your personal collection of beloved performers
                    </p>
                  </div>
                </div>

                {!isLoading && (
                  <div className="flex items-center gap-6 mt-6">
                    <div className="flex items-center gap-2">
                      <Users className="w-5 h-5 text-cinehub-accent" />
                      <span className="text-white font-medium">
                        {actors.length}{" "}
                        {actors.length === 1 ? "Actor" : "Actors"}
                      </span>
                    </div>
                    <Badge
                      variant="secondary"
                      className="bg-cinehub-accent/20 text-cinehub-accent border-cinehub-accent/30"
                    >
                      <Star className="w-4 h-4 mr-1" />
                      Curated Collection
                    </Badge>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Controls */}
          {!isLoading && actors.length > 0 && (
            <div className="mb-8 space-y-4 rounded-2xl border border-border/50 bg-bg-card/50 p-4 backdrop-blur-sm">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative w-full lg:max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cinehub-accent" />
                  <input
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search favorite actors..."
                    className="h-11 w-full rounded-xl border border-border/60 bg-bg-main/70 pl-10 pr-10 text-sm text-white outline-none transition-colors placeholder:text-text-sub hover:border-cinehub-accent/40 focus:border-cinehub-accent focus:ring-2 focus:ring-cinehub-accent/20"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-text-sub transition-colors hover:bg-cinehub-accent/10 hover:text-cinehub-accent"
                      aria-label="Clear search"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant={sortBy === "recent" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSortBy("recent")}
                      className={`${
                        sortBy === "recent"
                          ? "bg-cinehub-accent text-slate-950 hover:bg-cinehub-accent/90"
                          : "bg-bg-card/50 text-white hover:bg-bg-card hover:text-cinehub-accent"
                      } border-cinehub-accent/30 cursor-pointer transition-colors max-sm:min-h-11`}
                    >
                      <Calendar className="w-4 h-4 mr-2" />
                      Recent
                    </Button>
                    <Button
                      variant={sortBy === "oldest" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSortBy("oldest")}
                      className={`${
                        sortBy === "oldest"
                          ? "bg-cinehub-accent text-slate-950 hover:bg-cinehub-accent/90"
                          : "bg-bg-card/50 text-white hover:bg-bg-card hover:text-cinehub-accent"
                      } border-cinehub-accent/30 cursor-pointer transition-colors max-sm:min-h-11`}
                    >
                      <ArrowUpDown className="w-4 h-4 mr-2" />
                      Oldest
                    </Button>
                    <Button
                      variant={sortBy === "name" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSortBy("name")}
                      className={`${
                        sortBy === "name"
                          ? "bg-cinehub-accent text-slate-950 hover:bg-cinehub-accent/90"
                          : "bg-bg-card/50 text-white hover:bg-bg-card hover:text-cinehub-accent"
                      } border-cinehub-accent/30 cursor-pointer transition-colors max-sm:min-h-11`}
                    >
                      <Filter className="w-4 h-4 mr-2" />
                      A-Z
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant={viewMode === "grid" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setViewMode("grid")}
                      className={`${
                        viewMode === "grid"
                          ? "bg-cinehub-accent text-slate-950 hover:bg-cinehub-accent/90"
                          : "bg-bg-card/50 text-white hover:bg-bg-card hover:text-cinehub-accent"
                      } border-cinehub-accent/30 cursor-pointer transition-colors max-sm:min-h-11 max-sm:min-w-11`}
                      aria-label="Show favorite actors as grid"
                      title="Grid view"
                    >
                      <Grid3X3 className="w-4 h-4" />
                    </Button>
                    <Button
                      variant={viewMode === "list" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setViewMode("list")}
                      className={`${
                        viewMode === "list"
                          ? "bg-cinehub-accent text-slate-950 hover:bg-cinehub-accent/90"
                          : "bg-bg-card/50 text-white hover:bg-bg-card hover:text-cinehub-accent"
                      } border-cinehub-accent/30 cursor-pointer transition-colors max-sm:min-h-11 max-sm:min-w-11`}
                      aria-label="Show favorite actors as list"
                      title="List view"
                    >
                      <List className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-sm text-text-sub">
                <span>
                  Showing{" "}
                  <span className="font-semibold text-white">
                    {sortedActors.length}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-white">
                    {actors.length}
                  </span>{" "}
                  actors
                </span>
                {favoriteLoading && (
                  <span className="rounded-full border border-cinehub-accent/30 bg-cinehub-accent/10 px-2 py-1 text-xs text-cinehub-accent">
                    Syncing...
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Content */}
          {actors.length === 0 ? (
            <Card className="bg-gradient-card border-border/50">
              <CardContent className="p-16 text-center">
                <div className="space-y-6">
                  <div className="p-6 bg-cinehub-accent/10 rounded-full w-fit mx-auto">
                    <Heart className="w-12 h-12 text-cinehub-accent" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-2xl font-semibold text-white">
                      No Favorite Actors Yet
                    </h3>
                    <p className="text-text-sub text-lg max-w-md mx-auto">
                      Start building your collection by adding actors you love
                      to your favorites
                    </p>
                  </div>
                  <Button
                    asChild
                    variant="default"
                    className="bg-cinehub-accent hover:bg-cinehub-accent/90 text-white font-medium cursor-pointer transition-colors"
                  >
                    <Link href="/search">
                      <Search className="mr-2 h-4 w-4" />
                      Discover Actors
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : sortedActors.length === 0 ? (
            <Card className="bg-gradient-card border-border/50">
              <CardContent className="p-12 text-center">
                <div className="space-y-4">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-cinehub-accent/10">
                    <Search className="h-7 w-7 text-cinehub-accent" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-white">
                      No actors match your search
                    </h3>
                    <p className="mt-2 text-text-sub">
                      Try another name or clear the search to see your full
                      collection.
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="bg-cinehub-accent text-white hover:bg-cinehub-accent/90"
                  >
                    Clear Search
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-6"
                  : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
              }
            >
              {sortedActors.map((actor: FavoriteActor, index) => (
                <div
                  key={actor.id}
                  className="group transform transition-all duration-300 ease-out hover:scale-105"
                  style={{
                    animationName: "fadeInUp",
                    animationDuration: "0.6s",
                    animationTimingFunction: "ease-out",
                    animationFillMode: "forwards",
                    animationDelay: `${index * 50}ms`,
                  }}
                >
                  {viewMode === "grid" ? (
                    <div className="relative">
                      <ActorCard
                        actor={{
                          id: actor.actor_id,
                          name: actor.name,
                          profile_path: actor.profile_path,
                        }}
                      />
                      <div className="mt-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <Badge
                            variant="outline"
                            className="text-xs bg-cinehub-accent/10 border-cinehub-accent/30 text-cinehub-accent"
                          >
                            Added{" "}
                            {new Date(actor.added_at).toLocaleDateString()}
                          </Badge>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={removingActorId === actor.actor_id}
                            onClick={() => handleRemoveActor(actor)}
                            className="size-11 shrink-0 rounded-lg text-red-300 sm:size-8 hover:bg-red-500/10 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-50"
                            aria-label={`Remove ${actor.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <Card className="bg-gradient-card border-border/50 hover:border-cinehub-accent/50 transition-all duration-300">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-4">
                          <Link
                            href={`/actor/${actor.actor_id}`}
                            className="relative h-24 w-16 flex-shrink-0 overflow-hidden rounded-lg border border-border/50 bg-bg-main"
                            aria-label={`View ${actor.name}`}
                          >
                            {actor.profile_path ? (
                              <Image
                                src={getImageUrl(actor.profile_path, "w500")}
                                alt={actor.name}
                                fill
                                sizes="64px"
                                className="object-cover transition-transform duration-300 hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center">
                                <Users className="h-7 w-7 text-text-sub" />
                              </div>
                            )}
                          </Link>
                          <div className="min-w-0 flex-1">
                            <Link href={`/actor/${actor.actor_id}`}>
                              <h3 className="truncate font-semibold text-white transition-colors hover:text-cinehub-accent">
                                {actor.name}
                              </h3>
                            </Link>
                            <p className="text-text-sub text-sm mt-1">
                              Added on{" "}
                              {new Date(actor.added_at).toLocaleDateString()}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="h-9 border-cinehub-accent/30 bg-cinehub-accent/10 text-cinehub-accent hover:bg-cinehub-accent hover:text-slate-950"
                              >
                                <Link href={`/actor/${actor.actor_id}`}>
                                  <Eye className="mr-2 h-4 w-4" />
                                  View
                                </Link>
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={removingActorId === actor.actor_id}
                                onClick={() => handleRemoveActor(actor)}
                                className="h-9 border-red-400/30 text-red-200 hover:bg-red-500/15 hover:text-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Remove
                              </Button>
                            </div>
                          </div>
                          <Heart className="w-5 h-5 text-cinehub-accent fill-current" />
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default FavoriteActorsPage;
