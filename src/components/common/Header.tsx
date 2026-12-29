"use client";

import Link, { useAppRouter as useRouter, useMobileLayout } from "@/components/mobile/MobileNavigation";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  Menu,
  User,
  LogIn,
  Home,
  Compass,
  LogOut,
  Search,
  PanelLeft,
  Users,
  Activity,
  BookmarkPlus,
  History,
  Heart,
  ChevronRight,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { useProfileStore } from "@/store/profileStore";
import { currentReturnPath, loginHref } from "@/lib/login-return";
import { cn } from "@/lib/utils";
import { useHeaderStore } from "@/store/headerStore";
import { APP_VERSION } from "@/lib/app-info";
import { createHeroBackdropSampler } from "@/lib/hero-backdrop";
import { observeHeroBoundary } from "@/lib/hero-boundary";
import NotificationBell from "./NotificationBell";

interface HeaderProps {
  onSidebarChange?: (isOpen: boolean) => void;
  appearance?: "default" | "detail" | "home";
  transparent?: boolean;
  heroImage?: HTMLImageElement | null;
}

const accountMenuItemClass = "group min-h-11 gap-3 rounded-lg px-2.5 py-1.5 font-medium text-slate-200 hover:bg-slate-800/85 hover:text-white focus:bg-slate-800/85 focus:text-white";
const moderationMenuItem = { name: "Moderation", path: "/moderation", icon: ShieldCheck };

function AccountMenuLink({ item, pathname }: {
  item: { name: string; path: string; icon: LucideIcon };
  pathname: string;
}) {
  const active = pathname === item.path || pathname.startsWith(`${item.path}/`);
  return (
    <DropdownMenuItem asChild className={cn(accountMenuItemClass, active && "bg-teal-400/10 text-teal-100")}>
      <Link href={item.path} aria-current={active ? "page" : undefined}>
        <span className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg bg-slate-800/80 text-slate-300 transition-colors group-hover:bg-teal-400/10 group-hover:text-teal-200 group-focus:bg-teal-400/10 group-focus:text-teal-200",
          active && "bg-teal-400/15 text-teal-200",
        )}>
          <item.icon aria-hidden="true" className="size-4" />
        </span>
        <span className="flex-1">{item.name}</span>
        <ChevronRight aria-hidden="true" className="size-4 text-slate-500 opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100" />
      </Link>
    </DropdownMenuItem>
  );
}

const accountMenuItems = [
  { name: "Profile", path: "/profile", icon: User },
  { name: "Favorite Actors", path: "/favorite-actors", icon: Heart },
];

const Header = ({ onSidebarChange, appearance = "default", transparent = false, heroImage }: HeaderProps) => {
  const pathname = usePathname();
  const isHome = appearance === "home";
  const overHero = isHome && transparent;
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const header = headerRef.current;
    const layout = header?.parentElement;
    if (appearance !== "detail" || !header || !layout) return;

    const cleanup = observeHeroBoundary(layout, "[data-detail-menu]", (pastMenu) => {
      header.toggleAttribute("data-past-hero", pastMenu);
    });
    return () => {
      cleanup();
      header.removeAttribute("data-past-hero");
    };
  }, [appearance, pathname]);

  useEffect(() => {
    const header = headerRef.current;
    return () => {
      if (header) delete header.dataset.heroTone;
    };
  }, [overHero]);

  useEffect(() => {
    const header = headerRef.current;
    if (!overHero || !header) return;
    if (!heroImage) {
      delete header.dataset.heroTone;
      return;
    }

    let frame = 0;
    let lastWidth = 0;
    let lastHeight = 0;
    let sample: ReturnType<typeof createHeroBackdropSampler>;
    const update = () => {
      const backdrop = heroImage.getBoundingClientRect();
      if (!backdrop.width || !backdrop.height) return;
      if (backdrop.width !== lastWidth || backdrop.height !== lastHeight) {
        lastWidth = backdrop.width;
        lastHeight = backdrop.height;
        sample = createHeroBackdropSampler(heroImage, lastWidth, lastHeight);
      }
      const readTone = sample;
      if (!readTone) return;
      try {
        const navigation = header.querySelector('nav[aria-label="Main navigation"]');
        const navBounds = navigation?.getBoundingClientRect();
        const area = navBounds?.width ? navBounds : header.getBoundingClientRect();
        header.dataset.heroTone = readTone(area, backdrop);
      } catch {
        sample = undefined;
      }
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(heroImage);
    resize.observe(header);
    window.addEventListener("scroll", schedule, { passive: true });
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
    };
  }, [heroImage, overHero]);
  const {
    isMobileMenuOpen,
    isSidebarOpen,
    setIsMobileMenuOpen,
    closeMobileMenu,
  } = useHeaderStore();
  const { user, loading, sessionError, retrySession, logout } = useAuth();
  const profileUser = useProfileStore((state) => state.user);
  const authUser = user && {
    ...user,
    ...(profileUser && (profileUser.uid ?? profileUser.email) === (user.uid ?? user.email)
      ? { name: profileUser.name, avatar: profileUser.avatar || user.avatar }
      : {}),
  };
  const checkingSession = !authUser && loading;
  const canSignIn = !authUser && !loading && !sessionError;
  const router = useRouter();

  const navItems = [
    { name: "Home", path: "/home", icon: Home },
    { name: "Explore", path: "/explore", icon: Compass },
    { name: "Search", path: "/search", icon: Search },
    {
      name: "Watchlist",
      path: "/watchlist",
      icon: BookmarkPlus,
    },
    { name: "History", path: "/history", icon: History },
  ];

  const adminMenuItems = [
    {
      name: "Dashboard",
      path: "/admin/dashboard",
      icon: PanelLeft,
    },
    {
      name: "Users",
      path: "/admin/users",
      icon: Users,
    },
    {
      name: "Activity Logs",
      path: "/admin/activity-logs",
      icon: Activity,
    },
  ];

  const handleLogout = () => {
    closeMobileMenu();
    void logout();
  };

  const handleSignIn = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    closeMobileMenu();
    router.push(loginHref(currentReturnPath()));
  };

  // Get user initials for avatar fallback
  const getUserInitials = (name: string) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase())
      .join("")
      .slice(0, 2);
  };

  return (
    <>
      <header
        ref={headerRef}
        className={`sticky top-0 z-40 w-full border-b transition-all duration-300 ${
          appearance !== "default"
            ? `col-start-1 row-start-1 self-start ${
                appearance === "detail"
                  ? "border-transparent bg-transparent data-[past-hero]:border-border/70 data-[past-hero]:bg-bg-main/65 data-[past-hero]:backdrop-blur-sm motion-reduce:transition-none"
                  : transparent
                    ? "border-transparent bg-transparent"
                    : "border-border/70 bg-bg-main/65 backdrop-blur-sm"
              }`
            : "border-cinehub-accent/30 bg-gradient-to-r from-slate-900/95 via-cinehub-accent/20 to-slate-800/95 shadow-lg shadow-cinehub-accent/10 backdrop-blur-md"
        } ${
          isSidebarOpen ? "hidden" : "block"
        }`}
      >
        <div className="container mx-auto px-3 sm:px-4 lg:px-6 py-2.5 md:py-4">
          <div className="flex items-center justify-between">
            {/* Logo Section */}
            <div className="flex items-center space-x-3 md:space-x-4">
              <Link
                href="/home"
                className="flex min-h-11 items-center space-x-2 rounded-full pr-2 transition-opacity hover:opacity-90 md:space-x-3"
              >
                <div className="relative h-9 w-9 sm:h-10 sm:w-10 md:h-12 md:w-12 lg:h-14 lg:w-14">
                  <Image
                    src="/logo.png"
                    alt="CineHub Logo"
                    fill
                    sizes="(min-width: 1024px) 56px, (min-width: 768px) 48px, (min-width: 640px) 40px, 32px"
                    className="object-contain rounded-full"
                    priority
                  />
                </div>
                <div className="flex flex-col">
                  <span className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold leading-tight gradient-text">
                    CineHub
                  </span>
                  <span className={cn("text-[10px] leading-tight sm:text-xs md:text-sm text-muted-foreground", isHome && "font-bold", overHero && "home-header-ink")}>
                    Cinema Experience
                  </span>
                </div>
              </Link>
            </div>

            {/* Desktop Navigation */}
            <nav aria-label="Main navigation" className="hidden lg:flex items-center">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "nav-item flex min-h-11 items-center space-x-2 px-3 xl:px-4 py-2 mx-1 rounded-full text-sm font-medium transition-all duration-200",
                      isActive ? "bg-primary shadow-lg shadow-primary/25" : "hover:text-white hover:bg-slate-700/50",
                      isActive ? (isHome ? "text-primary-foreground" : "text-white") : "text-slate-300",
                      isHome && "font-bold",
                      overHero && "home-header-ink"
                    )}
                  >
                    <Icon size={20} />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Right Section */}
            <div className="flex items-center space-x-2 sm:space-x-3">
              {authUser ? (
                <>
                  {/* Notifications Button */}
                  <NotificationBell key={authUser.uid ?? authUser.email} />

                  {/* User Menu */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        aria-label={`Account: ${authUser.name || authUser.email}`}
                        className="hidden size-11 rounded-full p-0.5 transition-colors hover:bg-teal-400/10 focus-visible:ring-teal-300/60 data-[state=open]:bg-teal-400/15 sm:flex"
                      >
                        <Avatar className="size-9 border border-teal-300/25 md:size-10">
                          <AvatarImage
                            src={authUser.avatar}
                            alt={authUser.name || authUser.email || "User"}
                            className="object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                            {getUserInitials(
                              authUser.name || authUser.email || "User"
                            )}
                          </AvatarFallback>
                        </Avatar>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      sideOffset={12}
                      collisionPadding={12}
                      className="w-68 max-w-[calc(100vw-1.5rem)] rounded-2xl border-slate-700/80 bg-slate-950 p-1.5 text-slate-100 shadow-xl shadow-black/45 ring-1 ring-white/5"
                    >
                      <DropdownMenuLabel className="mb-1 flex min-h-16 items-center gap-3 rounded-xl border border-teal-300/10 bg-gradient-to-br from-teal-950/65 to-slate-900 px-3 py-2.5">
                        <Avatar className="size-10 shrink-0 border border-teal-300/25">
                          <AvatarImage
                            src={authUser.avatar}
                            alt=""
                            className="object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <AvatarFallback className="bg-teal-950 text-sm font-semibold text-teal-200">
                            {getUserInitials(authUser.name || authUser.email)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-semibold text-white">
                            {authUser.name || authUser.email}
                          </span>
                          {authUser.email && authUser.name && authUser.email.trim().toLowerCase() !== authUser.name.trim().toLowerCase() && (
                            <span className="truncate text-xs font-normal text-slate-400">
                              {authUser.email}
                            </span>
                          )}
                        </div>
                      </DropdownMenuLabel>
                      <DropdownMenuGroup aria-label="Account">
                        {accountMenuItems.map((item) => <AccountMenuLink key={item.path} item={item} pathname={pathname} />)}
                        {authUser.role === "moderator" && <AccountMenuLink item={moderationMenuItem} pathname={pathname} />}
                      </DropdownMenuGroup>
                      {authUser?.role === "admin" && (
                        <>
                          <DropdownMenuSeparator className="mx-2 my-1.5 bg-slate-800" />
                          <DropdownMenuGroup aria-label="Administration">
                            <DropdownMenuLabel className="px-2.5 py-1 text-xs font-medium text-slate-400">
                              Administration
                            </DropdownMenuLabel>
                            {adminMenuItems.map((item) => <AccountMenuLink key={item.path} item={item} pathname={pathname} />)}
                          </DropdownMenuGroup>
                        </>
                      )}
                      <DropdownMenuSeparator className="mx-2 my-1.5 bg-slate-800" />
                      <DropdownMenuItem
                        onSelect={handleLogout}
                        className={cn(accountMenuItemClass, "text-rose-300 hover:bg-rose-400/10 hover:text-rose-200 focus:bg-rose-400/10 focus:text-rose-200")}
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-rose-400/10 text-rose-300">
                          <LogOut aria-hidden="true" className="size-4" />
                        </span>
                        Logout
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              ) : canSignIn ? (
                <>
                  {/* Auth Buttons */}
                  <div className="hidden sm:flex items-center space-x-2">
                    <Button
                      variant="ghost"
                      asChild
                      className={cn("h-11 rounded-full px-4", isHome && "font-bold", overHero && "home-header-ink")}
                    >
                      <Link href={loginHref(pathname)} onClick={handleSignIn}>
                        <LogIn size={18} className="mr-2" />
                        Sign In
                      </Link>
                    </Button>
                    <Button asChild className={cn("h-11 rounded-full px-4", isHome && "font-bold", overHero && "home-header-ink home-header-accent")}>
                      <Link href="/register">
                        <User size={18} className="mr-2" />
                        Sign Up
                      </Link>
                    </Button>
                  </div>
                </>
              ) : checkingSession ? (
                <div role="status" aria-label="Checking your session" className="hidden size-9 animate-pulse rounded-full bg-slate-700/60 sm:block" />
              ) : (
                <Button variant="ghost" className={cn("hidden min-h-11 sm:inline-flex", isHome && "font-bold")} onClick={() => void retrySession()}>
                  Try Again
                </Button>
              )}

              {/* Mobile Menu */}
              <Sheet open={isMobileMenuOpen} onOpenChange={(open) => {
                setIsMobileMenuOpen(open);
                if (!open) onSidebarChange?.(false);
              }}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="lg:hidden h-11 w-11 rounded-full hover:bg-slate-700/50 text-slate-300 hover:text-white relative"
                    aria-label="Open navigation menu"
                  >
                    <Menu size={22} />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="right"
                  className="w-[min(92vw,400px)] p-0 bg-slate-900 border-slate-700"
                >
                  <SheetHeader className="sr-only">
                    <SheetTitle>Navigation Menu</SheetTitle>
                    <SheetDescription>Browse CineHub and access your account.</SheetDescription>
                  </SheetHeader>
                  <div className="flex flex-col h-full">
                    {/* Header - Replaced with User Info */}
                    <div className="p-4 border-b border-slate-700/50">
                      {authUser ? (
                        <div className="flex items-center space-x-3">
                          <Avatar className="h-12 w-12">
                            <AvatarImage
                              src={authUser.avatar}
                              alt={authUser.name || authUser.email || "User"}
                              referrerPolicy="no-referrer"
                            />
                            <AvatarFallback className="bg-primary/10 text-primary">
                              {getUserInitials(
                                authUser.name || authUser.email || "User"
                              )}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">
                              {authUser.name || authUser.email}
                            </p>
                            {authUser.email && authUser.name && (
                              <p className="text-xs text-slate-400 truncate">
                                {authUser.email}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : canSignIn ? (
                        <div className="flex items-center space-x-3">
                          <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                            <User className="h-6 w-6 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">Guest User</p>
                            <p className="text-xs text-slate-400">
                              Sign in to access more features
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-slate-300" role="status">
                          {checkingSession ? "Checking your session…" : sessionError}
                        </p>
                      )}
                    </div>

                    {/* Navigation */}
                    <div className="flex-1 overflow-y-auto p-4">
                      <nav aria-label="Mobile navigation" className="space-y-2">
                        {navItems.map((item) => {
                          const Icon = item.icon;
                          const isActive = pathname === item.path;
                          return (
                            <Link
                              key={item.path}
                              href={item.path}
                              onClick={closeMobileMenu}
                              aria-current={isActive ? "page" : undefined}
                              className={`flex min-h-12 items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                                isActive
                                  ? "text-white bg-primary shadow-lg shadow-primary/25"
                                  : "text-slate-300 hover:text-white hover:bg-slate-700/50"
                              }`}
                            >
                              <Icon size={20} className="flex-shrink-0" />
                              <span>{item.name}</span>
                            </Link>
                          );
                        })}
                      </nav>

                      <Separator className="my-4 bg-slate-700" />

                      {/* User Section */}
                      {authUser ? (
                        <div className="space-y-2">
                          <Link
                            href="/profile"
                            onClick={closeMobileMenu}
                            className="flex min-h-12 items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-700/50"
                          >
                            <User size={20} className="flex-shrink-0" />
                            <span>Profile</span>
                          </Link>

                          <Link
                            href="/favorite-actors"
                            onClick={closeMobileMenu}
                            className="flex min-h-12 items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-700/50"
                          >
                            <Heart size={20} className="flex-shrink-0" />
                            <span>Favorite Actors</span>
                          </Link>
                        </div>
                      ) : canSignIn ? (
                        <div className="space-y-2">
                          <Link
                            href={loginHref(pathname)}
                            onClick={handleSignIn}
                            className="flex min-h-12 items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-700/50"
                          >
                            <LogIn size={20} className="flex-shrink-0" />
                            <span>Login</span>
                          </Link>
                          <Link
                            href="/register"
                            onClick={closeMobileMenu}
                            className="flex min-h-12 items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-700/50"
                          >
                            <User size={20} className="flex-shrink-0" />
                            <span>Register</span>
                          </Link>
                        </div>
                      ) : sessionError && (
                        <Button variant="outline" className="min-h-11" onClick={() => void retrySession()}>
                          Try Again
                        </Button>
                      )}

                      {authUser?.role === "moderator" && (
                        <Link href={moderationMenuItem.path} onClick={closeMobileMenu} className="flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-300 hover:bg-slate-700/50 hover:text-white">
                          <ShieldCheck aria-hidden="true" size={20} className="shrink-0" />{moderationMenuItem.name}
                        </Link>
                      )}
                      {authUser?.role === "admin" && (
                        <div className="space-y-2">
                          {adminMenuItems.map((item) => (
                            <Link
                              key={item.path}
                              href={item.path}
                              onClick={closeMobileMenu}
                              className="flex min-h-12 items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-700/50"
                            >
                              <item.icon size={20} className="flex-shrink-0" />
                              <span>{item.name}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Footer with Logout and Version */}
                    <div className="mt-auto border-t border-slate-700/50 bg-slate-800/50">
                      {authUser && (
                        <Button
                          variant="ghost"
                          onClick={handleLogout}
                          className="w-full min-h-12 flex items-center space-x-3 px-4 py-3 rounded-none text-sm font-medium text-red-500 hover:text-red-600 hover:bg-red-500/10 justify-start"
                        >
                          <LogOut size={20} className="flex-shrink-0" />
                          <span>Logout</span>
                        </Button>
                      )}
                      <div className="px-4 py-3 text-center">
                        <p className="text-xs text-slate-400">
                          CineHub v{APP_VERSION}
                        </p>
                      </div>
                    </div>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </header>
    </>
  );
};

export default function AppHeader(props: HeaderProps) {
  return useMobileLayout() ? null : <Header {...props} />;
}
