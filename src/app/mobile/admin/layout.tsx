import { ArrowLeft, LayoutGrid } from "lucide-react";
import Link from "@/components/mobile/MobileNavigation";
import { requireAdminPageSession } from "@/lib/admin-page-session";

export default async function MobileAdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPageSession();

  return (
    <>
      <header className="cine-mobile-top cine-mobile-staff-top">
        <Link href="/mobile/account" className="cine-mobile-icon" aria-label="Back to account">
          <ArrowLeft size={21} aria-hidden="true" />
        </Link>
        <Link href="/mobile/admin" className="cine-mobile-brand">CineHub Admin</Link>
        <Link href="/mobile/admin" className="cine-mobile-icon ml-auto" aria-label="Admin tools">
          <LayoutGrid size={20} aria-hidden="true" />
        </Link>
      </header>
      <main className="cine-mobile-admin-content">{children}</main>
    </>
  );
}
