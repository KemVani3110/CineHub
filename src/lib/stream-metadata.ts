export async function fetchStreamMetadata(url: string) {
  const fetchMetadata = () => fetch(url, { signal: AbortSignal.timeout(4000) });
  const response = await fetchMetadata().catch(() => null);

  if (!response || response.status >= 500) {
    return fetchMetadata();
  }

  return response;
}
