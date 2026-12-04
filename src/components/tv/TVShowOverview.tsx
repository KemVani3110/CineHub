import { Calendar, Globe, Tv } from "lucide-react";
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
import type { TMDBTVDetails } from "@/types/tmdb";

export default function TVShowOverview({ tvShow }: { tvShow: TMDBTVDetails }) {
  const languages = tvShow.spoken_languages ?? [];
  const language = originalLanguage(tvShow.original_language, languages);
  const creators = tvShow.created_by ?? [];
  const genres = tvShow.genres.map(({ name }) => name);
  const networks = tvShow.networks ?? [];
  const companies = tvShow.production_companies ?? [];
  const countries = tvShow.production_countries ?? [];
  const runtimes = [...new Set(tvShow.episode_run_time ?? [])].map(overviewRuntime).filter(Boolean);

  return (
    <DetailOverview synopsis={tvShow.overview} stats={[
      ratingStat(tvShow.vote_average, tvShow.vote_count),
      { label: "Total Episodes", value: tvShow.number_of_episodes.toLocaleString("en-US"), icon: Tv },
      { label: "Total Seasons", value: tvShow.number_of_seasons.toLocaleString("en-US"), icon: Calendar },
      { label: "Primary Language", value: languages[0]?.english_name || language, icon: Globe },
    ]}>
      <OverviewPanel title="Show Details">
        <OverviewFacts facts={[
          { label: "Status", value: tvShow.status && <OverviewTags items={[tvShow.status]} accent /> },
          { label: "Original Title", value: tvShow.original_name },
          { label: "Original Language", value: language },
          { label: "Genres", value: genres.length ? <OverviewTags items={genres} /> : null },
          { label: "Created By", value: creators.length ? <OverviewPeople people={creators} /> : null },
          { label: "First Aired", value: overviewDate(tvShow.first_air_date) },
          { label: "Last Aired", value: overviewDate(tvShow.last_air_date) },
          { label: "Episode Runtime", value: runtimes.join(", ") },
          { label: "Tagline", value: tvShow.tagline && <span className="font-normal italic">“{tvShow.tagline}”</span> },
        ]} />
      </OverviewPanel>
      {(networks.length > 0 || companies.length > 0 || countries.length > 0) && (
        <OverviewPanel title="Networks & Production">
          <OverviewOrganizations title="Networks" organizations={networks} />
          <OverviewOrganizations title="Production Companies" organizations={companies} />
          <OverviewCountries countries={countries} />
        </OverviewPanel>
      )}
    </DetailOverview>
  );
}
