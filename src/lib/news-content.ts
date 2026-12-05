import { newsBlocks, newsLimits, safeNewsUrl, validNewsId, type NewsFields } from "@/lib/news";

type NodeType = "doc" | "paragraph" | "heading" | "text" | "hardBreak" | "bulletList" | "orderedList" | "listItem" | "blockquote" | "image" | "horizontalRule";
type Mark = { type: "bold" | "italic" | "underline" | "strike" | "highlight" }
  | { type: "link"; attrs: { href: string } }
  | { type: "textStyle"; attrs: { color: string } };
type HeadingLevel = 1 | 2 | 3;
type Alignment = "left" | "center" | "right" | "justify";
export type NewsNode = {
  type: NodeType;
  text?: string;
  attrs?: { level?: HeadingLevel; start?: number; src?: string; alt?: string; assetId?: string; textAlign?: Alignment };
  marks?: Mark[];
  content?: NewsNode[];
};

export const newsTextColors = [
  { name: "Slate", color: "#cbd5e1" },
  { name: "Mint", color: "#5eead4" },
  { name: "Sky", color: "#7dd3fc" },
  { name: "Lavender", color: "#c4b5fd" },
  { name: "Rose", color: "#fda4af" },
  { name: "Amber", color: "#fcd34d" },
];

export function newsTextColor(value: unknown) {
  if (typeof value !== "string") return null;
  const input = value.trim().toLowerCase();
  const rgb = /^rgb\((\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\)$/.exec(input)?.slice(1);
  const color = rgb?.every((channel) => Number(channel) <= 255)
    ? `#${rgb.map((channel) => Number(channel).toString(16).padStart(2, "0")).join("")}`
    : input;
  return newsTextColors.find((option) => option.color === color)?.color ?? null;
}

const blocks: NodeType[] = ["paragraph", "heading", "bulletList", "orderedList", "blockquote", "image", "horizontalRule"];
const childrenOf: Partial<Record<NodeType, NodeType[]>> = {
  doc: blocks, paragraph: ["text", "hardBreak"], heading: ["text", "hardBreak"],
  bulletList: ["listItem"], orderedList: ["listItem"], listItem: blocks, blockquote: blocks,
};

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function cleanMark(value: unknown): Mark | null {
  const mark = record(value);
  const type = mark?.type;
  if (type === "bold" || type === "italic" || type === "underline" || type === "strike" || type === "highlight") return { type };
  const attrs = record(mark?.attrs);
  if (type === "textStyle") {
    const color = newsTextColor(attrs?.color);
    return color ? { type, attrs: { color } } : null;
  }
  const href = attrs?.href;
  const url = typeof href === "string" && href.length <= newsLimits.coverUrl ? safeNewsUrl(href, true) : null;
  return type === "link" && url ? { type: "link", attrs: { href: url } } : null;
}

function parseNode(value: unknown, allowed: NodeType[], depth: number): NewsNode | null {
  const input = record(value);
  const type = input?.type as NodeType;
  if (!input || depth > 10 || !allowed.includes(type)) return null;
  if (type === "text") {
    if (typeof input.text !== "string" || !input.text) return null;
    const marks = Array.isArray(input.marks) ? input.marks.map(cleanMark).filter((mark): mark is Mark => Boolean(mark)) : [];
    return marks.length ? { type, text: input.text, marks } : { type, text: input.text };
  }

  const attrs = record(input.attrs);
  if (type === "image") {
    const alt = typeof attrs?.alt === "string" ? attrs.alt.trim().slice(0, newsLimits.coverAlt) : "";
    if (typeof attrs?.assetId === "string" && validNewsId(attrs.assetId)) {
      return { type, attrs: { assetId: attrs.assetId.toLowerCase(), alt } };
    }
    const src = typeof attrs?.src === "string" && attrs.src.length <= newsLimits.coverUrl ? safeNewsUrl(attrs.src) : null;
    if (!src) return null;
    return { type, attrs: { src, alt } };
  }

  const accepted = childrenOf[type];
  const nodes = Array.isArray(input.content) ? input.content : [];
  const content: NewsNode[] = [];
  for (const child of nodes) {
    const next = accepted && parseNode(child, accepted, depth + 1);
    if (!next) return null;
    content.push(next);
  }
  if ((type === "bulletList" || type === "orderedList" || type === "blockquote") && !content.length) return null;
  if (type === "listItem" && content[0]?.type !== "paragraph") return null;
  const node: NewsNode = content.length ? { type, content } : { type };
  if (type === "heading") node.attrs = { level: attrs?.level === 1 || attrs?.level === 3 ? attrs.level : 2 };
  const textAlign = attrs?.textAlign;
  if ((type === "paragraph" || type === "heading") && (textAlign === "left" || textAlign === "center" || textAlign === "right" || textAlign === "justify")) {
    node.attrs = { ...node.attrs, textAlign };
  }
  if (type === "orderedList" && typeof attrs?.start === "number" && Number.isSafeInteger(attrs.start) && attrs.start > 1) node.attrs = { start: attrs.start };
  if (type === "doc" && !content.length) node.content = [{ type: "paragraph" }];
  return node;
}

export function parseNewsDocument(source: string): NewsNode | null {
  try {
    return source.length <= newsLimits.richBody ? parseNode(JSON.parse(source), ["doc"], 0) : null;
  } catch {
    return null;
  }
}

function legacyInline(text: string): NewsNode[] {
  const parts: NewsNode[] = [];
  let start = 0;
  for (const match of text.matchAll(/\[([^\]]+)\]\(([^\s)]+)\)|\*\*([^*]+)\*\*/g)) {
    const index = match.index ?? 0;
    if (start < index) parts.push({ type: "text", text: text.slice(start, index) });
    const href = match[2] ? safeNewsUrl(match[2], true) : null;
    if (href) parts.push({ type: "text", text: match[1], marks: [{ type: "link", attrs: { href } }] });
    else if (match[3]) parts.push({ type: "text", text: match[3], marks: [{ type: "bold" }] });
    else parts.push({ type: "text", text: match[0] });
    start = index + match[0].length;
  }
  if (start < text.length) parts.push({ type: "text", text: text.slice(start) });
  return parts;
}

export function newsDocument(article: Pick<NewsFields, "body" | "richBody">): NewsNode {
  const document = article.richBody && parseNewsDocument(article.richBody);
  if (document) return document;

  const content = newsBlocks(article.body).map((block): NewsNode => {
    if (block.type === "image") return { type: "image", attrs: { src: block.src, alt: block.alt } };
    if (block.type === "list") return {
      type: "bulletList", content: block.items.map((item) => ({ type: "listItem", content: [{ type: "paragraph", content: legacyInline(item) }] })),
    };
    if (block.type === "p") return { type: "paragraph", content: legacyInline(block.text) };
    return { type: "heading", attrs: { level: block.type === "h3" ? 3 : 2 }, content: legacyInline(block.text) };
  });
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

export function nodeText(node: NewsNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  return (node.content ?? []).map(nodeText).join(node.type === "paragraph" || node.type === "heading" ? "" : "\n");
}

export function newsNodes(node: NewsNode): NewsNode[] {
  return [node, ...(node.content ?? []).flatMap(newsNodes)];
}

export function newsInlineImageIds(document: NewsNode) {
  return [...new Set(newsNodes(document).flatMap((node) => node.type === "image" && node.attrs?.assetId ? [node.attrs.assetId] : []))];
}

export function sectionIndex(document: NewsNode) {
  const headings = newsNodes(document).filter((node) => node.type === "heading");
  return headings.flatMap((node, index) => {
    const title = nodeText(node).trim();
    return title ? [{ node, id: `section-${index + 1}`, title, level: node.attrs?.level ?? 2 }] : [];
  });
}

export function newsWordCount(text: string) {
  return (text.match(/[\p{L}\p{N}]+/gu) ?? []).length;
}
