"use client";

import { useState } from "react";
import { CastSection, CreditsEmpty, CreditsSkeleton } from "@/components/common/DetailCredits";
import type { TMDBTVDetails } from "@/types/tmdb";

interface TVShowCastProps {
  tvShow: TMDBTVDetails;
  isLoading?: boolean;
}

export default function TVShowCast({ tvShow, isLoading = false }: TVShowCastProps) {
  const [showAllCast, setShowAllCast] = useState(false);
  const cast = tvShow.credits?.cast ?? [];

  if (isLoading) return <CreditsSkeleton />;
  if (!cast.length) return <CreditsEmpty message="No cast information available" />;

  return (
    <div className="mx-auto max-w-7xl">
      <CastSection
        cast={cast}
        expanded={showAllCast}
        onToggle={() => setShowAllCast((value) => !value)}
        characterFallback="Unknown Character"
      />
    </div>
  );
}
