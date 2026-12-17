"use client";

import { useRef, useState } from "react";
import Link from "@/components/mobile/MobileNavigation";
import { ArrowDownRight, ArrowUpRight, FileText, Newspaper, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatAdminTime } from "@/lib/admin-time";
import { adminNewsPath, newsPath, normalizeNewsText, type NewsDraftSummary, type NewsWorkspacePath } from "@/lib/news";
import { cn } from "@/lib/utils";

export function NewsStatus({ article }: { article: Pick<NewsDraftSummary, "publishedAt" | "publishedRevision" | "revision"> | null }) {
  const published = article?.publishedAt;
  const changed = published && article.revision !== article.publishedRevision;
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs leading-none font-medium", changed ? "border-amber-400/20 bg-amber-400/10 text-amber-200" : published ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-200" : "border-slate-700 bg-slate-800/60 text-slate-300")}><span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{changed ? "Unpublished changes" : published ? "Published" : article ? "Draft" : "New article"}</span>;
}

export function DeleteNewsButton({ article, onDeleted, disabled, compact = false }: {
  article: Pick<NewsDraftSummary, "id" | "revision" | "title" | "publishedAt">;
  onDeleted: () => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);

  async function remove() {
    if (running.current) return;
    running.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/admin/news", {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: article.id, revision: article.revision }),
      });
      const data = await response.json().catch(() => null) as { deleted?: boolean; message?: string } | null;
      if (!response.ok || !data?.deleted) throw new Error(data?.message || "Could not delete the article.");
      setOpen(false);
      onDeleted();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not delete the article.");
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!running.current) { setOpen(next); setError(""); } }}>
      <AlertDialogTrigger asChild><Button type="button" variant="ghost" size={compact ? "icon" : "sm"} className="text-rose-300 hover:bg-rose-500/10 hover:text-rose-200" disabled={disabled} title="Delete" aria-label={`Delete ${article.title}`}><Trash2 aria-hidden="true" />{!compact && "Delete"}</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this article?</AlertDialogTitle>
          <AlertDialogDescription className="break-words">“{article.title}” will be permanently deleted{article.publishedAt ? " and removed from the public news page" : ""}.</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        <AlertDialogFooter><AlertDialogCancel disabled={pending}>Keep article</AlertDialogCancel><AlertDialogAction className="bg-rose-600 text-white hover:bg-rose-700" disabled={pending || disabled} onClick={(event) => { event.preventDefault(); void remove(); }}>{pending ? "Deleting…" : "Delete article"}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const filters = [{ value: "all", label: "All" }, { value: "draft", label: "Draft" }, { value: "published", label: "Published" }] as const;

export default function NewsOverview({ initialItems, basePath }: { initialItems: NewsDraftSummary[]; basePath: NewsWorkspacePath }) {
  const canManage = basePath === adminNewsPath;
  const newArticlePath = `${basePath}?new=1`;
  const [deleted, setDeleted] = useState<string[]>([]);
  const [filter, setFilter] = useState<(typeof filters)[number]["value"]>("all");
  const [query, setQuery] = useState("");
  const term = normalizeNewsText(query);
  const items = initialItems.filter(({ id }) => !deleted.includes(id));
  const filtered = items.filter((item) => (filter === "all" || (filter === "published") === Boolean(item.publishedAt)) &&
    normalizeNewsText(`${item.title} ${item.category}`).includes(term));
  const published = items.filter((item) => item.publishedAt).length;

  return (
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-3xl border border-teal-400/20 bg-[radial-gradient(ellipse_at_top_right,#16494b,transparent_65%),linear-gradient(140deg,#0b1d2b,#090f1c_72%)] p-6 sm:p-9">
        <Newspaper aria-hidden="true" className="pointer-events-none absolute -right-3 -top-10 size-52 -rotate-12 text-teal-200/10 sm:right-5 sm:size-64" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div><div className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-teal-200"><Newspaper aria-hidden="true" className="size-4" /> News Studio</div><h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{canManage ? "Manage articles" : "My article drafts"}</h1><p className="mt-2 text-sm text-slate-300">{canManage ? "Write, preview, and publish articles on CineHub." : "Write and preview articles for an administrator to publish."}</p></div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link href="/blog"><ArrowUpRight aria-hidden="true" />View news</Link></Button>
            <Button asChild><Link href={newArticlePath}><Plus aria-hidden="true" />New article</Link></Button>
          </div>
        </div>
      </header>
      <section aria-labelledby="news-overview" className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/70">
        <div className="space-y-4 border-b border-slate-800 p-4 sm:p-6">
          <h2 id="news-overview" className="text-lg font-semibold text-white">Articles</h2>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {canManage && <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-1 rounded-xl bg-slate-900 p-1">
              {filters.map(({ value, label }) => <Button key={value} variant={filter === value ? "secondary" : "ghost"} size="sm" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}<span className="text-xs opacity-70">{value === "all" ? items.length : value === "published" ? published : items.length - published}</span></Button>)}
            </div>}
            <div className="relative w-full sm:w-64"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input type="search" aria-label="Search articles" placeholder="Search articles…" className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
          </div>
        </div>
        {!filtered.length ? <div className="grid justify-items-center gap-3 px-4 py-12 text-center"><FileText aria-hidden="true" className="size-8 text-teal-200" /><p role="status" className="text-sm text-slate-300">{items.length ? "No matching articles." : "No articles yet."}</p>{!items.length && <Link href={newArticlePath} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">Write your first article<ArrowDownRight aria-hidden="true" className="size-4" /></Link>}</div> :
          <ul className="divide-y divide-slate-800">
            {filtered.map((item) => <li key={item.id} className="grid items-center gap-3 px-4 py-4 transition-colors hover:bg-slate-900/65 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:px-6">
              <div className="flex min-w-0 items-center gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-800/70 text-teal-200"><FileText aria-hidden="true" className="size-4" /></div><div className="min-w-0"><Link href={`${basePath}?id=${item.id}`} className="break-words font-semibold text-white hover:text-primary hover:underline">{item.title}</Link><p className="mt-0.5 text-xs text-slate-400">{item.category || "News"} · {formatAdminTime(item.updatedAt, "date")}</p></div></div>
              <div><NewsStatus article={item} /></div>
              <div className="flex flex-wrap gap-1">
                {item.publishedAt && <Button asChild variant="ghost" size="icon" title="View published article"><Link href={newsPath(item.slug)} aria-label={`View ${item.title}`}><ArrowUpRight aria-hidden="true" /></Link></Button>}
                <Button asChild variant="ghost" size="icon" title="Edit"><Link href={`${basePath}?id=${item.id}`} aria-label={`Edit ${item.title}`}><Pencil aria-hidden="true" /></Link></Button>
                {canManage && <DeleteNewsButton compact article={item} onDeleted={() => setDeleted((current) => [...current, item.id])} />}
              </div>
            </li>)}
          </ul>}
      </section>
    </div>
  );
}
