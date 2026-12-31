"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link, { useMobileHref, useMobileLayout } from "@/components/mobile/MobileNavigation";
import { MobileSkeleton } from "@/components/mobile/MobileSkeleton";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, Clock3, Compass, Film, Link2, Search, Tv, UserRound, X } from "lucide-react";
import Header from "@/components/common/Header";
import Footer from "@/components/common/Footer";
import { ActorCard } from "@/components/common/ActorCard";
import { MovieCard } from "@/components/common/MovieCard";
import { TVShowCard } from "@/components/common/TVShowCard";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";
import { useSearch } from "@/hooks/useSearch";
import { saveCatalogScroll, useCatalogScroll } from "@/hooks/useCatalogScroll";
import { useSearchStore, type SearchType } from "@/store/searchStore";
import type { TMDBSearchResult } from "@/types/tmdb";

const types = [
  { id: "all", label: "All results", icon: Search },
  { id: "movie", label: "Movies", icon: Film },
  { id: "tv", label: "TV shows", icon: Tv },
  { id: "actor", label: "Actors", icon: UserRound },
] as const;
const suggestions = [
  { query: "Mắt Biếc", image: "/fSDrH9rI2TgMqcYb05qw8cLtXmS.jpg" },
  { query: "Breaking Bad", image: "/anFx9aTOOYqgS3v7x3R84Kz67ly.jpg" },
  { query: "Spirited Away", image: "/jUo8cNmU400WtZiJss45HNXlQ2e.jpg" },
  { query: "Interstellar", image: "/yQvGrMoipbRoddT0ZR8tPoR7NfX.jpg" },
];
const resultGrid = "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";
const sortOptions = {
  relevance: "Relevance",
  popularity: "Popularity",
  rating: "Highest rated",
  date: "Newest",
  title: "Title A–Z",
};
type SearchSort = keyof typeof sortOptions;

const sortResults: Record<Exclude<SearchSort, "relevance">, (a: TMDBSearchResult, b: TMDBSearchResult) => number> = {
  popularity: (a, b) => b.popularity - a.popularity,
  rating: (a, b) => (b.vote_average ?? -1) - (a.vote_average ?? -1),
  date: (a, b) => (b.release_date || b.first_air_date || "").localeCompare(a.release_date || a.first_air_date || ""),
  title: (a, b) => (a.title || a.name || "").localeCompare(b.title || b.name || ""),
};

function SearchResult({ item }: { item: TMDBSearchResult }) {
  if (item.media_type === "movie") {
    return <MovieCard movie={{ ...item, vote_average: item.vote_average ?? 0 }} />;
  }
  if (item.media_type === "tv") {
    return (
      <TVShowCard show={{
        id: item.id,
        name: item.name || item.original_name || "Untitled",
        poster_path: item.poster_path || null,
        backdrop_path: item.backdrop_path || null,
        overview: item.overview || "",
        first_air_date: item.first_air_date || "",
        genre_ids: item.genre_ids || [],
        vote_average: item.vote_average ?? 0,
        vote_count: item.vote_count ?? 0,
      }} />
    );
  }
  return (
    <ActorCard actor={{
      id: item.id,
      name: item.name || "Unknown actor",
      profile_path: item.profile_path || null,
      popularity: item.popularity,
      known_for_department: item.known_for_department,
    }} />
  );
}

function SearchContent() {
  const resolveHref = useMobileHref();
  const mobile = useMobileLayout();
  const params = useSearchParams();
  const query = (params.get("query") ?? params.get("q") ?? "").trim();
  const hasQuery = query.length >= 2;
  const type = types.find((entry) => entry.id === params.get("type"))?.id ?? "all";
  const page = Math.min(500, Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1));
  const sortParam = params.get("sort");
  const sort = sortParam && Object.hasOwn(sortOptions, sortParam) ? sortParam as SearchSort : "relevance";
  const [draft, setDraft] = useState(query);
  const [shareFallback, setShareFallback] = useState("");
  const { toast } = useToast();
  const searchTimer = useRef<number | undefined>(undefined);
  const editingEntry = useRef<string | undefined>(undefined);
  const composing = useRef(false);
  const urlKey = params.toString();
  const { searchHistory, addToHistory, clearHistory } = useSearchStore();
  const { data, isLoading, isError, refetch } = useSearch(query, type, page);
  const results = sort === "relevance" ? data?.results : data?.results.slice().sort(sortResults[sort]);
  useCatalogScroll(Boolean(data), urlKey);

  const cancelDraft = useCallback(() => window.clearTimeout(searchTimer.current), []);

  useEffect(() => {
    if (editingEntry.current !== window.location.pathname + window.location.search) {
      cancelDraft();
      editingEntry.current = undefined;
      setDraft(query);
    }
    setShareFallback("");
  }, [cancelDraft, query, urlKey]);

  useEffect(() => {
    const onBackOrForward = () => {
      cancelDraft();
      editingEntry.current = undefined;
    };
    window.addEventListener("popstate", onBackOrForward);
    return () => {
      cancelDraft();
      window.removeEventListener("popstate", onBackOrForward);
    };
  }, [cancelDraft]);

  const update = useCallback((nextQuery: string, nextType: SearchType = type, nextPage = 1, replace = false, nextSort: SearchSort = sort) => {
    const next = new URLSearchParams();
    if (nextQuery.trim()) next.set("query", nextQuery.trim());
    if (nextType !== "all") next.set("type", nextType);
    if (nextPage !== 1) next.set("page", String(nextPage));
    if (nextSort !== "relevance") next.set("sort", nextSort);
    const href = resolveHref(next.size ? `/search?${next}` : "/search");
    if (href !== window.location.pathname + window.location.search) {
      if (replace) window.history.replaceState(null, "", href);
      else {
        saveCatalogScroll();
        window.history.pushState(null, "", href);
      }
    }
    return href;
  }, [type, sort, resolveHref]);

  function changeDraft(value: string) {
    setDraft(value);
    cancelDraft();
    if (composing.current || query === value.trim()) return;
    searchTimer.current = window.setTimeout(() => {
      editingEntry.current = update(value, type, 1, Boolean(editingEntry.current));
    }, 450);
  }

  function navigateSearch(value: string, filter = type, nextPage = 1, order = sort) {
    cancelDraft();
    editingEntry.current = undefined;
    setDraft(value.trim());
    update(value, filter, nextPage, false, order);
  }

  function submit(value: string) {
    addToHistory(value.trim());
    navigateSearch(value);
  }

  async function copySearchLink() {
    const url = new URL(window.location.href);
    url.pathname = "/search";
    url.hash = "";
    try {
      await navigator.clipboard.writeText(url.href);
      toast({ title: "Search link copied" });
    } catch {
      setShareFallback(url.href);
    }
  }

  return (
    <div className="min-h-screen bg-[#090f1b] text-slate-100">
      <Header />
      <main className="mx-auto min-h-[75vh] w-full max-w-[92rem] px-4 pb-16 pt-7 sm:px-8 sm:pt-10 lg:px-12">
        <section className={mobile ? "cine-mobile-search-panel" : "relative isolate overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#172132]"}>
          {!mobile && <Image
            src="https://image.tmdb.org/t/p/w1280/xS0g3s4blsiPmtpjjb7chFjI1ip.jpg"
            alt=""
            fill
            priority
            sizes="(max-width: 768px) 100vw, 75vw"
            className="object-cover object-[65%_42%] sm:object-[68%_43%]"
          />}
          {!mobile && <div className="absolute inset-0 bg-linear-to-t from-[#101a2a] from-5% via-[#101a2a]/85 via-45% to-[#172132]/15 sm:bg-linear-to-r sm:from-[#101a2a] sm:via-[#101a2a]/90 sm:via-46% sm:to-[#172132]/15" />}
          <div className={mobile ? undefined : cn("relative px-5 sm:px-9 sm:py-11 lg:px-12 lg:py-12", hasQuery ? "py-3" : "pb-6 pt-23")}>
            {mobile ? <h1 className="cine-mobile-heading">Search</h1> : <h1 className={cn("max-w-xl font-bold tracking-[-0.055em] text-white sm:text-[clamp(2.25rem,6vw,4.4rem)] sm:leading-[0.98]", hasQuery ? "text-xl" : "text-[clamp(2.25rem,6vw,4.4rem)] leading-[0.98]")}>
              {hasQuery && <span className="sm:hidden">Search</span>}
              <span className={hasQuery ? "hidden sm:inline" : undefined}>Find your <span className="text-teal-200">next watch.</span></span>
            </h1>}
            {!mobile && <p className={cn("mt-3 text-sm leading-relaxed text-slate-200 sm:text-base", hasQuery && "hidden sm:block")}>Search movies, TV shows, and actors.</p>}
            <form
              className={cn("flex max-w-2xl items-center gap-1 rounded-2xl border border-white/20 bg-[#0b1220]/90 p-1.5 shadow-xl shadow-black/25 focus-within:border-teal-300/70 sm:mt-6 sm:gap-1.5 sm:p-2", hasQuery ? "mt-2" : "mt-6")}
              role="search"
              onSubmit={(event) => { event.preventDefault(); submit(draft); }}
            >
              <Search size={20} className="ml-2 shrink-0 text-teal-200" aria-hidden />
              <input
                aria-label="Search titles and actors"
                value={draft}
                onChange={(event) => changeDraft(event.target.value)}
                onCompositionStart={() => { composing.current = true; cancelDraft(); }}
                onCompositionEnd={(event) => { composing.current = false; changeDraft(event.currentTarget.value); }}
                placeholder="Title or actor name"
                className="min-w-0 flex-1 rounded-lg bg-transparent px-1.5 py-3 text-base text-white outline-none placeholder:text-slate-400 sm:px-2"
                autoComplete="off"
                enterKeyHint={mobile ? "search" : undefined}
              />
              {draft && (
                <button type="button" aria-label="Clear search" className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white sm:size-10" onClick={() => navigateSearch("")}>
                  <X size={17} />
                </button>
              )}
              <Button type="submit" className="h-11 shrink-0 gap-2 rounded-xl bg-teal-300 px-3 font-bold text-slate-950 hover:bg-teal-200 sm:px-5">
                Search <ArrowRight size={16} className="hidden sm:block" />
              </Button>
            </form>
          </div>
        </section>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 sm:mt-5 sm:gap-3 sm:pb-4">
          <div className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-[#111b2a] p-1 sm:flex sm:w-auto" role="group" aria-label="Filter search results">
            {types.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-pressed={id === type} onClick={() => navigateSearch(draft, id)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl sm:min-h-10 px-2.5 text-sm font-semibold text-slate-300 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-teal-300 aria-pressed:bg-teal-300/15 aria-pressed:text-teal-200 sm:px-4">
                <Icon size={15} aria-hidden />{label}
              </button>
            ))}
          </div>
          {hasQuery && <div className="flex min-w-0 flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-slate-400">
              <span>Sort by</span>
              <select aria-label="Sort results" value={sort} onChange={(event) => navigateSearch(draft, type, draft.trim() === query ? page : 1, event.target.value as SearchSort)}
                className="min-h-11 rounded-xl border border-white/10 bg-[#111b2a] sm:min-h-10 px-3 text-sm text-slate-200 focus-visible:outline-2 focus-visible:outline-teal-300">
                {Object.entries(sortOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-10" onClick={() => void copySearchLink()}>
              <Link2 aria-hidden="true" /> Copy link
            </Button>
          </div>}
        </div>
        {shareFallback && (
          <label className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-300">
            Search link
            <input readOnly value={shareFallback} onFocus={(event) => event.currentTarget.select()} className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-bg-card px-3" />
          </label>
        )}

        {query.length < 2 ? (
          <div className="mt-7 space-y-7">
            {query.length === 1 && <p className="text-sm text-slate-400">Enter at least two characters.</p>}
            {searchHistory.length > 0 && (
              <section>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-lg font-semibold"><Clock3 size={17} className="text-teal-200" /> Recent searches</h2>
                  <Button variant="ghost" size="sm" onClick={clearHistory} className="text-teal-200">Clear history</Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {searchHistory.map((term) => (
                    <button key={term} type="button" onClick={() => submit(term)} className="min-h-10 max-w-full truncate rounded-xl border border-white/10 bg-[#111b2a] px-3 text-sm hover:border-teal-300/60">
                      {term}
                    </button>
                  ))}
                </div>
              </section>
            )}
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.45fr)]">
              <section className="rounded-2xl border border-white/10 bg-[#111b2a] p-4 sm:p-6">
                <h2 className="text-xl font-semibold">Try a search</h2>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {suggestions.map(({ query: term, image }) => (
                    <button key={term} type="button" onClick={() => submit(term)} className="group flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-[#0c1421] p-2 text-left hover:border-teal-300/60 hover:bg-[#142234]">
                      <span className="relative h-13 w-9 shrink-0 overflow-hidden rounded-md bg-slate-800">
                        <Image src={`https://image.tmdb.org/t/p/w92${image}`} alt="" fill sizes="36px" className="object-cover" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{term}</span>
                      <ArrowUpRight size={16} className="mr-1 shrink-0 text-slate-400 group-hover:text-teal-200" aria-hidden />
                    </button>
                  ))}
                </div>
              </section>
              <Link href="/explore" className="group relative isolate flex min-h-42 items-end overflow-hidden rounded-2xl border border-white/10 bg-[#111b2a] p-5 hover:border-teal-300/60 sm:p-6">
                <Image src="https://image.tmdb.org/t/p/w780/8sNiAPPYU14PUepFNeSNGUTiHW.jpg" alt="" fill sizes="(max-width: 1024px) 100vw, 440px" className="-z-10 object-cover object-center opacity-70 transition-transform duration-500 motion-safe:group-hover:scale-105" />
                <div className="absolute inset-0 -z-10 bg-linear-to-t from-[#0c1421] via-[#0c1421]/80 to-transparent" />
                <div className="flex w-full items-end justify-between gap-3">
                  <div>
                    <Compass size={20} className="mb-2 text-teal-200" />
                    <h2 className="text-xl font-semibold">Explore the catalog</h2>
                    <p className="mt-1 text-sm text-slate-300">Browse by genre, language, or year.</p>
                  </div>
                  <ArrowUpRight className="shrink-0 text-teal-200" aria-hidden />
                </div>
              </Link>
            </div>
          </div>
        ) : (
          <section className="mt-4 sm:mt-7" aria-busy={isLoading}>
            <h2 className="mb-5 wrap-anywhere text-2xl font-semibold tracking-tight sm:text-3xl">Results for <span className="text-teal-200">“{query}”</span></h2>
            {isLoading ? (
              <div className={resultGrid} role="status" aria-label="Searching">{Array.from({ length: 6 }, (_, index) => <div key={index} className="aspect-[2/3] animate-pulse rounded-xl bg-slate-900" />)}</div>
            ) : isError ? (
              <div className="rounded-2xl border border-slate-800 p-6"><p className="mb-3">Search could not be loaded.</p><Button variant="outline" onClick={() => void refetch()}>Try again</Button></div>
            ) : data && results?.length ? (
              <>
                <div className={resultGrid} onClickCapture={saveCatalogScroll}>
                  {results.map((item) => (
                    <div key={`${item.media_type}:${item.id}`} className="min-w-0">
                      <SearchResult item={item} />
                    </div>
                  ))}
                </div>
                {data.total_pages > 1 && <nav aria-label="Search results pages" className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <Button variant="outline" disabled={page < 2} onClick={() => { navigateSearch(query, type, page - 1); window.scrollTo(0, 0); }}><ArrowLeft size={16} /> Previous</Button>
                  <span className="text-sm text-slate-400">{page} of {data.total_pages}</span>
                  <Button variant="outline" disabled={page >= data.total_pages} onClick={() => { navigateSearch(query, type, page + 1); window.scrollTo(0, 0); }}>Next <ArrowRight size={16} /></Button>
                </nav>}
              </>
            ) : (
              <div className="rounded-2xl border border-slate-800 p-6"><h3 className="font-semibold">No results found</h3><p className="mt-1 text-sm text-slate-400">Try a shorter title or select All results.</p>{type !== "all" && <Button variant="outline" className="mt-4" onClick={() => navigateSearch(query, "all")}>Show all results</Button>}</div>
            )}
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default function SearchPage() {
  const mobile = useMobileLayout();
  return <Suspense fallback={mobile ? <MobileSkeleton variant="catalog" label="Loading search" /> : <div className="min-h-screen bg-slate-950" role="status" aria-label="Loading search" />}><SearchContent /></Suspense>;
}
