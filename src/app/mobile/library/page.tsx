"use client";

import Link from "@/components/mobile/MobileNavigation";
import { Bookmark, ChevronRight, History, Star, Users } from "lucide-react";
import { MobilePageHeading } from "@/components/mobile/MobileCollection";
import MobileContinueWatching from "@/components/mobile/MobileContinueWatching";

const links = [
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/history", label: "Watch history", icon: History },
  { href: "/profile/ratings", label: "Your ratings", icon: Star },
  { href: "/favorite-actors", label: "Favorite actors", icon: Users },
];

export default function MobileLibraryPage() {
  return (
    <main className="cine-mobile-page">
      <MobilePageHeading title="Your library" />
      <MobileContinueWatching />
      <nav className="cine-mobile-list" aria-label="Library">
        {links.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="cine-mobile-row">
            <Icon size={19} aria-hidden="true" /><span>{label}</span><ChevronRight size={16} aria-hidden="true" />
          </Link>
        ))}
      </nav>
    </main>
  );
}
