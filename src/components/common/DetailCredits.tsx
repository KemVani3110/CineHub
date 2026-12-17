"use client";

import { useId, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "@/components/mobile/MobileNavigation";
import { ChevronDown, ChevronRight, Star, UserRound, UsersRound } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getImageUrl } from "@/services/tmdb";
import { cn } from "@/lib/utils";
import type { TMDBCastMember } from "@/types/tmdb";

const castGrid = "grid grid-cols-2 gap-3 min-[480px]:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] lg:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] lg:gap-4";
const initialCastCount = 12;

export function CreditPortrait({ path, compact = false }: { path: string | null; compact?: boolean }) {
  const [brokenPath, setBrokenPath] = useState<string | null>(null);

  return (
    <span className={cn(
      "relative grid shrink-0 place-items-center overflow-hidden bg-linear-to-br from-slate-700/70 to-slate-900",
      compact ? "size-14 rounded-lg" : "aspect-[2/3] w-full rounded-lg"
    )}>
      <UserRound aria-hidden="true" className={cn("text-slate-400", compact ? "size-5" : "size-9 sm:size-11")} />
      {path && path !== brokenPath && (
        <Image
          src={getImageUrl(path, "w500")}
          alt=""
          fill
          sizes={compact ? "56px" : "(min-width: 1024px) 182px, (min-width: 480px) 175px, 46vw"}
          onError={() => setBrokenPath(path)}
          className={compact
            ? "object-cover object-top motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.035]"
            : "object-contain"}
        />
      )}
    </span>
  );
}

export function CreditsSection({ title, count, onToggle, expanded, children }: {
  title: string;
  count?: number;
  onToggle?: () => void;
  expanded?: boolean;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <section aria-labelledby={`${id}-title`} className="min-w-0 space-y-4 sm:space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden="true" className="h-5 w-0.5 shrink-0 rounded-full bg-cinehub-accent" />
          <h2 id={`${id}-title`} className="text-lg font-bold text-text-main sm:text-2xl">{title}</h2>
          {count !== undefined && <span className="rounded-full border border-border bg-bg-card px-2 py-0.5 text-xs font-medium tabular-nums text-text-sub">{count}</span>}
        </div>
        {onToggle && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={`${id}-credits`}
            onClick={onToggle}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-cinehub-accent transition-colors hover:bg-cinehub-accent/12 hover:text-teal-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinehub-accent"
          >
            {expanded ? "Show less" : "Show all"}
            <ChevronDown aria-hidden="true" className={cn("size-4 motion-safe:transition-transform", expanded && "rotate-180")} />
          </button>
        )}
      </header>
      <div id={`${id}-credits`}>{children}</div>
    </section>
  );
}

export function CastSection({ cast, expanded, onToggle, characterFallback }: {
  cast: TMDBCastMember[];
  expanded: boolean;
  onToggle: () => void;
  characterFallback?: string;
}) {
  const visible = expanded ? cast : cast.slice(0, initialCastCount);

  return (
    <CreditsSection
      title="Main Cast"
      count={cast.length}
      onToggle={cast.length > initialCastCount ? onToggle : undefined}
      expanded={expanded}
    >
      {visible.length ? (
        <ul className={castGrid}>
          {visible.map((person, index) => (
            <li key={`${person.id}-${index}`} className="min-w-0">
              <Link
                href={`/actor/${person.id}`}
                prefetch={false}
                className="group flex h-full flex-col rounded-xl border border-border/80 bg-bg-card/60 p-1.5 transition-colors hover:border-cinehub-accent/55 hover:bg-bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinehub-accent"
              >
                <CreditPortrait path={person.profile_path} />
                <span className="flex min-w-0 flex-1 flex-col gap-1 px-1.5 pb-1 pt-2 sm:px-2">
                  <span className="flex items-center justify-between gap-1">
                    <span className="line-clamp-2 min-w-0 break-words text-sm font-bold leading-tight text-text-main transition-colors group-hover:text-cinehub-accent">{person.name}</span>
                    <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-text-sub transition-colors group-hover:text-cinehub-accent group-focus-visible:text-cinehub-accent" />
                  </span>
                  {(person.character || characterFallback) && (
                    <span className="line-clamp-2 break-words text-xs leading-relaxed text-text-sub">{person.character || characterFallback}</span>
                  )}
                  {(Boolean(person.popularity) || Boolean(person.episode_count)) && (
                    <span className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-1 text-[11px] tabular-nums text-text-sub">
                      {Boolean(person.popularity) && (
                        <span title="TMDB popularity" className="inline-flex items-center gap-1">
                          <Star aria-hidden="true" className="size-3 fill-cinehub-accent/25 text-cinehub-accent" />
                          <span className="sr-only">Popularity </span>{person.popularity.toFixed(1)}
                        </span>
                      )}
                      {Boolean(person.episode_count) && <span>{person.episode_count} {person.episode_count === 1 ? "episode" : "episodes"}</span>}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <CreditsEmpty message="No cast information available" />}
    </CreditsSection>
  );
}

export function CreditsEmpty({ message }: { message: string }) {
  return (
    <div className="grid justify-items-center gap-3 rounded-xl border border-border bg-bg-card/50 px-4 py-9 text-center text-sm text-text-sub">
      <UsersRound aria-hidden="true" className="size-6 text-cinehub-accent" />
      <p>{message}</p>
    </div>
  );
}

export function CreditsSkeleton() {
  return (
    <div aria-busy="true" className="space-y-4">
      <p className="sr-only" role="status">Loading cast and crew…</p>
      <div className="space-y-4" aria-hidden="true">
        <Skeleton className="h-7 w-32 bg-bg-card motion-reduce:animate-none" />
        <div className={castGrid}>
          {Array.from({ length: initialCastCount }, (_, index) => (
            <Skeleton key={index} className="aspect-[5/8] rounded-xl bg-bg-card motion-reduce:animate-none" />
          ))}
        </div>
      </div>
    </div>
  );
}
