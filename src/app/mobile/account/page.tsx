"use client";

import NextLink from "next/link";
import Link from "@/components/mobile/MobileNavigation";
import { ChevronRight, CircleHelp, KeyRound, LogIn, LogOut, Mail, Monitor, Newspaper, Settings, ShieldCheck, UserRound, UserRoundPlus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { MobilePageHeading } from "@/components/mobile/MobileCollection";
import { InstallButton } from "@/components/mobile/MobileInstall";
import { MobileSkeleton } from "@/components/mobile/MobileSkeleton";

const info = [
  { href: "/blog", title: "News & reviews", icon: Newspaper },
  { href: "/about", title: "About CineHub", icon: CircleHelp },
  { href: "/press", title: "Press", icon: Newspaper },
  { href: "/contact", title: "Contact", icon: Mail },
];

export default function MobileAccountPage() {
  const { user, loading, sessionError, retrySession, logout } = useAuth();
  return (
    <main className="cine-mobile-page">
      <MobilePageHeading title="Account" />
      {loading ? <MobileSkeleton variant="panel" label="Checking your session" /> : <section className="cine-mobile-account" aria-label="Session">
        <UserRound size={26} aria-hidden="true" />
        <div className="min-w-0">
          <strong>{user?.name || "CineHub account"}</strong>
          <p>{user?.email ?? "Sign in to sync your library and watch history."}</p>
        </div>
      </section>}
      {sessionError && (
        <p role="alert" className="cine-mobile-status">{sessionError}{" "}<button type="button" onClick={() => void retrySession()}>Retry</button></p>
      )}
      <nav className="cine-mobile-list" aria-label="Account and support">
        {user && <AccountLink href="/profile" title="Profile & settings" icon={Settings} />}
        {!user && !loading && (
          <>
            <AccountLink href="/login?next=%2Fmobile%2Faccount" title="Sign in" icon={LogIn} />
            <AccountLink href="/register?next=%2Fmobile%2Faccount" title="Create account" icon={UserRoundPlus} />
            <AccountLink href="/forgot-password" title="Reset password" icon={KeyRound} />
          </>
        )}
        {user?.role === "admin" && <AccountLink href="/admin" title="Admin workspace" icon={ShieldCheck} />}
        {user && ["admin", "moderator"].includes(user.role) && <AccountLink href="/moderation" title="Moderation" icon={ShieldCheck} />}
        <InstallButton />
        {info.map((item) => <AccountLink key={item.href} {...item} />)}
        <NextLink href="/home" className="cine-mobile-row"><Monitor size={19} aria-hidden="true" /><span>Open web version</span><ChevronRight size={16} aria-hidden="true" /></NextLink>
        {user && <button className="cine-mobile-row" type="button" onClick={() => void logout()}><LogOut size={19} aria-hidden="true" /><span>Sign out</span></button>}
      </nav>
    </main>
  );
}

function AccountLink({ href, title, icon: Icon }: { href: string; title: string; icon: typeof UserRound }) {
  return <Link href={href} className="cine-mobile-row"><Icon size={19} aria-hidden="true" /><span>{title}</span><ChevronRight size={16} aria-hidden="true" /></Link>;
}
