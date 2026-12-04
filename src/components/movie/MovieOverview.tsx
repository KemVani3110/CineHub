import { Calendar, Clock, Globe } from "lucide-react";
import {
  DetailOverview,
  OverviewCountries,
  OverviewFacts,
  OverviewOrganizations,
  OverviewPanel,
  OverviewPeople,
  OverviewTags,
  originalLanguage,
  overviewDate,
  overviewRuntime,
  ratingStat,
} from "@/components/common/DetailOverview";
import type { TMDBMovieDetails } from "@/types/tmdb";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export default function MovieOverview({ movie }: { movie: TMDBMovieDetails }) {
  const languages = movie.spoken_languages ?? [];
  const language = originalLanguage(movie.original_language, languages);
  const directors = [...new Map(movie.credits?.crew
    .filter(({ job }) => job === "Director")
    .map((person) => [person.id, person])).values()];
  const genres = movie.genres.map(({ name }) => name);
  const companies = movie.production_companies ?? [];
  const countries = movie.production_countries ?? [];
  const hasBudget = movie.budget > 0;
  const hasRevenue = movie.revenue > 0;

  return (
    <DetailOverview synopsis={movie.overview} stats={[
      ratingStat(movie.vote_average, movie.vote_count),
      { label: "Duration", value: overviewRuntime(movie.runtime), icon: Clock },
      { label: "Release Date", value: overviewDate(movie.release_date), icon: Calendar },
      { label: "Primary Language", value: languages[0]?.english_name || language, icon: Globe },
    ]}>
      <OverviewPanel title="Movie Details">
        <OverviewFacts facts={[
          { label: "Status", value: movie.status && <OverviewTags items={[movie.status]} accent /> },
          { label: "Original Title", value: movie.original_title },
          { label: "Original Language", value: language },
          { label: "Genres", value: genres.length ? <OverviewTags items={genres} /> : null },
          { label: directors.length === 1 ? "Director" : "Directors", value: directors.length ? <OverviewPeople people={directors} /> : null },
          { label: "Collection", value: movie.belongs_to_collection?.name },
          { label: "Tagline", value: movie.tagline && <span className="font-normal italic">“{movie.tagline}”</span> },
        ]} />
      </OverviewPanel>
      {(hasBudget || hasRevenue || companies.length > 0 || countries.length > 0) && (
        <OverviewPanel title="Production & Finance">
          {(hasBudget || hasRevenue) && (
            <OverviewFacts facts={[
              { label: "Budget", value: hasBudget ? usd.format(movie.budget) : null },
              { label: "Revenue", value: hasRevenue ? usd.format(movie.revenue) : null },
              { label: "Revenue − Budget", value: hasBudget && hasRevenue ? usd.format(movie.revenue - movie.budget) : null },
            ]} />
          )}
          <OverviewOrganizations title="Production Companies" organizations={companies} />
          <OverviewCountries countries={countries} />
        </OverviewPanel>
      )}
    </DetailOverview>
  );
}
