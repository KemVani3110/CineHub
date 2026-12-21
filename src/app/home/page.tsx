import HomePage from "./HomePage";
import { fetchMovies, fetchTitleLogo, fetchTVShows } from "@/services/tmdb";

export const revalidate = 900;

export default async function WebHomePage() {
  const moviesPromise = fetchMovies("popular", 1);
  const tvPromise = fetchTVShows("popular", 1);
  const movieLogoPromise = moviesPromise.then((data) => {
    const first = data.results?.[0];
    return first ? fetchTitleLogo("movie", first.id).catch(() => undefined) : undefined;
  });
  const tvLogoPromise = tvPromise.then((data) => {
    const first = data.results?.[0];
    return first ? fetchTitleLogo("tv", first.id).catch(() => undefined) : undefined;
  });
  const [movies, tv, movieLogo, tvLogo] = await Promise.all([
    moviesPromise, tvPromise, movieLogoPromise, tvLogoPromise,
  ]);

  return <HomePage initialHero={{ movies, tv, movieLogo, tvLogo }} />;
}
