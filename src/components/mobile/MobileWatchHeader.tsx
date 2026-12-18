import { ArrowLeft, House } from "lucide-react";
import Link from "./MobileNavigation";

export default function MobileWatchHeader({ title, description, backHref }: {
  title: string;
  description?: string;
  backHref: string;
}) {
  return (
    <header className="cine-mobile-watch-header">
      <Link href={backHref} aria-label="Back to details" className="cine-mobile-icon">
        <ArrowLeft aria-hidden="true" size={21} />
      </Link>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-bold tracking-tight" title={title}>{title}</h1>
        {description && <p className="truncate text-xs text-text-sub" title={description}>{description}</p>}
      </div>
      <Link href="/mobile" aria-label="CineHub Home" className="cine-mobile-icon">
        <House aria-hidden="true" size={19} />
      </Link>
    </header>
  );
}
