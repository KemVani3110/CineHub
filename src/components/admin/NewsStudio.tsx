"use client";
import MobileLoadingPanel from "@/components/mobile/MobileLoadingPanel";

import { useEffect, useMemo, useRef, useState } from "react";
import Link, { useMobileHref } from "@/components/mobile/MobileNavigation";
import dynamic from "next/dynamic";
import { ArrowLeft, ArrowUpRight, Eye, ImagePlus, Pencil, Save, Search, Send } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import NewsArticleContent, { NewsImage } from "@/components/common/NewsArticleContent";
import { DeleteNewsButton, NewsStatus } from "@/components/admin/NewsOverview";
import { newsDocument, newsInlineImageIds, type NewsNode } from "@/lib/news-content";
import { adminNewsPath, draftCover, draftNewsImagePath, emptyNews, newsCategories, newsLimits, newsPath, newsSlug, newsUploadLimit, type NewsDraft, type NewsFields, type NewsWorkspacePath } from "@/lib/news";
import { analyzeNewsSeo } from "@/lib/news-seo";
import NewsSeoPanel from "@/components/admin/NewsSeoPanel";
import { cn } from "@/lib/utils";
import { prepareNewsImage } from "@/lib/prepare-news-image";

const NewsEditor = dynamic(() => import("@/components/admin/NewsEditor"), {
  ssr: false,
  loading: () => <MobileLoadingPanel label="Loading editor"><div className="min-h-80 text-sm text-slate-400">Loading editor…</div></MobileLoadingPanel>,
});

const field = "grid min-w-0 gap-1.5 text-sm font-medium text-slate-200";
const select = "h-10 w-full min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 outline-offset-2 focus-visible:outline-primary [color-scheme:dark]";
const card = "min-w-0 space-y-4 rounded-2xl border border-slate-800 bg-slate-950/70 p-4 sm:p-6";

function loadEditorDocument(article: NewsDraft | null) {
  const hydrate = (node: NewsNode): NewsNode => {
    if (node.attrs?.assetId && article) return { ...node, attrs: { ...node.attrs, src: draftNewsImagePath(article.id, node.attrs.assetId) } };
    return node.content ? { ...node, content: node.content.map(hydrate) } : node;
  };
  return hydrate(newsDocument(article ?? emptyNews));
}

export default function NewsStudio({ initialArticle, basePath }: { initialArticle: NewsDraft | null; basePath: NewsWorkspacePath }) {
  const workspaceHref = useMobileHref()(basePath);
  const canManage = basePath === adminNewsPath;
  const [stored, setStored] = useState(initialArticle);
  const [article, setArticle] = useState<NewsFields>(initialArticle ?? emptyNews);
  const [initialDocument] = useState(() => loadEditorDocument(initialArticle));
  const [slugEdited, setSlugEdited] = useState(Boolean(initialArticle?.slug));
  const [newCover, setNewCover] = useState<{ file: File; url: string } | null>(null);
  const [imageSize, setImageSize] = useState({ url: "", width: 0, height: 0 });
  const [preparing, setPreparing] = useState(false);
  const [preview, setPreview] = useState(false);
  const [pending, setPending] = useState<"draft" | "publish" | null>(null);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  const busy = useRef(false);
  const leaving = useRef(false);
  const draftId = useRef(stored?.id);
  const localImages = useRef(new Map<string, { file: File; url: string; saved: boolean }>());
  const cover = draftCover(article, stored, newCover?.url);
  const currentSize = imageSize.url === cover ? imageSize : null;
  const document = useMemo(() => newsDocument({ body: article.body, richBody: article.richBody }), [article.body, article.richBody]);
  const analysis = analyzeNewsSeo(article, document, cover, (currentSize?.width ?? 0) * (currentSize?.height ?? 0));
  const dirty = Boolean(newCover && article.coverMode === "upload") || (Object.keys(emptyNews) as (keyof NewsFields)[]).some((key) => (article[key] ?? "") !== ((stored ?? emptyNews)[key] ?? ""));

  useEffect(() => () => { if (newCover) URL.revokeObjectURL(newCover.url); }, [newCover]);

  useEffect(() => {
    const images = localImages.current;
    return () => {
      for (const image of images.values()) URL.revokeObjectURL(image.url);
      images.clear();
    };
  }, []);

  useEffect(() => {
    if (!cover) return;
    const image = new window.Image();
    image.referrerPolicy = "no-referrer";
    image.onload = () => setImageSize({ url: cover, width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => setImageSize({ url: cover, width: 0, height: 0 });
    image.src = cover;
    return () => { image.onload = image.onerror = null; };
  }, [cover]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (leaving.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update<K extends keyof NewsFields>(key: K, value: NewsFields[K]) {
    setArticle((current) => ({ ...current, [key]: value }));
  }

  async function chooseCover(file: File) {
    setPreparing(true);
    setFeedback(null);
    try {
      const prepared = await prepareNewsImage(file);
      setNewCover({ file: prepared, url: URL.createObjectURL(prepared) });
    } catch (error) {
      setFeedback({ error: true, text: error instanceof Error ? error.message : "Could not load the cover image." });
    } finally {
      setPreparing(false);
    }
  }

  function stageImage(file: File) {
    const assetId = crypto.randomUUID();
    const url = URL.createObjectURL(file);
    localImages.current.set(assetId, { file, url, saved: false });
    return { assetId, src: url };
  }

  function imageSource(assetId: string) {
    return localImages.current.get(assetId)?.url ?? (stored ? draftNewsImagePath(stored.id, assetId) : "");
  }

  async function save(action: "draft" | "publish") {
    if (busy.current || preparing) return;
    busy.current = true;
    setPending(action);
    setFeedback(null);
    try {
      const form = new FormData();
      const id = draftId.current ??= crypto.randomUUID();
      form.set("input", JSON.stringify({ action, id, revision: stored?.revision ?? 0, article }));
      const coverFile = article.coverMode === "upload" ? newCover?.file : undefined;
      if (coverFile) form.set("cover", coverFile);
      let uploadBytes = coverFile?.size ?? 0;
      const staged = newsInlineImageIds(document).flatMap((assetId) => {
        const image = localImages.current.get(assetId);
        return image && !image.saved ? [{ assetId, image }] : [];
      });
      for (const { assetId, image } of staged) {
        form.set(`image-${assetId}`, image.file);
        uploadBytes += image.file.size;
      }
      if (uploadBytes > newsUploadLimit) throw new Error("New images must total 3 MB or less per save. Insert and save a smaller group first.");
      const response = await fetch("/api/admin/news", { method: "POST", body: form });
      const result = await response.json().catch(() => null) as { article?: NewsDraft; message?: string } | null;
      if (!response.ok || !result?.article) throw new Error(result?.message || "Could not save the article.");
      const saved = result.article;
      for (const { image } of staged) image.saved = true;
      setStored(saved);
      setArticle(saved);
      setNewCover(null);
      if (!stored) window.history.replaceState(null, "", `${workspaceHref}?id=${saved.id}`);
      setFeedback({ error: false, text: action === "publish" ? "Article published on CineHub." : "Draft saved." });
    } catch (error) {
      setFeedback({ error: true, text: error instanceof Error ? error.message : "Could not save the article." });
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  const seoPanel = <NewsSeoPanel
    article={article} analysis={analysis} disabled={Boolean(pending)} slugLocked={Boolean(stored?.publishedSlug)}
    onPrimaryKeyword={(value) => update("focusTopic", value)} onSecondaryKeywords={(value) => update("secondaryKeywords", value)}
    onTitle={(value) => update("seoTitle", value)}
    onSlug={(value) => { setSlugEdited(true); update("slug", value); }}
  />;

  return (
    <div className="space-y-5">
      <header className="space-y-4 rounded-2xl border border-slate-800 bg-[radial-gradient(ellipse_at_top_right,#14383d,transparent_65%),linear-gradient(140deg,#0c1726,#090f1c)] p-4 sm:p-6">
        <Link href={basePath} prefetch={false} onNavigate={(event) => {
          event.preventDefault();
          if (pending || preparing || (dirty && !window.confirm("Leave this page and discard unsaved changes?"))) return;
          leaving.current = true;
          window.location.assign(workspaceHref);
        }} className="inline-flex items-center gap-2 text-sm text-teal-200 hover:underline"><ArrowLeft aria-hidden="true" className="size-4" />Articles</Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{stored ? "Edit article" : "New article"}</h1><div className="mt-3 flex flex-wrap items-center gap-2"><NewsStatus article={stored} />{dirty && <span className="text-xs text-amber-200">Unsaved changes</span>}</div></div>
          <div className="flex flex-wrap items-center gap-2">
            <Dialog>
              <DialogTrigger asChild><Button type="button" variant="outline" size="sm" className="xl:hidden"><Search aria-hidden="true" />SEO</Button></DialogTrigger>
              <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain p-4 sm:p-5">
                <DialogHeader><DialogTitle>Article SEO</DialogTitle><DialogDescription className="sr-only">Review keyword placements, SEO checks, and search appearance.</DialogDescription></DialogHeader>
                {seoPanel}
              </DialogContent>
            </Dialog>
            <div role="group" aria-label="Editor view" className="flex gap-1 rounded-xl border border-slate-700 bg-slate-950/70 p-1">
            <Button type="button" variant={preview ? "ghost" : "secondary"} size="sm" aria-pressed={!preview} onClick={() => setPreview(false)}><Pencil aria-hidden="true" />Write</Button>
            <Button type="button" variant={preview ? "secondary" : "ghost"} size="sm" aria-pressed={preview} onClick={() => setPreview(true)}><Eye aria-hidden="true" />Preview</Button>
            </div>
          </div>
        </div>
      </header>
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem] 2xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0 space-y-4">
          <fieldset disabled={Boolean(pending)} className="min-w-0 space-y-4" hidden={preview}>
            <section aria-label="Article details" className={card}>
              <label className={field}>Article title<Input maxLength={newsLimits.title} className="h-12 text-lg font-semibold md:text-lg" placeholder="Enter a headline…" value={article.title} onChange={(event) => {
                const title = event.target.value;
                setArticle((current) => ({ ...current, title, slug: slugEdited || stored?.publishedSlug ? current.slug : newsSlug(title) }));
              }} /></label>
              <label className={field}>Summary<Textarea rows={3} maxLength={newsLimits.description} placeholder="Summarize the article in a sentence or two…" value={article.description} onChange={(event) => update("description", event.target.value)} /><span className="text-xs text-slate-400">{article.description.length}/{newsLimits.description} characters</span></label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={field}>Category<select className={select} value={article.category} onChange={(event) => update("category", event.target.value as NewsFields["category"])}>{newsCategories.map((category) => <option key={category}>{category}</option>)}</select></label>
                <label className={field}>Author<Input maxLength={newsLimits.author} value={article.author} onChange={(event) => update("author", event.target.value)} /></label>
              </div>
            </section>
            <div className={card}><NewsEditor document={initialDocument} disabled={Boolean(pending)} onChange={(value) => update("richBody", value)} onLocalImage={stageImage} /></div>
            <section aria-labelledby="news-cover-heading" className={card}>
              <h2 id="news-cover-heading" className="flex items-center gap-2 font-semibold text-white"><ImagePlus aria-hidden="true" className="size-5 text-primary" />Cover image</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="relative grid min-h-36 overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
                  {cover && currentSize?.width ? <NewsImage src={cover} alt={article.coverAlt} className="aspect-video w-full object-cover" /> :
                    <p className="m-auto p-4 text-center text-sm text-slate-400">{cover ? currentSize ? "Image could not load" : "Loading image…" : "No cover image"}</p>}
                  {Boolean(currentSize?.width) && <span className="absolute bottom-2 right-2 rounded-md bg-slate-950/90 px-2 py-1 text-xs text-slate-200">{currentSize?.width} × {currentSize?.height}</span>}
                </div>
                <div className="space-y-3">
                  <label className={field}>Image source<select className={select} value={article.coverMode} onChange={(event) => update("coverMode", event.target.value as NewsFields["coverMode"])}><option value="none">No cover</option><option value="upload">Upload from device</option><option value="url">Use image URL</option></select></label>
                  {article.coverMode === "url" && <label className={field}>Image URL<Input type="url" maxLength={newsLimits.coverUrl} placeholder="https://…" value={article.coverUrl} onChange={(event) => update("coverUrl", event.target.value)} /></label>}
                  {article.coverMode === "upload" && <label className={field}>Choose a cover image<Input type="file" disabled={preparing} accept="image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void chooseCover(file); }} /><span className="text-xs text-slate-400">{preparing ? "Preparing image…" : newCover?.file.name ?? (stored?.coverMode === "upload" ? "Using the saved cover" : "JPEG, PNG, or WebP, up to 16 MB.")}</span></label>}
                  {article.coverMode !== "none" && <label className={field}>Cover alt text<Input maxLength={newsLimits.coverAlt} placeholder="Describe what is in the image" value={article.coverAlt} onChange={(event) => update("coverAlt", event.target.value)} /></label>}
                </div>
              </div>
            </section>
          </fieldset>
          {preview && <div className={card}><NewsArticleContent article={article} cover={cover} preview publishedAt={stored?.publishedAt} imageSource={imageSource} /></div>}
          <div className="sticky bottom-2 z-10 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-700 bg-slate-950/95 p-3 shadow-xl shadow-black/25 sm:px-4">
            <Button type="button" variant="outline" onClick={() => void save("draft")} disabled={!article.title.trim() || Boolean(pending) || preparing}><Save aria-hidden="true" />{pending === "draft" ? "Saving…" : "Save draft"}</Button>
            {canManage && <AlertDialog>
              <AlertDialogTrigger asChild><Button type="button" disabled={!article.title.trim() || Boolean(pending) || preparing}><Send aria-hidden="true" />{pending === "publish" ? "Publishing…" : stored?.publishedAt ? "Publish update" : "Publish"}</Button></AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader><AlertDialogTitle>{stored?.publishedAt ? "Publish these changes?" : "Publish this article on CineHub?"}</AlertDialogTitle><AlertDialogDescription>The article will be visible on the public news page. Publishing requires a title, URL slug, author, summary, and at least one paragraph.</AlertDialogDescription></AlertDialogHeader>
                <AlertDialogFooter><AlertDialogCancel>Keep editing</AlertDialogCancel><AlertDialogAction onClick={() => void save("publish")}>Confirm publish</AlertDialogAction></AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>}
            {stored?.publishedSlug && <Button asChild variant="ghost" size="sm"><Link href={newsPath(stored.publishedSlug)} target="_blank" rel="noopener noreferrer"><ArrowUpRight aria-hidden="true" />View published article</Link></Button>}
            {canManage && stored && <div className="sm:ml-auto"><DeleteNewsButton article={stored} disabled={Boolean(pending) || preparing} onDeleted={() => { leaving.current = true; window.location.replace(workspaceHref); }} /></div>}
            {feedback && <p role={feedback.error ? "alert" : "status"} className={cn("w-full px-1 text-sm", feedback.error ? "text-rose-200" : "text-teal-100")}>{feedback.text}</p>}
          </div>
        </div>
        <aside aria-label="Article SEO" className="hidden min-w-0 xl:block">{seoPanel}</aside>
      </div>
    </div>
  );
}
