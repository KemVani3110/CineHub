import { CalendarDays, Clock3, List, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { formatAdminTime } from "@/lib/admin-time";
import { newsDocument, newsWordCount, nodeText, sectionIndex, type NewsNode } from "@/lib/news-content";
import type { NewsFields } from "@/lib/news";
import { cn } from "@/lib/utils";

export function NewsImage({ src, alt, className, priority = false }: { src: string; alt: string; className?: string; priority?: boolean }) {
  // Editorial images can use an HTTPS host selected by the author.
  return <img src={src} alt={alt} className={className} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} referrerPolicy="no-referrer" decoding="async" />;
}

const headingTags = ["h1", "h2", "h3", "h4", "h5"] as const;

function ArticleNode({ node, anchors, headingOffset, imageSource }: { node: NewsNode; anchors: Map<NewsNode, string>; headingOffset: number; imageSource?: (assetId: string) => string }) {
  if (node.type === "text") {
    const color = node.marks?.find((mark) => mark.type === "textStyle")?.attrs.color;
    const content = color ? <span style={{ color }}>{node.text}</span> : node.text;
    return (node.marks ?? []).reduce<ReactNode>((text, mark) => {
      switch (mark.type) {
        case "bold": return <strong className="font-semibold text-white">{text}</strong>;
        case "italic": return <em>{text}</em>;
        case "underline": return <u>{text}</u>;
        case "strike": return <s>{text}</s>;
        case "highlight": return <mark className="rounded-sm bg-amber-950 px-0.5 text-inherit">{text}</mark>;
        case "link": return <a href={mark.attrs.href} className="font-medium text-teal-200 underline decoration-teal-400/60 underline-offset-4 hover:text-white">{text}</a>;
        case "textStyle": return text;
      }
    }, content);
  }
  const children = node.content?.map((child, index) => <ArticleNode key={index} node={child} anchors={anchors} headingOffset={headingOffset} imageSource={imageSource} />);
  const alignment = node.attrs?.textAlign ? { textAlign: node.attrs.textAlign } : undefined;
  switch (node.type) {
    case "doc": return <>{children}</>;
    case "paragraph": return node.content?.length ? <p style={alignment}>{children}</p> : null;
    case "heading": {
      if (!nodeText(node).trim()) return null;
      const level = node.attrs?.level ?? 2;
      const Tag = headingTags[level - 1 + headingOffset];
      const size = level === 1 ? "text-3xl sm:text-4xl" : level === 2 ? "text-2xl sm:text-3xl" : "text-xl";
      return <Tag id={anchors.get(node)} style={alignment} className={cn("scroll-mt-28 pt-4 font-bold tracking-tight text-white", size)}>{children}</Tag>;
    }
    case "hardBreak": return <br />;
    case "bulletList": return <ul className="list-disc space-y-1.5 pl-6 marker:text-teal-300">{children}</ul>;
    case "orderedList": return <ol start={node.attrs?.start} className="list-decimal space-y-1.5 pl-6 marker:text-teal-300">{children}</ol>;
    case "listItem": return <li className="space-y-2 pl-1">{children}</li>;
    case "blockquote": return <blockquote className="space-y-2 rounded-r-xl border-l-2 border-teal-300 bg-teal-400/5 px-5 py-3 italic text-teal-50">{children}</blockquote>;
    case "horizontalRule": return <hr className="border-slate-700" />;
    case "image": {
      const src = node.attrs?.assetId ? imageSource?.(node.attrs.assetId) : node.attrs?.src;
      return src ? <NewsImage src={src} alt={node.attrs?.alt ?? ""} className="my-6 max-h-[38rem] w-full rounded-2xl bg-slate-950 object-contain" /> : null;
    }
  }
}

export default function NewsArticleContent({ article, cover, publishedAt, preview = false, imageSource }: {
  article: NewsFields;
  cover: string;
  publishedAt?: string | null;
  preview?: boolean;
  imageSource?: (assetId: string) => string;
}) {
  const Title = preview ? "h2" : "h1";
  const document = newsDocument(article);
  const words = newsWordCount(nodeText(document));
  const sections = sectionIndex(document);
  // The article title sits above body headings. Older documents start their sections at level 2.
  const hasHeadingOne = sections.some(({ level }) => level === 1);
  const headingOffset = Number(hasHeadingOne) + Number(preview);
  const anchors = new Map(sections.map(({ node, id }) => [node, id]));
  return (
    <article className="min-w-0 space-y-8 sm:space-y-11">
      <header className={cn("relative isolate overflow-hidden rounded-3xl border border-teal-200/15 bg-[radial-gradient(ellipse_at_top_right,#15494b,transparent_75%),linear-gradient(140deg,#111d32,#070d18)]", !cover && "mb-4")}>
        <div className={cn("space-y-5 p-5 sm:p-8", !preview && "md:p-12")}>
          <p className="inline-flex rounded-full border border-teal-200/25 bg-teal-300/10 px-3 py-1 text-xs font-semibold text-teal-100">{article.category}</p>
          <Title className={cn("max-w-5xl break-words font-bold leading-[1.12] tracking-tight text-white", preview ? "text-3xl sm:text-4xl" : "text-3xl sm:text-5xl lg:text-6xl")}>{article.title || "Untitled article"}</Title>
          {article.description && <p className="max-w-3xl break-words text-base leading-relaxed text-slate-300 sm:text-lg">{article.description}</p>}
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-300">
            {article.author && <span className="inline-flex items-center gap-1.5"><UserRound aria-hidden="true" className="size-4 text-teal-300" />{article.author}</span>}
            {publishedAt && <time className="inline-flex items-center gap-1.5" dateTime={publishedAt}><CalendarDays aria-hidden="true" className="size-4 text-teal-300" />{formatAdminTime(publishedAt, "date")}</time>}
            {words > 0 && <span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden="true" className="size-4 text-teal-300" />{Math.ceil(words / 220)} min read</span>}
          </div>
        </div>
        {cover && <NewsImage src={cover} alt={article.coverAlt} priority={!preview} className="aspect-video max-h-[34rem] w-full border-t border-slate-700/60 bg-slate-950 object-cover" />}
      </header>
      <div className={cn("grid min-w-0 gap-6", !preview && sections.length > 1 && "lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10")}>
        {sections.length > 1 && <nav aria-label="Table of contents" className={cn("self-start rounded-2xl border border-slate-800 bg-slate-950/60 p-4", !preview && "lg:sticky lg:top-24")}>
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-white"><List aria-hidden="true" className="size-4 text-teal-300" />In this article</p>
          <ul className="space-y-1 border-l border-slate-700">
            {sections.map(({ id, title, level }) => <li key={id} className={level === 3 ? hasHeadingOne ? "pl-6" : "pl-4" : level === 2 && hasHeadingOne ? "pl-4" : "pl-2"}><a href={`#${id}`} className="block break-words rounded px-1 py-1 text-sm leading-snug text-slate-300 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">{title}</a></li>)}
          </ul>
        </nav>}
        <div className={cn("w-full min-w-0 max-w-3xl space-y-5 break-words text-base leading-8 text-slate-200", !preview && "sm:text-lg", !preview && sections.length < 2 && "mx-auto")}>
          <ArticleNode node={document} anchors={anchors} headingOffset={headingOffset} imageSource={imageSource} />
          {preview && !words && !document.content?.some(({ type }) => type === "image") && <p className="text-sm text-slate-400">The article body will appear here.</p>}
        </div>
      </div>
    </article>
  );
}
