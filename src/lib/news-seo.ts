import { newsNodes, newsWordCount, nodeText, type NewsNode } from "@/lib/news-content";
import { searchHeadline, validNewsSlug, type NewsFields } from "@/lib/news";

function normalizeKeyword(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replaceAll("đ", "d")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function analyzeNewsSeo(article: NewsFields, document: NewsNode, cover: string, coverPixels: number) {
  const nodes = newsNodes(document);
  const paragraphs = (document.content ?? []).filter((node) => node.type === "paragraph" && nodeText(node).trim());
  const headings = nodes.filter((node) => node.type === "heading" && nodeText(node).trim());
  const levels = headings.map((node) => node.attrs?.level ?? 2);
  const topLevel = levels.includes(1) ? 1 : 2;
  const links = nodes.flatMap((node) => (node.marks ?? []).flatMap((mark) =>
    mark.type === "link" ? [{ href: mark.attrs.href, text: nodeText(node).trim() }] : []));
  const description = article.description.trim();
  const searchTitle = searchHeadline(article);
  const titleLength = searchTitle.length;
  const usefulAlt = (alt = "") => /\p{L}/u.test(alt) && !/^(ảnh|image|photo|cover|hình ảnh|ảnh bìa)$/iu.test(alt.trim());
  const check = (label: string, pass: boolean, hint: string) => ({ label, pass, hint });
  const placements = {
    "Article title": [normalizeKeyword(article.title)],
    "SEO title": [normalizeKeyword(searchTitle)],
    "Summary": [normalizeKeyword(description)],
    "URL slug": [normalizeKeyword(article.slug)],
    "Opening paragraph": paragraphs.length ? [normalizeKeyword(nodeText(paragraphs[0]))] : [],
    "Article body": (document.content ?? []).map((node) => normalizeKeyword(nodeText(node))),
  };
  const seen = new Set<string>();
  const keywordResults = [article.focusTopic ?? "", ...(article.secondaryKeywords ?? "").split(/[,\r\n]+/)].flatMap((value, index) => {
    const normalized = normalizeKeyword(value);
    if (!normalized || seen.has(normalized)) return [];
    seen.add(normalized);
    const matches = Object.entries(placements).map(([label, texts]) => ({
      label, found: texts.some((text) => ` ${text} `.includes(` ${normalized} `)),
    }));
    return [{ keyword: value.trim(), primary: index === 0, matches }];
  });
  const primary = keywordResults.find((result) => result.primary);

  return {
    keywordResults,
    groups: [
      { name: "Search", checks: [
        check("Descriptive article title", newsWordCount(article.title) >= 2, "Tell readers what the article covers."),
        check("Concise SEO title", titleLength >= 10 && titleLength <= 70, "Aim for about 10–70 characters as an editorial guideline."),
        check("Distinct summary", description.length >= 40 && description.length <= 180 && normalizeKeyword(description) !== normalizeKeyword(article.title), "Summarize the story in about 40–180 characters."),
        check("Readable URL", validNewsSlug(article.slug) && /[a-z]/.test(article.slug), "Use recognizable words separated by hyphens."),
        check("Primary keyword in a prominent place", primary?.matches.some(({ label, found }) => found && (label === "Article title" || label === "SEO title" || label === "Opening paragraph")) ?? false, "Use the primary keyword naturally in a title or the opening paragraph."),
        check("Author byline", Boolean(article.author.trim()), "Credit the writer or editorial team."),
      ] },
      { name: "Content", checks: [
        check("Informative opening", paragraphs.length > 0 && newsWordCount(nodeText(paragraphs[0])) >= 12, "Open with the main point or context."),
        check("Scannable structure", paragraphs.length >= 2 || (paragraphs.length > 0 && nodes.some(({ type }) => type === "bulletList" || type === "orderedList")), "Break up the story with paragraphs or lists."),
        check("Section headings", levels.some((level) => level === 1 || level === 2), "Use Heading 1 or Heading 2 to divide the article into sections."),
        check("Logical heading order", levels[0] === topLevel && levels.every((level, index) => index === 0 || level <= levels[index - 1] + 1), "Start with a main heading and use the next level for subsections."),
        check("Readable paragraph lengths", paragraphs.length > 0 && paragraphs.every((paragraph) => newsWordCount(nodeText(paragraph)) <= 150), "Consider breaking up paragraphs longer than 150 words."),
        check("External source link", links.some(({ href }) => href.startsWith("https://")), "Link to a reliable source when citing outside information."),
        check("Descriptive link text", links.every(({ text }) => Boolean(text) && !/^(bấm vào đây|tại đây|xem thêm|click here|here|read more|https?:\/\/\S+)[.!?]?$/iu.test(text)), "Use link text that describes the destination."),
      ] },
      { name: "Images", checks: [
        check("Cover image", Boolean(cover) && coverPixels > 0, "Choose or upload a cover image that loads."),
        check("Cover alt text", Boolean(cover) && usefulAlt(article.coverAlt), "Describe the person, object, or scene in the image."),
        check("Inline image alt text", nodes.filter(({ type }) => type === "image").every(({ attrs }) => usefulAlt(attrs?.alt)), "Add a description to each image in the article."),
        check("Cover resolution", coverPixels >= 50_000, "Use a cover image with at least 50,000 total pixels."),
      ] },
    ],
  };
}
