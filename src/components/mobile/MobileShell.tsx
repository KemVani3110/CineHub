"use client";

import { ArrowLeft, Compass, House, LibraryBig, Search, UserRound } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import Link, { MobileNavigation } from "@/components/mobile/MobileNavigation";
import NotificationBell from "@/components/common/NotificationBell";
import { useAuthStore } from "@/store/authStore";
import { InstallButton, MobileInstall } from "./MobileInstall";

const tabs = [
  { href: "/mobile", label: "Home", icon: House, sections: ["", "home"] },
  { href: "/mobile/explore", label: "Explore", icon: Compass, sections: ["explore", "movie", "tv", "actor"] },
  { href: "/mobile/search", label: "Search", icon: Search, sections: ["search"] },
  { href: "/mobile/library", label: "Library", icon: LibraryBig, sections: ["library", "watchlist", "history", "favorite-actors", "ratings"] },
  { href: "/mobile/account", label: "Account", icon: UserRound, sections: ["account", "profile", "login", "register", "forgot-password"] },
];

export default function MobileShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const routeSection = pathname.split("/")[2] ?? "";
  const section = pathname === "/mobile/profile/ratings" ? "ratings" : routeSection;
  const staff = section === "admin" || section === "moderation";
  const watching = section === "watch-movie" || section === "watch-tv";
  const showTabs = !staff && !watching;
  const back = section === "blog" && pathname.startsWith("/mobile/blog/") ? "/mobile/blog" :
    ["watchlist", "history", "favorite-actors", "ratings"].includes(section) ? "/mobile/library" :
    ["about", "blog", "contact", "press", "profile", "login", "register", "forgot-password"].includes(section) ? "/mobile/account" : null;

  return (
    <MobileNavigation.Provider value>
      <MobileInstall>
        <div className="cine-mobile" data-section={section} data-staff={staff} data-watching={watching} data-tabs={showTabs}>
          {showTabs && (
            <header className="cine-mobile-top">
              {back && <Link href={back} className="cine-mobile-icon" aria-label="Back"><ArrowLeft size={21} /></Link>}
              <Link href="/mobile" className="cine-mobile-brand">
                <Image src="/logo.png" height={32} width={32} alt="" />
                <span className="gradient-text">CineHub</span>
              </Link>
              <div className="ml-auto flex items-center gap-1">
                <InstallButton compact />
                {user && <NotificationBell />}
              </div>
            </header>
          )}
          <div className="cine-mobile-content">{children}</div>
          {showTabs && (
            <nav className="cine-mobile-tabs" aria-label="CineHub mobile navigation">
              {tabs.map(({ href, label, icon: Icon, sections }) => {
                const active = sections.includes(section);
                return (
                  <Link key={href} href={href} data-active={active} aria-current={active ? "page" : undefined}>
                    <span><Icon size={21} strokeWidth={active ? 2.5 : 1.8} aria-hidden="true" /></span>
                    {label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>
      </MobileInstall>
    </MobileNavigation.Provider>
  );
}
