import { ChevronRight } from "lucide-react";
import Link from "@/components/mobile/MobileNavigation";
import { MobilePageHeading } from "@/components/mobile/MobileCollection";
import { adminNavigation } from "@/components/admin/admin-navigation";

export default function MobileAdminPage() {
  return (
    <div className="cine-mobile-admin-index">
      <MobilePageHeading title="Admin workspace" />
      {adminNavigation.map(({ label, links }) => (
        <section key={label} className="cine-mobile-section">
          <div className="cine-mobile-section-heading"><h2>{label}</h2></div>
          <div className="cine-mobile-list">
            {links.map(({ label, href, icon: Icon }) => (
              <Link key={href} href={href} className="cine-mobile-row">
                <Icon size={19} aria-hidden="true" /><span>{label}</span><ChevronRight size={16} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
