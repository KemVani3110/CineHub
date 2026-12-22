"use client";

import NextLink from "next/link";
import Link from "@/components/mobile/MobileNavigation";
import { ChevronRight, CircleHelp, KeyRound, LogIn, LogOut, Mail, Monitor, Newspaper, Settings, ShieldCheck, UserRound, UserRoundPlus, type LucideIcon } from "lucide-react";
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
    <main className="cine-mobile-page cine-mobile-hub">
      <MobilePageHeading title="Account" />
      {loading ? <MobileSkeleton variant="panel" label="Checking your session" /> : <section className="cine-mobile-account" aria-label="Session">
        <span className="cine-mobile-hub-icon"><UserRound size={24} aria-hidden="true" /></span>
        <div className="cine-mobile-account-identity">
          <strong>{user?.name || "CineHub account"}</strong>
          <p>{user?.email ?? "Sign in to sync your library and watch history."}</p>
        </div>
        {!user && (
          <div className="cine-mobile-account-actions">
            <Link href="/login?next=%2Fmobile%2Faccount" className="cine-mobile-primary"><LogIn size={17} aria-hidden="true" /> Sign in</Link>
            <Link href="/register?next=%2Fmobile%2Faccount" className="cine-mobile-primary cine-mobile-account-secondary"><UserRoundPlus size={17} aria-hidden="true" /> Create account</Link>
          </div>
        )}
      </section>}
      {sessionError && (
        <p role="alert" className="cine-mobile-status">{sessionError}{" "}<button type="button" onClick={() => void retrySession()}>Retry</button></p>
      )}
      {(user || !loading) && (
        <section className="cine-mobile-section" aria-labelledby="mobile-account-access">
          <h2 id="mobile-account-access">Account settings</h2>
          <div className="cine-mobile-list">
            {user ? <AccountLink href="/profile" title="Profile & settings" icon={Settings} />
              : <AccountLink href="/forgot-password" title="Reset password" icon={KeyRound} />}
            {user?.role === "admin" && <AccountLink href="/admin" title="Admin workspace" icon={ShieldCheck} />}
            {user && ["admin", "moderator"].includes(user.role) && <AccountLink href="/moderation" title="Moderation" icon={ShieldCheck} />}
            {user && <button className="cine-mobile-row cine-mobile-account-signout" type="button" onClick={() => void logout()}><LogOut size={19} aria-hidden="true" /><span>Sign out</span></button>}
          </div>
        </section>
      )}
      <section className="cine-mobile-section" aria-labelledby="mobile-account-app">
        <h2 id="mobile-account-app">App preferences</h2>
        <div className="cine-mobile-list">
          <InstallButton />
          <NextLink href="/home" className="cine-mobile-row"><Monitor size={19} aria-hidden="true" /><span>Open web version</span><ChevronRight size={16} aria-hidden="true" /></NextLink>
        </div>
      </section>
      <section className="cine-mobile-section" aria-labelledby="mobile-account-support">
        <h2 id="mobile-account-support">About & support</h2>
        <div className="cine-mobile-list">
          {info.map((item) => <AccountLink key={item.href} {...item} />)}
        </div>
      </section>
    </main>
  );
}

function AccountLink({ href, title, icon: Icon }: { href: string; title: string; icon: LucideIcon }) {
  return <Link href={href} className="cine-mobile-row"><Icon size={19} aria-hidden="true" /><span>{title}</span><ChevronRight size={16} aria-hidden="true" /></Link>;
}
