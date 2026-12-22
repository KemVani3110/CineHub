"use client";

import { ArrowLeft, Compass, House, LibraryBig, Search, UserRound } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type CSSProperties } from "react";
import Link, { MobileNavigation } from "@/components/mobile/MobileNavigation";
import NotificationBell from "@/components/common/NotificationBell";
import { useAuthStore } from "@/store/authStore";
import { InstallButton, MobileInstall } from "./MobileInstall";

const tabs = [
  { href: "/mobile", label: "Home", icon: House, sections: ["", "home"] },
  { href: "/mobile/explore", label: "Explore", icon: Compass, sections: ["explore", "movie", "tv", "actor"] },
  { href: "/mobile/search", label: "Search", icon: Search, sections: ["search"] },
  { href: "/mobile/library", label: "Library", icon: LibraryBig, sections: ["library", "watchlist", "history", "favorite-actors", "ratings"] },
  { href: "/mobile/account", label: "Account", icon: UserRound, sections: ["account", "profile", "login", "register", "forgot-password", "about", "blog", "contact", "press"] },
];

export default function MobileShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const routeSection = pathname.split("/")[2] ?? "";
  const section = pathname === "/mobile/profile/ratings" ? "ratings" : routeSection;
  const activeTab = tabs.findIndex(({ sections }) => sections.includes(section));
  const headerRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const staff = section === "admin" || section === "moderation";
  const watching = section === "watch-movie" || section === "watch-tv";
  const showTabs = !staff && !watching;
  const back = section === "blog" && pathname.startsWith("/mobile/blog/") ? "/mobile/blog" :
    ["watchlist", "history", "favorite-actors", "ratings"].includes(section) ? "/mobile/library" :
    ["about", "blog", "contact", "press", "profile", "login", "register", "forgot-password"].includes(section) ? "/mobile/account" : null;

  useEffect(() => {
    const header = headerRef.current;
    const content = contentRef.current;
    if (section !== "" || !header || !content) return;

    const intersection = new IntersectionObserver(([entry]) => {
      header.toggleAttribute("data-past-hero", !entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
    });
    const findHero = () => {
      const hero = content.querySelector(".cine-mobile-hero");
      if (!hero) return false;
      intersection.observe(hero);
      return true;
    };

    // The route loading UI can mount before the Hero.
    const loading = new MutationObserver(() => {
      if (findHero()) loading.disconnect();
    });
    if (!findHero()) loading.observe(content, { childList: true, subtree: true });

    return () => {
      intersection.disconnect();
      loading.disconnect();
      header.removeAttribute("data-past-hero");
    };
  }, [section]);

  return (
    <MobileNavigation.Provider value>
      <MobileInstall>
        <div className="cine-mobile" data-section={section} data-staff={staff} data-watching={watching} data-tabs={showTabs}>
          {showTabs && (
            <header ref={headerRef} className="cine-mobile-top">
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
          <div ref={contentRef} className="cine-mobile-content">{children}</div>
          {showTabs && (
            <nav className="cine-mobile-tabs" aria-label="CineHub mobile navigation">
              <span
                className="cine-mobile-tab-indicator"
                aria-hidden="true"
                data-visible={activeTab >= 0}
                style={{ "--mobile-active-tab": Math.max(activeTab, 0) } as CSSProperties}
              />
              {tabs.map(({ href, label, icon: Icon }, index) => {
                const active = index === activeTab;
                return (
                  <Link key={href} href={href} aria-current={active ? "page" : undefined}>
                    <span className="cine-mobile-tab-icon"><Icon size={21} strokeWidth={2} aria-hidden="true" /></span>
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
