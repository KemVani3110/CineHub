"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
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
  ChevronRight,
  Clock3,
  Film,
  Heart,
  PlayCircle,
  Shield,
  SlidersHorizontal,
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
import { cn } from "@/lib/utils";
import { MobileSkeleton } from "@/components/mobile/MobileSkeleton";
import { ProfileRecentActivity, ProfileResume } from "@/components/profile/ProfileActivity";
import ProfileRecommendations from "@/components/profile/ProfileRecommendations";
import type { ProfileActivityEvent } from "@/lib/profile-activity";
import { getImageUrl } from "@/services/tmdb";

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
  recentActivity: ProfileActivityEvent[];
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

  if (!user) return mobile ? <MobileSkeleton variant="list" label="Loading profile" /> : <Loading message="Loading profile…" />;
  const profileWidth = mobile ? "mx-auto px-[var(--mobile-gutter)]" : "mx-auto w-full max-w-6xl px-4 sm:px-8";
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
      <div className={cn(profileWidth, mobile ? "pt-4" : "pt-6 sm:pt-8")}>
        {!mobile && (
          <Link href="/home" className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-text-sub hover:text-cinehub-accent sm:mb-4">
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to home
          </Link>
        )}
        <section aria-labelledby="profile-name" className="relative isolate overflow-hidden rounded-2xl border border-border bg-bg-card">
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-br from-cinehub-accent/16 via-bg-card to-bg-main" />
          <div aria-hidden="true" className="absolute -top-28 -right-12 -z-10 size-64 rounded-full border border-cinehub-accent/18 shadow-[0_0_0_22px_rgba(79,209,197,0.05),0_0_0_45px_rgba(79,209,197,0.03)]" />
          <div className={cn(
            "relative grid items-center gap-x-4 gap-y-3 p-4",
            mobile ? "grid-cols-[auto_minmax(0,1fr)]" : "grid-cols-[auto_minmax(0,1fr)] sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-6 sm:p-6",
          )}>
            <Avatar className={cn("shrink-0 border-2 border-cinehub-accent/30 bg-bg-main", mobile ? "size-16" : "size-16 sm:size-24")}>
              <AvatarImage src={user.avatar} alt="" className="object-cover" />
              <AvatarFallback className="bg-bg-main text-xl font-bold text-cinehub-accent">{getUserInitials(user.name || "User")}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 id="profile-name" className={cn("wrap-anywhere leading-tight font-bold tracking-tight text-white", mobile ? "text-xl" : "text-2xl sm:text-3xl lg:text-4xl")}>
                {user.name || "CineHub User"}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="min-w-0 wrap-anywhere text-sm text-text-sub">{user.email}</p>
                {user.role && user.role !== "user" && <Badge variant="outline" className="capitalize text-cinehub-accent">{user.role}</Badge>}
              </div>
            </div>
            <Button type="button" variant="outline"
              className={cn("h-11 justify-self-start", mobile ? "col-start-2 px-3 text-xs" : "col-start-2 sm:col-start-3 sm:row-start-1 sm:justify-self-end")}
              onClick={() => setIsAvatarDialogOpen(true)}>
              <Camera aria-hidden="true" /> Change avatar
            </Button>
          </div>
        </section>
      </div>

      <main className={cn(profileWidth, mobile ? "py-4" : "py-5 sm:py-7")}>
        <Tabs defaultValue="activity" className={mobile ? "gap-4" : "gap-6"}>
          <TabsList aria-label="Profile sections" className={cn("grid h-auto w-full grid-cols-3 gap-1 rounded-xl border border-border bg-bg-card p-1", !mobile && "max-w-xl")}>
            <TabsTrigger className="min-h-11 min-w-0 gap-1 px-1 text-xs sm:px-3 sm:text-sm" value="activity"><Activity aria-hidden="true" />Activity</TabsTrigger>
            <TabsTrigger className="min-h-11 min-w-0 gap-1 px-1 text-xs sm:px-3 sm:text-sm" value="picks"><SlidersHorizontal aria-hidden="true" />Picks</TabsTrigger>
            <TabsTrigger className="min-h-11 min-w-0 gap-1 px-1 text-xs sm:px-3 sm:text-sm" value="account"><UserRound aria-hidden="true" />Account</TabsTrigger>
          </TabsList>
          <TabsContent value="activity" className="space-y-4 sm:space-y-5">
            <ProfileResume />
            {stats.isError && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-slate-900 p-4">
                <p role="alert">Couldn’t load your viewing activity.</p>
                <Button variant="outline" onClick={() => void stats.refetch()}>Try Again</Button>
              </div>
            )}
            <section aria-label="Library shortcuts" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {engagementStats.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={cn("group min-w-0 rounded-2xl border border-border/70 bg-bg-card transition-colors hover:border-cinehub-accent/45 hover:bg-slate-900/75", mobile ? "p-3" : "p-5")}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--cinehub-accent)]/12">
                        <Icon className="h-5 w-5 text-[var(--cinehub-accent)]" />
                      </div>
                      <ChevronRight className="size-4 shrink-0 text-text-sub" aria-hidden="true" />
                    </div>
                    <p className={cn("font-bold text-white", mobile ? "mt-2 text-2xl" : "mt-4 text-3xl")}>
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
              <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
                <ProfileRecentActivity items={profileStats.recentActivity} />
                <div className="grid gap-4">
                  <section aria-labelledby="profile-stats-heading" className="rounded-2xl border border-border bg-bg-card/65 p-4 sm:p-5">
                    <h2 id="profile-stats-heading" className="flex items-center gap-2 font-bold text-white">
                      <TrendingUp size={20} className="text-cinehub-accent" aria-hidden="true" /> Viewing stats
                    </h2>
                    <dl className="mt-3 divide-y divide-border">
                      {insightStats.map(({ label, value, detail, icon: Icon }) => (
                        <div key={label} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-2 py-2.5">
                          <span aria-hidden="true" className="row-span-2 grid size-8 place-items-center rounded-lg bg-cinehub-accent/10 text-cinehub-accent"><Icon size={16} /></span>
                          <dt className="min-w-0 text-sm text-text-sub">{label}</dt>
                          <dd className="text-right text-sm font-bold text-white">{value}</dd>
                          <dd className="col-span-2 col-start-2 text-xs text-text-sub">{detail}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                  <section aria-labelledby="profile-actors-heading" className="rounded-2xl border border-border bg-bg-card/65 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-x-2">
                      <h2 id="profile-actors-heading" className="flex items-center gap-2 font-bold text-white"><Heart size={20} className="text-cinehub-accent" aria-hidden="true" /> Favorite actors</h2>
                      <Link href="/favorite-actors" className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-cinehub-accent">View all <ChevronRight size={14} aria-hidden="true" /></Link>
                    </div>
                    {profileStats.favoriteActorPreview.length ? (
                      <ul className="divide-y divide-border">
                        {profileStats.favoriteActorPreview.map((actor) => (
                          <li key={actor.actorId}>
                            <Link href={`/actor/${actor.actorId}`} className="flex min-h-12 items-center gap-2 rounded-md py-1.5 text-sm font-semibold text-white hover:text-cinehub-accent">
                              <span className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-bg-main text-cinehub-accent">
                                {actor.profilePath ? <Image src={getImageUrl(actor.profilePath, "w300")} alt="" fill sizes="32px" className="object-cover" /> : <UserRound size={15} aria-hidden="true" />}
                              </span>
                              <span className="min-w-0 wrap-anywhere">{actor.name}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="text-sm text-text-sub">No favorite actors yet.</p>}
                  </section>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="picks">
            {userId && <ProfileRecommendations key={userId} owner={userId} uid={authUser?.uid} />}
          </TabsContent>

          <TabsContent value="account" className="space-y-5">
            <dl className={cn("divide-y divide-border overflow-hidden rounded-2xl border border-border bg-bg-card", !mobile && "sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0")}>
              {accountStats.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className={cn("grid min-w-0 grid-cols-[2.25rem_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5", mobile ? "px-3 py-2.5" : "p-4 sm:p-5")}
                  >
                    <div aria-hidden="true" className="row-span-2 grid size-9 place-items-center rounded-lg bg-cinehub-accent/10">
                      <Icon className={cn(mobile ? "size-4" : "size-5", item.tone)} />
                    </div>
                    <dt className="text-xs text-text-sub">
                      {item.label}
                    </dt>
                    <dd className="wrap-anywhere text-sm font-semibold text-white">
                      {item.value}
                    </dd>
                  </div>
                );
              })}
            </dl>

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
