import { useQuery } from "@tanstack/react-query";
import { searchCatalog } from "@/services/tmdb";
import type { SearchType } from "@/store/searchStore";
import type { TMDBSearchResult } from "@/types/tmdb";

const fold = (value: string) => value.toLowerCase().normalize("NFD")
  .replace(/\p{M}/gu, "").replace(/đ/g, "d")
  .replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function editDistance(left: string, right: string) {
  let row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 0; i < left.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < right.length; j++) {
      next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + Number(left[i] !== right[j])));
    }
    row = next;
  }
  return row[right.length];
}

function rank(result: TMDBSearchResult, query: string) {
  const titles = [result.title, result.name, result.original_title, result.original_name];
  return Math.max(0, ...titles.filter((title): title is string => Boolean(title)).map((title) => {
    const name = fold(title);
    if (name === query) return 100;
    if (name.startsWith(query)) return 85;
    if (name.includes(query)) return 70;
    const distance = editDistance(name.slice(0, query.length + 2), query);
    return distance <= (query.length >= 8 ? 2 : 1) ? 60 - distance : 0;
  }));
}

async function findSearchVariant(query: string, type: SearchType) {
  const normalized = fold(query) || query;
  const searches = [{ query, language: "en-US" }, { query, language: "vi-VN" }];
  if (normalized !== query.toLowerCase()) {
    searches.push({ query: normalized, language: "vi-VN" });
  }
  const attempt = async (options: typeof searches) => {
    const responses = await Promise.allSettled(options.map(async (option) => ({
      ...option,
      data: await searchCatalog(type, option.query, 1, option.language),
    })));
    return responses.flatMap((response) => response.status === "fulfilled" ? [response.value] : []);
  };
  const strongest = (result: Awaited<ReturnType<typeof attempt>>[number]) =>
    Math.max(0, ...result.data.results.map((item) => rank(item, normalized)));
  const results = await attempt(searches);
  if (!results.some((result) => strongest(result) >= 70) && normalized.length >= 4) {
    const words = normalized.split(" ");
    const prefixes = new Set([normalized.slice(0, -2).trim()]);
    if (words.length > 1) {
      prefixes.add(words.slice(0, -1).join(" "));
      prefixes.add(words.slice(1).join(" "));
      prefixes.add(words[0].slice(0, Math.max(3, Math.ceil(words[0].length / 2))));
    }
    else prefixes.add(normalized.slice(0, Math.max(3, normalized.length - 3)));
    const broader = await attempt([...prefixes].filter((prefix) => prefix.length >= 2)
      .map((prefix) => ({ query: prefix, language: "en-US" })));
    results.push(...broader.filter((result) => strongest(result) > 0).map((result) => ({
      ...result,
      data: {
        ...result.data,
        total_pages: 1,
        results: result.data.results.filter((item) => rank(item, normalized) > 0),
      },
    })));
  }
  const best = results.sort((a, b) => strongest(b) - strongest(a) ||
    Number(b.data.results.length > 0) - Number(a.data.results.length > 0))[0];
  if (!best) throw new Error("Search could not be loaded.");
  return best;
}

export function useSearch(query: string, type: SearchType, page = 1) {
  const selection = useQuery({
    queryKey: ["catalog-search-variant", query, type],
    queryFn: () => findSearchVariant(query, type),
    enabled: query.length >= 2,
    staleTime: 300_000,
    retry: false,
  });
  const variant = selection.data;
  const paginated = useQuery({
    queryKey: ["catalog-search-page", type, variant?.query, variant?.language, page],
    queryFn: () => searchCatalog(type, variant!.query, page, variant!.language),
    enabled: Boolean(variant) && page > 1,
    staleTime: 300_000,
    retry: false,
  });
  const data = page === 1 ? variant?.data : paginated.data;
  const normalized = fold(query) || query;
  return {
    data: data ? {
      ...data,
      results: [...data.results].sort((a, b) => rank(b, normalized) - rank(a, normalized)),
    } : undefined,
    isLoading: selection.isLoading || paginated.isLoading,
    isError: selection.isError || paginated.isError,
    refetch: selection.isError || page === 1 ? selection.refetch : paginated.refetch,
  };
}
