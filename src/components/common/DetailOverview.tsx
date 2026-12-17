import type { ReactNode } from "react";
import { Building2, Star, type LucideIcon } from "lucide-react";
import Link from "@/components/mobile/MobileNavigation";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { TMDBSpokenLanguage } from "@/types/tmdb";

type Stat = { label: string; value: string; caption?: string; icon: LucideIcon };
type Fact = { label: string; value: ReactNode };

const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});
const languageNames = new Intl.DisplayNames(["en"], { type: "language" });

export function overviewDate(value?: string) {
  if (!value) return "";
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? "" : dateFormat.format(timestamp);
}

export function overviewRuntime(minutes?: number) {
  if (!minutes || minutes < 1) return "";
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? `${hours}h` : "", remainder ? `${remainder}m` : ""].filter(Boolean).join(" ");
}

export function originalLanguage(code: string, spoken: TMDBSpokenLanguage[]) {
  const matched = spoken.find((item) => item.iso_639_1 === code);
  if (matched?.english_name || matched?.name) return matched.english_name || matched.name;
  return /^[a-z]{2,3}$/i.test(code) ? languageNames.of(code) ?? "" : "";
}

export function ratingStat(average: number, votes: number): Stat {
  return {
    label: "TMDB Rating",
    value: votes > 0 ? `${average.toFixed(1)} / 10` : "Unrated",
    caption: votes > 0 ? `${votes.toLocaleString("en-US")} ${votes === 1 ? "vote" : "votes"}` : undefined,
    icon: Star,
  };
}

export function DetailOverview({ synopsis, stats, children }: {
  synopsis: string;
  stats: Stat[];
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-7xl space-y-4 sm:space-y-5">
      <section aria-label="Synopsis" className="min-w-0 rounded-2xl border border-border bg-linear-to-br from-bg-card to-bg-main px-4 py-5 sm:px-6 sm:py-6 lg:px-7">
        <div className="border-l-2 border-cinehub-accent pl-3 sm:pl-4">
          <h2 className="text-xl font-bold text-text-main sm:text-2xl">Synopsis</h2>
          <p className="mt-3 max-w-[78ch] whitespace-pre-line break-words text-sm leading-7 text-text-sub sm:text-base sm:text-text-main/85">
            {synopsis?.trim() || "No synopsis available."}
          </p>
        </div>
      </section>
      <dl aria-label="Key facts" className="grid min-w-0 grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4 lg:gap-5">
        {stats.map(({ label, value, caption, icon: Icon }) => (
          <Card key={label} className="group relative isolate min-w-0 gap-1 overflow-hidden border-slate-700/50 bg-gradient-to-br from-slate-900/95 via-slate-800/80 to-slate-950/95 px-2 py-0 pb-3 pt-10 text-center transition-[border-color,box-shadow] duration-300 hover:border-cinehub-accent/45 hover:shadow-xl hover:shadow-cinehub-accent/10 sm:px-3 sm:pb-4 lg:rounded-2xl lg:px-4 lg:pb-6 lg:pt-17">
            <dt className="order-2 min-w-0 break-words text-xs font-medium leading-4 text-slate-400 transition-colors group-hover:text-slate-300 sm:text-sm">
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-cinehub-accent/8 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
              <span aria-hidden="true" className="absolute left-1/2 top-3 -translate-x-1/2 text-cinehub-accent lg:top-5">
                <span className="absolute inset-0 scale-150 rounded-full bg-cinehub-accent/15 opacity-0 blur-xl transition-opacity duration-500 group-hover:opacity-100" />
                <Icon className={cn("relative size-5 lg:size-9", Icon === Star && "fill-current")} />
              </span>
              {label}
            </dt>
            <dd className="order-1 break-words text-base font-bold leading-tight tabular-nums text-white transition-colors group-hover:text-cinehub-accent sm:text-xl lg:text-2xl xl:text-3xl">{value || "Unknown"}</dd>
            {caption && <dd className="order-3 break-words text-[11px] leading-4 text-slate-400 transition-colors group-hover:text-slate-300 sm:text-xs">{caption}</dd>}
          </Card>
        ))}
      </dl>
      <div className="grid items-stretch gap-4 sm:gap-5 lg:grid-cols-2 lg:[&>:only-child]:col-span-full">{children}</div>
    </div>
  );
}

export function OverviewPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0 overflow-hidden rounded-2xl border border-border bg-bg-card/65">
      <header className="border-b border-border bg-bg-card/75 px-4 py-3.5 sm:px-5 sm:py-4">
        <h2 className="text-base font-bold text-text-main sm:text-lg">{title}</h2>
      </header>
      <div className="space-y-4 px-4 py-3.5 sm:px-5 sm:py-4">{children}</div>
    </section>
  );
}

export function OverviewFacts({ facts }: { facts: Fact[] }) {
  return (
    <dl className="divide-y divide-border/80">
      {facts.filter(({ value }) => value !== null && value !== undefined && value !== "").map(({ label, value }) => (
        <div key={label} className="grid min-w-0 grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-start gap-3 py-2.5 first:pt-0 last:pb-0">
          <dt className="min-w-0 break-words text-xs font-medium leading-5 text-text-sub sm:text-sm">{label}</dt>
          <dd className="min-w-0 break-words text-right text-xs font-semibold leading-5 text-text-main sm:text-sm">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function OverviewTags({ items, accent = false }: { items: string[]; accent?: boolean }) {
  return (
    <span className="inline-flex max-w-full flex-wrap justify-end gap-1.5">
      {items.map((item) => (
        <span key={item} className={cn(
          "max-w-full rounded-md border px-2 py-0.5 text-xs font-medium",
          accent ? "border-cinehub-accent/25 bg-cinehub-accent/10 text-cinehub-accent" : "border-border bg-bg-main/70 text-text-main"
        )}>{item}</span>
      ))}
    </span>
  );
}

export function OverviewPeople({ people }: { people: { id: number; name: string }[] }) {
  return (
    <span className="inline-flex flex-wrap justify-end gap-x-2 gap-y-1">
      {people.map(({ id, name }) => (
        <Link key={id} href={`/actor/${id}`} prefetch={false} className="break-words rounded-sm text-cinehub-accent underline-offset-4 hover:text-teal-100 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinehub-accent">{name}</Link>
      ))}
    </span>
  );
}

export function OverviewOrganizations({ title, organizations }: {
  title: string;
  organizations: { id: number; name: string; origin_country: string }[];
}) {
  if (!organizations.length) return null;

  return (
    <div className="space-y-2.5">
      <h3 className="text-sm font-semibold text-text-main">{title}</h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {organizations.map(({ id, name, origin_country }) => (
          <li key={id} className="flex min-w-0 items-center gap-2 rounded-lg border border-border bg-bg-main/50 px-2.5 py-2">
            <Building2 aria-hidden="true" className="size-4 shrink-0 text-cinehub-accent" />
            <span className="min-w-0 flex-1 break-words text-xs font-medium text-text-main sm:text-sm">{name}</span>
            {origin_country && <span className="shrink-0 text-[11px] font-semibold text-text-sub">{origin_country}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function OverviewCountries({ countries }: { countries: { iso_3166_1: string; name: string }[] }) {
  if (!countries.length) return null;

  return (
    <div className="space-y-2.5">
      <h3 className="text-sm font-semibold text-text-main">Production Countries</h3>
      <OverviewTags items={[...new Set(countries.map(({ name }) => name))]} />
    </div>
  );
}
