"use client";

import { useId, type KeyboardEvent } from "react";
import { Check, Image as ImageIcon, ListChecks, Search, X, type LucideIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { newsLimits, newsPath, searchHeadline, type NewsFields } from "@/lib/news";
import type { analyzeNewsSeo } from "@/lib/news-seo";
import { cn } from "@/lib/utils";

type Props = {
  article: NewsFields;
  analysis: ReturnType<typeof analyzeNewsSeo>;
  disabled: boolean;
  slugLocked: boolean;
  onPrimaryKeyword: (value: string) => void;
  onSecondaryKeywords: (value: string) => void;
  onTitle: (value: string) => void;
  onSlug: (value: string) => void;
};

const categoryIcons: Record<string, LucideIcon> = { Search, Content: ListChecks, Images: ImageIcon };

function scrollChecks(event: KeyboardEvent<HTMLDivElement>) {
  if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
  const panel = event.currentTarget;
  switch (event.key) {
    case "Home": panel.scrollTop = 0; break;
    case "End": panel.scrollTop = panel.scrollHeight; break;
    case "PageUp": panel.scrollTop -= panel.clientHeight; break;
    case "PageDown": panel.scrollTop += panel.clientHeight; break;
    default: return;
  }
  event.preventDefault();
}

export default function NewsSeoPanel({ article, analysis, disabled, slugLocked, onPrimaryKeyword, onSecondaryKeywords, onTitle, onSlug }: Props) {
  const keywordId = useId();
  const checks = analysis.groups.flatMap((group) => group.checks);
  const passed = checks.filter(({ pass }) => pass).length;
  const primary = analysis.keywordResults.find((result) => result.primary);
  const field = "grid min-w-0 gap-1.5 text-sm font-medium text-slate-200";

  return (
    <div className="space-y-4">
      <section aria-label="SEO checks" className="min-w-0 space-y-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold text-white"><Search aria-hidden="true" className="size-4 text-primary" />SEO checks</h2>
          <span className="rounded-full bg-teal-400/10 px-2.5 py-1 text-xs font-semibold text-teal-200">{passed}/{checks.length} passed</span>
        </div>
        <progress aria-label="SEO checks passed" max={checks.length} value={passed} className="block h-1.5 w-full overflow-hidden rounded-full [appearance:none] [&::-moz-progress-bar]:bg-teal-300 [&::-webkit-progress-bar]:bg-slate-800 [&::-webkit-progress-value]:bg-teal-300" />
        <div className="space-y-3 rounded-xl border border-slate-700 bg-slate-900/70 p-3">
          <div className="space-y-1.5">
            <label htmlFor={keywordId} className="text-sm font-medium text-white">Primary keyword</label>
            <Input id={keywordId} aria-describedby={`${keywordId}-hint`} value={article.focusTopic ?? ""} maxLength={newsLimits.focusTopic} placeholder="e.g. Vietnamese cinema" disabled={disabled} onChange={(event) => onPrimaryKeyword(event.target.value)} />
            <p id={`${keywordId}-hint`} className="text-xs text-slate-400">{primary ? `Found in ${primary.matches.filter(({ found }) => found).length} of ${primary.matches.length} places.` : "Enter the main word or phrase for this article."}</p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${keywordId}-secondary`} className="text-sm font-medium text-white">Secondary keywords</label>
            <Textarea id={`${keywordId}-secondary`} aria-describedby={`${keywordId}-secondary-hint`} rows={2} className="min-h-16 resize-none" value={article.secondaryKeywords ?? ""} maxLength={newsLimits.secondaryKeywords} placeholder="e.g. film festivals, independent films" disabled={disabled} onChange={(event) => onSecondaryKeywords(event.target.value)} />
            <p id={`${keywordId}-secondary-hint`} className="text-xs text-slate-400">Separate phrases with commas or new lines.</p>
          </div>
        </div>
        <Tabs defaultValue="Search" className="gap-2.5">
          <TabsList aria-label="SEO check categories" className="grid h-auto w-full grid-cols-3 gap-1 border-slate-800 bg-slate-950/80 p-1">
            {analysis.groups.map(({ name, checks }) => {
              const Icon = categoryIcons[name];
              const complete = checks.filter(({ pass }) => pass).length;
              return (
                <TabsTrigger key={name} value={name} className="group relative grid h-auto min-h-12 min-w-0 justify-items-center gap-1 overflow-hidden rounded-md px-0.5 py-1.5 text-slate-300 hover:border-slate-700 hover:bg-slate-800/70 hover:text-white data-[state=active]:border-teal-400/25 data-[state=active]:bg-teal-400/10 data-[state=active]:text-teal-100 data-[state=active]:shadow-none">
                  <span className="flex items-center justify-center gap-1 text-xs font-semibold">
                    <Icon aria-hidden="true" className="hidden size-3.5 text-slate-400 group-data-[state=active]:text-teal-300 min-[375px]:block" />
                    {name}
                  </span>
                  <span className="text-[11px] leading-none font-medium tabular-nums text-slate-400 group-data-[state=active]:text-teal-200">{complete}<span className="mx-0.5 opacity-60">/</span>{checks.length}</span>
                  <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-px rounded-full bg-teal-300/80 opacity-0 transition-opacity group-data-[state=active]:opacity-100 motion-reduce:transition-none" />
                </TabsTrigger>
              );
            })}
          </TabsList>
          {analysis.groups.map(({ name, checks }) => (
            <TabsContent key={name} value={name} onKeyDown={scrollChecks} className="h-[min(20rem,42dvh)] flex-none overflow-y-auto overscroll-contain rounded-xl border border-slate-800 bg-slate-950/55 p-2 [scrollbar-color:#475569_transparent] [scrollbar-gutter:stable] [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
              {name === "Search" && analysis.keywordResults.length > 0 && (
                <div className="mb-1.5 space-y-3 rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                  <p className="text-xs font-semibold text-slate-300">Keyword placements</p>
                  {analysis.keywordResults.map(({ keyword, primary, matches }) => (
                    <div key={keyword} className="space-y-1.5">
                      <p className="break-words text-xs font-semibold text-slate-200">{keyword}{primary && <span className="ml-1.5 font-normal text-teal-300">Primary</span>}</p>
                      <ul aria-label={`Placements for ${keyword}`} className="flex flex-wrap gap-1.5">
                        {matches.map(({ label, found }) => {
                          const Icon = found ? Check : X;
                          return <li key={label} className={cn("flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs", found ? "bg-emerald-400/10 text-emerald-200" : "bg-slate-800 text-slate-300")}><Icon aria-hidden="true" className="size-3" /><span className="sr-only">{found ? "Found in " : "Missing from "}</span>{label}</li>;
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
              <ul className="space-y-1.5">
                {checks.map(({ label, pass, hint }) => {
                  const Status = pass ? Check : X;
                  return <li key={label} className="flex items-start gap-2.5 rounded-lg border border-slate-800/85 bg-slate-900/75 px-2.5 py-[7px]">
                    <span className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", pass ? "bg-emerald-400/10 text-emerald-300" : "bg-rose-400/10 text-rose-300")}>
                      <Status aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm leading-snug font-semibold text-slate-100"><span className="sr-only">{pass ? "Passed. " : "Needs work. "}</span>{label}</p>
                      <p className="mt-0.5 text-xs leading-4 text-slate-400">{hint}</p>
                    </div>
                  </li>;
                })}
              </ul>
            </TabsContent>
          ))}
        </Tabs>
        <p className="text-xs text-slate-400">Editorial guidance from <a href="https://developers.google.com/search/docs/fundamentals/seo-starter-guide" target="_blank" rel="noopener noreferrer" className="text-primary underline">Google Search Central</a>.</p>
      </section>
      <fieldset disabled={disabled} className="min-w-0 space-y-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
        <legend className="sr-only">Search appearance</legend>
        <h2 className="font-semibold text-white">Search appearance</h2>
        <label className={field}>SEO title<Input maxLength={newsLimits.seoTitle} placeholder="Defaults to the article title" value={article.seoTitle ?? ""} onChange={(event) => onTitle(event.target.value)} /></label>
        <label className={field}>URL slug<Input maxLength={newsLimits.slug} disabled={slugLocked} placeholder="article-title" value={article.slug} onChange={(event) => onSlug(event.target.value)} />{slugLocked && <span className="text-xs text-slate-400">The URL stays fixed after publication.</span>}</label>
        <div aria-label="Search result preview" className="space-y-1 rounded-xl border border-slate-800 bg-slate-900/65 p-3">
          <p className="text-xs font-semibold text-slate-300">Search preview</p>
          <p className="break-all text-xs text-slate-400">CineHub › {newsPath(article.slug || "article-title")}</p>
          <p className="line-clamp-2 break-words text-sm font-semibold text-sky-200">{searchHeadline(article) || "Article title"}</p>
          <p className="line-clamp-3 break-words text-xs text-slate-400">{article.description || "The article summary will appear here."}</p>
        </div>
      </fieldset>
    </div>
  );
}
