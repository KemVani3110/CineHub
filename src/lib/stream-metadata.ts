import axios from "axios";

export async function fetchStreamMetadata<T>(url: string): Promise<T> {
  const load = () => axios.get<T>(url, {
    signal: AbortSignal.timeout(4000),
    responseType: "json",
    transitional: { silentJSONParsing: false },
    validateStatus: () => true,
  }).catch(() => null);
  const firstAttempt = await load();
  const response = !firstAttempt || firstAttempt.status >= 500 ? await load() : firstAttempt;

  if (!response) throw new Error("Could not load playback metadata from TMDB.");
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`TMDB API error: ${response.status}`);
  }
  return response.data;
}
