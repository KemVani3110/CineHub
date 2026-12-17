"use client";

import { useState } from "react";
import Link from "@/components/mobile/MobileNavigation";
import { ChevronRight } from "lucide-react";
import {
  CastSection,
  CreditPortrait,
  CreditsEmpty,
  CreditsSection,
  CreditsSkeleton,
} from "@/components/common/DetailCredits";
import type { TMDBCredits } from "@/types/tmdb";

interface MovieCastProps {
  credits: TMDBCredits | null;
  isLoading?: boolean;
}

const keyCrewRoles = [
  "Director",
  "Producer",
  "Executive Producer",
  "Screenplay",
  "Writer",
  "Cinematography",
  "Music",
  "Editor",
];
const initialCrewCount = 8;
const departmentPreviewCount = 5;

export default function MovieCast({ credits, isLoading = false }: MovieCastProps) {
  const [showAllCast, setShowAllCast] = useState(false);
  const [showAllCrew, setShowAllCrew] = useState(false);

  if (isLoading) return <CreditsSkeleton />;
  if (!credits) return <CreditsEmpty message="No cast information available" />;

  const keyCrew = credits.crew.filter((person) => keyCrewRoles.includes(person.job));
  const displayCrew = showAllCrew ? keyCrew : keyCrew.slice(0, initialCrewCount);
  const departments = Array.from(new Set(credits.crew.map((person) => person.department)));

  return (
    <div className="mx-auto max-w-7xl space-y-8 sm:space-y-10">
      <CastSection cast={credits.cast} expanded={showAllCast} onToggle={() => setShowAllCast((value) => !value)} />

      <CreditsSection
        title="Key Crew"
        count={keyCrew.length}
        onToggle={keyCrew.length > initialCrewCount ? () => setShowAllCrew((value) => !value) : undefined}
        expanded={showAllCrew}
      >
        {displayCrew.length ? (
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {displayCrew.map((person, index) => (
              <li key={`${person.credit_id}-${person.id}-${index}`} className="min-w-0">
                <Link
                  href={`/actor/${person.id}`}
                  prefetch={false}
                  className="group flex h-full min-w-0 items-center gap-3 rounded-xl border border-border bg-bg-card/70 p-3.5 transition-colors hover:border-cinehub-accent/55 hover:bg-bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinehub-accent sm:p-4"
                >
                  <CreditPortrait path={person.profile_path ?? null} compact />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold text-text-main transition-colors group-hover:text-cinehub-accent sm:text-base">{person.name}</p>
                    <p className="mt-0.5 break-words text-xs font-medium text-cinehub-accent sm:text-sm">{person.job}</p>
                    {person.department && person.department !== person.job && (
                      <p className="mt-0.5 break-words text-xs text-text-sub">{person.department}</p>
                    )}
                  </div>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-text-sub transition-colors group-hover:text-cinehub-accent group-focus-visible:text-cinehub-accent" />
                </Link>
              </li>
            ))}
          </ul>
        ) : <CreditsEmpty message="No key crew information available" />}
      </CreditsSection>

      {credits.crew.length > keyCrew.length && (
        <CreditsSection title="Crew by Department">
          <ul className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {departments.map((department) => {
              const people = credits.crew.filter((person) => person.department === department);
              return (
                <li key={department} className="min-w-0 overflow-hidden rounded-xl border border-border bg-bg-card/55">
                  <div className="flex items-center justify-between gap-2 border-b border-border bg-bg-card px-3.5 py-3 sm:px-4">
                    <h3 className="min-w-0 break-words text-sm font-semibold text-text-main">{department}</h3>
                    <span className="shrink-0 rounded-md bg-cinehub-accent/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-cinehub-accent">{people.length}</span>
                  </div>
                  <ul className="divide-y divide-border/70 px-3.5 sm:px-4">
                    {people.slice(0, departmentPreviewCount).map((person, index) => (
                      <li key={`${person.credit_id}-${person.id}-${index}`} className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] gap-2 py-2.5">
                        <span className="min-w-0 break-words text-sm font-medium text-text-main">{person.name}</span>
                        <span className="min-w-0 break-words text-right text-xs leading-5 text-text-sub">{person.job}</span>
                      </li>
                    ))}
                  </ul>
                  {people.length > departmentPreviewCount && (
                    <p className="border-t border-border px-3.5 py-2.5 text-xs text-text-sub sm:px-4">
                      +{people.length - departmentPreviewCount} more
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </CreditsSection>
      )}
    </div>
  );
}
