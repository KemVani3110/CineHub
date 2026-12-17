"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Activity,
  BookOpen,
  CalendarDays,
  Camera,
  Clock3,
  Film,
  Heart,
  Mail,
  PlayCircle,
  Shield,
  Star,
  TrendingUp,
  Tv,
  UserRound,
} from "lucide-react";
import Link, { useMobileLayout } from "@/components/mobile/MobileNavigation";
import { useProfileStore } from "@/store/profileStore";
import Loading from "@/components/common/Loading";
import { useProtectedPage } from "@/hooks/useAuth";
import Header from "@/components/common/Header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Settings from "@/components/profile/Settings";
import { AuthProvider } from "@/types/auth";
import { authenticatedFetch } from "@/lib/firebase-auth-api";

interface ProfileStats {
  watched: number;
  watchlist: number;
  ratings: number;
  reviews: number;
  favoriteActors: number;
  averageRating: number;
  mediaMix: {
    watchedMovies: number;
    watchedTV: number;
    watchlistMovies: number;
    watchlistTV: number;
  };
  favoriteActorPreview: Array<{
    actorId: number;
    name: string;
    profilePath: string;
    addedAt: string;
  }>;
  recentActivity: Array<{
    id: string;
    type: string;
    title: string;
    mediaType: string;
    date: string;
  }>;
}

function formatProfileDate(value?: string, includeTime = false) {
  if (!value) return "Unavailable";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unavailable";

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: includeTime ? "short" : undefined,
  }).format(date);
}

function getProviderLabel(provider?: string) {
  if (provider === AuthProvider.GOOGLE) return "Google";
  if (provider === AuthProvider.FACEBOOK) return "Facebook";
  return "Email";
}

export default function ProfilePage() {
  const mobile = useMobileLayout();
  const { toast } = useToast();
  const { user: authUser, sessionError, retrySession } = useProtectedPage("/profile");
  const {
    user: profileUser,
    isAvatarDialogOpen,
    availableAvatars,
    setIsAvatarDialogOpen,
    updateAvatar,
    fetchAvatars,
    fetchUserData,
  } = useProfileStore();
  const userId = authUser?.uid ?? authUser?.email;
  const profileUserId = profileUser?.uid ?? profileUser?.email;
  const user = profileUserId === userId ? profileUser ?? authUser : authUser;
  const [profileLoadError, setProfileLoadError] = useState(false);

  async function retryProfile() {
    setProfileLoadError(false);
    try {
      await fetchUserData();
    } catch {
      setProfileLoadError(true);
    }
  }

  useEffect(() => {
    if (!userId || profileUserId === userId) return;
    let active = true;
    setProfileLoadError(false);
    void fetchUserData().catch(() => {
      if (active) setProfileLoadError(true);
    });
    return () => { active = false; };
  }, [fetchUserData, profileUserId, userId]);

  const stats = useQuery<ProfileStats>({
    queryKey: ["profile-stats", userId],
    enabled: Boolean(userId),
    refetchOnMount: "always",
    queryFn: async ({ signal }) => {
      const response = await authenticatedFetch("/api/profile/stats", { cache: "no-store", signal }, authUser?.uid);
      if (!response.ok) throw new Error("Couldn’t load your viewing activity.");
      return response.json();
    },
  });
  const { isPending: statsLoading } = stats;
  const profileStats = stats.data ?? {
    watched: 0,
    watchlist: 0,
    ratings: 0,
    reviews: 0,
    favoriteActors: 0,
    averageRating: 0,
    mediaMix: {
      watchedMovies: 0,
      watchedTV: 0,
      watchlistMovies: 0,
      watchlistTV: 0,
    },
    favoriteActorPreview: [],
    recentActivity: [],
  };

  useEffect(() => {
    if (userId && isAvatarDialogOpen) void fetchAvatars();
  }, [fetchAvatars, isAvatarDialogOpen, userId]);

  const handleAvatarSelect = async (avatarPath: string) => {
    try {
      await updateAvatar(avatarPath);
      setIsAvatarDialogOpen(false);
      toast({
        title: "Success",
        description: "Avatar updated successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to update avatar",
        variant: "destructive",
      });
    }
  };

  const getUserInitials = (name: string) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase())
      .join("")
      .slice(0, 2);
  };

  if (sessionError) {
    return (
      <main className="mx-auto max-w-lg space-y-4 px-4 py-20 text-center">
        <p role="alert">{sessionError}</p>
        <Button onClick={retrySession}>Try Again</Button>
      </main>
    );
  }

  if (!user) return <Loading message="Loading profile…" />;
  const providerLabel = getProviderLabel(user.provider);
  const accountStats = [
    {
      label: "Member Since",
      value: formatProfileDate(user?.created_at),
      icon: CalendarDays,
      tone: "text-[var(--cinehub-accent)]",
    },
    {
      label: "Last Sign-In",
      value: formatProfileDate(authUser?.last_login_at, true),
      icon: Clock3,
      tone: "text-[var(--cinehub-accent)]",
    },
    {
      label: "Sign-In Method",
      value: providerLabel,
      icon: Shield,
      tone: "text-[var(--cinehub-accent)]",
    },
  ];
  const engagementStats = [
    {
      label: "History",
      value: profileStats.watched,
      icon: PlayCircle,
      href: "/history",
    },
    {
      label: "Watchlist",
      value: profileStats.watchlist,
      icon: BookOpen,
      href: "/watchlist",
    },
    {
      label: "Ratings",
      value: profileStats.ratings,
      icon: Star,
      href: "/profile/ratings",
    },
    {
      label: "Favorite Actors",
      value: profileStats.favoriteActors,
      icon: Heart,
      href: "/favorite-actors",
    },
  ];
  const insightStats = [
    {
      label: "Average Rating",
      value: profileStats.averageRating ? `${profileStats.averageRating}/5` : "No ratings yet",
      detail: `${profileStats.ratings} ${profileStats.ratings === 1 ? "rating" : "ratings"} · ${profileStats.reviews} ${profileStats.reviews === 1 ? "review" : "reviews"}`,
      icon: Star,
    },
    {
      label: "Titles Opened",
      value: `${profileStats.mediaMix.watchedMovies}M / ${profileStats.mediaMix.watchedTV}TV`,
      detail: "Movies and TV shows in Watch History",
      icon: Film,
    },
    {
      label: "Saved Titles",
      value: `${profileStats.mediaMix.watchlistMovies}M / ${profileStats.mediaMix.watchlistTV}TV`,
      detail: "Movies and TV shows on your Watchlist",
      icon: Tv,
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)]">
      <Header />
      <section className="border-b border-[var(--border)]/60 bg-[linear-gradient(135deg,rgba(20,184,166,0.18),rgba(15,23,42,0.96)_42%,rgba(248,113,113,0.12))]">
        <div className="container mx-auto px-4 py-3 sm:px-6 sm:py-5 lg:px-8">
          {!mobile && <div className="mb-3 flex flex-wrap sm:mb-8 items-center justify-between gap-4">
            <Button
              variant="ghost"
              className="min-h-11 cursor-pointer rounded-full border border-[var(--border)]/70 bg-slate-950/30 px-4 text-[var(--text-main)] hover:bg-slate-800/80"
              asChild
            >
              <Link href="/home">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to home
              </Link>
            </Button>

          </div>}

          <div className="mx-auto max-w-5xl">
            <Card className="overflow-hidden border-[var(--border)]/70 bg-slate-950/55 shadow-2xl backdrop-blur-xl">
              <CardContent className="p-5 sm:p-7">
                <div className="flex items-center gap-4 sm:gap-6">
                  <div className="relative w-fit shrink-0">
                    <Avatar className="size-16 border-2 sm:border-4 border-[var(--cinehub-accent)]/35 shadow-2xl sm:h-32 sm:w-32">
                      <AvatarImage
                        src={user?.avatar}
                        alt={user?.name || "User"}
                        className="object-cover"
                      />
                      <AvatarFallback className="bg-gradient-to-br from-[var(--cinehub-accent)]/25 to-[var(--cinehub-accent-hover)]/15 text-3xl font-bold text-[var(--cinehub-accent)]">
                        {getUserInitials(user?.name || "User")}
                      </AvatarFallback>
                    </Avatar>
                    <Button
                      type="button"
                      size="icon"
                      className="group absolute -bottom-2 -right-2 size-11 cursor-pointer rounded-full bg-transparent p-0 text-slate-950 shadow-none hover:bg-transparent sm:border-2 sm:border-slate-950 sm:bg-[var(--cinehub-accent)] sm:shadow-xl sm:hover:bg-[var(--cinehub-accent-hover)]"
                      onClick={() => setIsAvatarDialogOpen(true)}
                      aria-label="Change avatar"
                    >
                      <span className="grid size-7 place-items-center rounded-full border border-slate-950 bg-[var(--cinehub-accent)] shadow-md group-hover:bg-[var(--cinehub-accent-hover)] sm:contents">
                        <Camera className="size-3.5 sm:size-5" />
                      </span>
                    </Button>
                    <span className="absolute right-1 top-1 h-4 w-4 rounded-full border-2 border-slate-950 bg-emerald-400" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">
                        <h1 className="min-w-0 wrap-anywhere text-xl font-bold tracking-normal text-white sm:text-4xl">
                          {user?.name || "CineHub User"}
                        </h1>
                        <Badge variant="outline" className="h-8 border-[var(--cinehub-accent)]/40 bg-[var(--cinehub-accent)]/10 px-3 capitalize text-[var(--cinehub-accent)]">
                          {user?.role || "user"}
                        </Badge>
                      </div>
                      <div className="flex min-w-0 items-center gap-2 text-sm text-[var(--text-sub)] sm:text-base">
                        <Mail className="h-4 w-4 shrink-0 text-[var(--cinehub-accent)]" />
                        <span className="truncate">{user?.email}</span>
                      </div>
                    </div>

                  </div>
                </div>
              </CardContent>
            </Card>

          </div>
        </div>
      </section>

      <main className="container mx-auto px-4 py-4 sm:px-6 sm:py-8 lg:px-8">
        <Tabs defaultValue={mobile ? "account" : "activity"} className="gap-6">
          <TabsList aria-label="Profile sections" className="grid h-auto w-full max-w-sm grid-cols-2 sm:h-12">
            <TabsTrigger className="max-sm:min-h-11" value="activity">Viewing Activity</TabsTrigger>
            <TabsTrigger className="max-sm:min-h-11" value="account">Account</TabsTrigger>
          </TabsList>
          <TabsContent value="activity">
            {stats.isError && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-slate-900 p-4">
                <p role="alert">Couldn’t load your viewing activity.</p>
                <Button variant="outline" onClick={() => void stats.refetch()}>Try Again</Button>
              </div>
            )}
            <section className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {engagementStats.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="group rounded-2xl border border-[var(--border)]/70 bg-slate-950/45 p-5 transition-colors hover:border-[var(--cinehub-accent)]/45 hover:bg-slate-900/75"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--cinehub-accent)]/12">
                        <Icon className="h-5 w-5 text-[var(--cinehub-accent)]" />
                      </div>
                    </div>
                    <p className="mt-4 text-3xl font-bold text-white">
                      {statsLoading ? "…" : stats.data ? item.value : "—"}
                    </p>
                    <p className="mt-1 text-sm text-[var(--text-sub)]">
                      {item.label}
                    </p>
                  </Link>
                );
              })}
            </section>

            {stats.data && (
            <>
            <section className="mb-8 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
              <Card className="border-[var(--border)]/70 bg-slate-950/55 shadow-xl">
                <CardContent className="p-5 sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--cinehub-accent)]/12">
                      <TrendingUp className="h-5 w-5 text-[var(--cinehub-accent)]" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-white">Viewing Stats</h2>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    {insightStats.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.label}
                          className="rounded-2xl border border-[var(--border)]/60 bg-slate-900/45 p-4"
                        >
                          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950/70">
                            <Icon className="h-5 w-5 text-[var(--cinehub-accent)]" />
                          </div>
                          <p className="text-xs uppercase tracking-wider text-[var(--text-sub)]">
                            {item.label}
                          </p>
                          <p className="mt-2 text-lg font-bold text-white">{item.value}</p>
                          <p className="mt-1 text-xs leading-5 text-[var(--text-sub)]">
                            {item.detail}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card className="border-[var(--border)]/70 bg-slate-950/55 shadow-xl">
                <CardContent className="p-5 sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--cinehub-accent)]/12">
                      <Heart className="h-5 w-5 text-[var(--cinehub-accent)]" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-white">Favorite Actors</h2>
                    </div>
                  </div>

                  {profileStats.favoriteActorPreview.length ? (
                    <div className="space-y-3">
                      {profileStats.favoriteActorPreview.map((actor) => (
                        <Link
                          key={actor.actorId}
                          href={`/actor/${actor.actorId}`}
                          className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-[var(--border)]/60 bg-slate-900/45 p-3 transition-colors hover:border-[var(--cinehub-accent)]/40 hover:bg-slate-900/75"
                        >
                          <span className="truncate font-semibold text-white">{actor.name}</span>
                          <Badge variant="outline" className="border-[var(--cinehub-accent)]/35 text-[var(--cinehub-accent)]">
                            Xem
                          </Badge>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[var(--border)]/70 p-8 text-center text-sm text-[var(--text-sub)]">
                      No favorite actors yet.
                    </div>
                  )}
                </CardContent>
              </Card>
            </section>

            <section className="grid gap-5">
              <Card className="border-[var(--border)]/70 bg-slate-950/55 shadow-xl">
                <CardContent className="p-5 sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--cinehub-accent)]/12">
                      <Activity className="h-5 w-5 text-[var(--cinehub-accent)]" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-white">
                        Recent Activity
                      </h2>
                    </div>
                  </div>

                  {profileStats.recentActivity.length > 0 ? (
                    <div className="space-y-3">
                      {profileStats.recentActivity.map((item) => (
                        <div
                          key={item.type + ":" + item.id}
                          className="flex items-center gap-3 rounded-2xl border border-[var(--border)]/60 bg-slate-900/45 p-3"
                        >
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950/70">
                            {item.mediaType === "actor" ? (
                              <Heart className="h-4 w-4 text-[var(--cinehub-accent)]" />
                            ) : item.mediaType === "tv" ? (
                              <BookOpen className="h-4 w-4 text-[var(--cinehub-accent)]" />
                            ) : (
                              <PlayCircle className="h-4 w-4 text-[var(--cinehub-accent)]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-white">
                              {item.type} · {item.title}
                            </p>
                            <p className="text-xs text-[var(--text-sub)]">
                              {formatProfileDate(item.date)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[var(--border)]/70 p-8 text-center text-sm text-[var(--text-sub)]">
                      No viewing, watchlist, or rating activity yet.
                    </div>
                  )}
                </CardContent>
              </Card>

            </section>
            </>
            )}
          </TabsContent>

          <TabsContent value="account" className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              {accountStats.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-[var(--border)]/70 bg-slate-950/45 p-4 backdrop-blur-xl"
                  >
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/80">
                      <Icon className={`h-5 w-5 ${item.tone}`} />
                    </div>
                    <p className="text-xs uppercase tracking-wider text-[var(--text-sub)]">
                      {item.label}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white sm:text-base">
                      {item.value}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--cinehub-accent)]/12">
                <UserRound className="h-5 w-5 text-[var(--cinehub-accent)]" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">Profile settings</h2>
                <p className="text-sm text-[var(--text-sub)]">
                  Manage your public identity and account security.
                </p>
              </div>
            </div>

            {user?.provider === AuthProvider.LOCAL ? (
              profileUserId === userId ? <Settings /> : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-slate-900 p-4">
                  {profileLoadError ? (
                    <>
                      <p role="alert">Couldn’t load your account details.</p>
                      <Button variant="outline" onClick={() => void retryProfile()}>Try Again</Button>
                    </>
                  ) : <p role="status">Loading account details…</p>}
                </div>
              )
            ) : (
              <Card className="border-[var(--border)]/70 bg-slate-950/55 shadow-xl">
                <CardContent className="p-6 sm:p-8">
                  <div className="mx-auto max-w-2xl text-center">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--cinehub-accent)]/12">
                      <Shield className="h-6 w-6 text-[var(--cinehub-accent)]" />
                    </div>
                    <h3 className="text-xl font-semibold text-white">Managed by {providerLabel}</h3>
                    <p className="mt-2 text-sm leading-6 text-[var(--text-sub)]">
                      Profile editing and password changes are only available for email accounts.
                      This account signs in with {providerLabel}, so authentication details are managed by that provider.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </main>

      <Dialog open={isAvatarDialogOpen} onOpenChange={setIsAvatarDialogOpen}>
        <DialogContent className="border-[var(--border)]/70 max-h-[90dvh] overflow-y-auto bg-slate-950 text-white sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl">Choose your public avatar</DialogTitle>
          </DialogHeader>

          <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
            <div className="rounded-2xl border border-[var(--border)]/70 bg-slate-900/65 p-5">
              <p className="mb-4 text-sm font-medium text-[var(--text-sub)]">Current avatar</p>
              <Avatar className="mx-auto h-32 w-32 border-4 border-[var(--cinehub-accent)]/30">
                <AvatarImage src={user?.avatar} alt={user?.name || "User"} className="object-cover" />
                <AvatarFallback className="bg-[var(--cinehub-accent)]/15 text-3xl font-bold text-[var(--cinehub-accent)]">
                  {getUserInitials(user?.name || "User")}
                </AvatarFallback>
              </Avatar>
              <p className="mt-4 text-center text-sm font-semibold text-white">
                {user?.name || "CineHub User"}
              </p>
            </div>

            <div className="max-h-[65vh] overflow-y-auto pr-1">
              {availableAvatars.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {availableAvatars.map((avatar, index) => {
                    const isSelected = user?.avatar === avatar;
                    return (
                      <Button
                        key={avatar}
                        type="button"
                        variant="ghost"
                        className={`h-auto min-h-28 cursor-pointer rounded-2xl border p-3 transition-all hover:-translate-y-0.5 hover:bg-[var(--cinehub-accent)]/10 ${
                          isSelected
                            ? "border-[var(--cinehub-accent)] bg-[var(--cinehub-accent)]/12"
                            : "border-slate-800 bg-slate-900/55 hover:border-[var(--cinehub-accent)]/40"
                        }`}
                        onClick={() => handleAvatarSelect(avatar)}
                      >
                        <Avatar className="h-20 w-20 rounded-2xl">
                          <AvatarImage
                            src={avatar}
                            alt={`Avatar ${index + 1}`}
                            className="object-cover"
                          />
                          <AvatarFallback className="rounded-2xl bg-slate-800 text-slate-300">
                            {index + 1}
                          </AvatarFallback>
                        </Avatar>
                      </Button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center text-sm text-[var(--text-sub)]">
                  No avatars available yet
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
