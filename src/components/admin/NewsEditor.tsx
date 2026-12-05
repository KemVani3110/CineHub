"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Highlighter, ImagePlus, Italic, Link2, List, ListOrdered, Quote, Redo2, Strikethrough, Type, Underline, Undo2, Unlink2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { newsLimits, safeNewsUrl, validNewsId } from "@/lib/news";
import { newsTextColor, newsTextColors, newsWordCount, type NewsNode } from "@/lib/news-content";
import { prepareNewsImage } from "@/lib/prepare-news-image";
import { cn } from "@/lib/utils";

const alignments = [
  { value: "left", label: "Align left", Icon: AlignLeft },
  { value: "center", label: "Center", Icon: AlignCenter },
  { value: "right", label: "Align right", Icon: AlignRight },
  { value: "justify", label: "Justify", Icon: AlignJustify },
] as const;

const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] }, code: false, codeBlock: false, trailingNode: false,
    link: { openOnClick: false, autolink: false, linkOnPaste: false, defaultProtocol: "https", isAllowedUri: (value) => Boolean(safeNewsUrl(value, true)) },
  }),
  Image.extend({
    addAttributes() {
      return {
        ...this.parent?.(),
        assetId: {
          default: null,
          parseHTML: (element) => {
            const value = element.getAttribute("data-news-image");
            return value && validNewsId(value) ? value : null;
          },
          renderHTML: ({ assetId }) => assetId ? { "data-news-image": assetId } : {},
        },
      };
    },
  }).configure({ allowBase64: false, HTMLAttributes: { referrerpolicy: "no-referrer" } }),
  Highlight,
  TextStyle,
  Color.extend({
    addGlobalAttributes() {
      return [{
        types: this.options.types,
        attributes: {
          color: {
            default: null,
            parseHTML: (element) => newsTextColor(element.style.color),
            renderHTML: ({ color }) => {
              const safe = newsTextColor(color);
              return safe ? { style: `color: ${safe}` } : {};
            },
          },
        },
      }];
    },
  }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
];

type Control = { label: string; Icon: LucideIcon; active?: boolean; disabled?: boolean; run: () => void };

export default function NewsEditor({ document, onChange, disabled, onLocalImage }: {
  document: NewsNode; onChange: (value: string) => void; disabled: boolean;
  onLocalImage: (file: File) => { assetId: string; src: string };
}) {
  const [insert, setInsert] = useState<"link" | "image" | null>(null);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [imageMode, setImageMode] = useState<"url" | "upload">("url");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [preparingImage, setPreparingImage] = useState(false);
  const processingImage = useRef(false);
  const [colorOpen, setColorOpen] = useState(false);
  const appliedColor = useRef(false);
  const editor = useEditor({
    extensions,
    content: document,
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange(JSON.stringify(editor.getJSON())),
    editorProps: {
      attributes: {
        role: "textbox", "aria-label": "Article body", "aria-multiline": "true", "aria-placeholder": "Start writing your article…",
        class: "relative min-h-[23rem] break-words px-5 py-7 text-base leading-7 text-slate-200 outline-none selection:bg-teal-800 selection:text-white sm:min-h-[28rem] sm:px-10 sm:py-10 [&_p]:my-2 [&_h1]:mb-3 [&_h1]:mt-7 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:tracking-tight [&_h2]:mb-2 [&_h2]:mt-6 [&_h2]:text-2xl [&_h2]:font-bold [&_h3]:mb-1 [&_h3]:mt-4 [&_h3]:text-xl [&_h3]:font-semibold [&_ul]:my-3 [&_ul]:list-disc [&_ol]:my-3 [&_ol]:list-decimal [&_:is(ul,ol)]:pl-6 [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-teal-400 [&_blockquote]:pl-4 [&_blockquote]:italic [&_a]:text-teal-200 [&_a]:underline [&_mark]:rounded-sm [&_mark]:bg-amber-950 [&_mark]:text-inherit [&_img]:my-3 [&_img]:max-h-96 [&_img]:rounded-xl [&_hr]:my-4 [&_hr]:border-slate-700",
      },
    },
  });
  useEffect(() => { editor?.setEditable(!disabled, false); }, [editor, disabled]);
  const format = useEditorState({
    editor,
    selector: ({ editor }) => ({
      heading: editor?.isActive("heading") ? String(editor.getAttributes("heading").level ?? 2) : "p",
      bold: editor?.isActive("bold") ?? false, italic: editor?.isActive("italic") ?? false,
      underline: editor?.isActive("underline") ?? false, strike: editor?.isActive("strike") ?? false,
      highlight: editor?.isActive("highlight") ?? false,
      color: newsTextColor(editor?.getAttributes("textStyle").color),
      bullet: editor?.isActive("bulletList") ?? false, ordered: editor?.isActive("orderedList") ?? false,
      quote: editor?.isActive("blockquote") ?? false, link: editor?.isActive("link") ?? false,
      align: alignments.find(({ value }) => editor?.isActive({ textAlign: value }))?.value ?? "left",
      undo: editor?.can().undo() ?? false, redo: editor?.can().redo() ?? false,
      empty: editor?.isEmpty ?? true, words: newsWordCount(editor?.getText() ?? ""),
    }),
  });

  function open(kind: "link" | "image") {
    setError("");
    setFile(null);
    setImageMode("url");
    setUrl(kind === "link" ? editor?.getAttributes("link").href ?? "" : "");
    setLabel("");
    setInsert(kind);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || processingImage.current) return;
    if (insert === "image" && imageMode === "upload") {
      if (!file) { setError("Choose an image file first."); return; }
      processingImage.current = true;
      setPreparingImage(true);
      setError("");
      try {
        const prepared = await prepareNewsImage(file);
        if (editor.isDestroyed) return;
        editor.commands.insertContent({ type: "image", attrs: { ...onLocalImage(prepared), alt: label.trim() } });
        setInsert(null);
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : "Could not prepare this image.");
      } finally {
        processingImage.current = false;
        setPreparingImage(false);
      }
      return;
    }
    const address = safeNewsUrl(url.trim(), insert === "link");
    if (!address) { setError("Enter a valid address."); return; }
    if (insert === "image") editor.chain().setImage({ src: address, alt: label.trim() }).run();
    else if (editor.state.selection.empty && !format?.link) {
      editor.commands.insertContent({ type: "text", text: label.trim() || address, marks: [{ type: "link", attrs: { href: address } }] });
    } else editor.chain().extendMarkRange("link").setLink({ href: address }).run();
    setInsert(null);
  }

  function controls(items: Control[]) {
    return items.map(({ label, Icon, active, disabled: unavailable, run }) => (
      <Button key={label} type="button" variant="ghost" size="sm" className="size-8 p-0 aria-pressed:bg-teal-400/15 aria-pressed:text-teal-200" title={label} aria-label={label} aria-pressed={active} disabled={disabled || !editor || unavailable} onMouseDown={(event) => event.preventDefault()} onClick={run}><Icon aria-hidden="true" /></Button>
    ));
  }

  function applyColor(color: string | null) {
    const chain = editor?.chain().focus();
    if (color) chain?.setColor(color).run();
    else chain?.unsetColor().run();
    appliedColor.current = true;
    setColorOpen(false);
  }

  const colorPicker = (
    <Popover open={colorOpen} onOpenChange={(open) => { if (open) appliedColor.current = false; setColorOpen(open); }}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="size-8 p-0" aria-label="Text color" title="Text color" disabled={disabled || !editor} onMouseDown={(event) => event.preventDefault()}>
          <span className="grid justify-items-center gap-0.5"><Type aria-hidden="true" className="size-4" /><span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-current" style={{ color: format?.color ?? undefined }} /></span>
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label="Text color" align="start" className="w-48 border-slate-700 bg-slate-950 p-2" onCloseAutoFocus={(event) => { if (appliedColor.current) event.preventDefault(); }}>
        <Button type="button" variant="ghost" size="sm" className="mb-1 w-full justify-start" aria-pressed={!format?.color} onClick={() => applyColor(null)}>Default color</Button>
        <div role="group" aria-label="Color palette" className="grid grid-cols-3 gap-1">
          {newsTextColors.map(({ name, color }) => <Button key={color} type="button" variant="ghost" size="sm" className="h-9 w-full p-0 aria-pressed:bg-slate-700" title={name} aria-label={name} aria-pressed={format?.color === color} onClick={() => applyColor(color)}><span aria-hidden="true" className="size-5 rounded-full" style={{ backgroundColor: color }} /></Button>)}
        </div>
      </PopoverContent>
    </Popover>
  );

  const showLinkLabel = insert === "link" && editor?.state.selection.empty && !format?.link;
  const tools = [
    { name: "History", items: [
      { label: "Undo", Icon: Undo2, disabled: !format?.undo, run: () => editor?.chain().focus().undo().run() },
      { label: "Redo", Icon: Redo2, disabled: !format?.redo, run: () => editor?.chain().focus().redo().run() },
    ] },
    { name: "Font", items: [
      { label: "Bold", Icon: Bold, active: format?.bold, run: () => editor?.chain().focus().toggleBold().run() },
      { label: "Italic", Icon: Italic, active: format?.italic, run: () => editor?.chain().focus().toggleItalic().run() },
      { label: "Underline", Icon: Underline, active: format?.underline, run: () => editor?.chain().focus().toggleUnderline().run() },
      { label: "Strikethrough", Icon: Strikethrough, active: format?.strike, run: () => editor?.chain().focus().toggleStrike().run() },
      { label: "Highlight", Icon: Highlighter, active: format?.highlight, run: () => editor?.chain().focus().toggleHighlight().run() },
    ] },
    { name: "Paragraph", items: [
      ...alignments.map(({ label, Icon, value }) => ({ label, Icon, active: format?.align === value, run: () => editor?.chain().focus().setTextAlign(value).run() })),
      { label: "Bulleted list", Icon: List, active: format?.bullet, run: () => editor?.chain().focus().toggleBulletList().run() },
      { label: "Numbered list", Icon: ListOrdered, active: format?.ordered, run: () => editor?.chain().focus().toggleOrderedList().run() },
      { label: "Block quote", Icon: Quote, active: format?.quote, run: () => editor?.chain().focus().toggleBlockquote().run() },
    ] },
    { name: "Insert", items: [
      { label: "Insert or edit link", Icon: Link2, active: format?.link, run: () => open("link") },
      { label: "Remove link", Icon: Unlink2, disabled: !format?.link, run: () => editor?.chain().focus().extendMarkRange("link").unsetLink().run() },
      { label: "Insert image", Icon: ImagePlus, run: () => open("image") },
    ] },
  ];

  return (
    <section aria-labelledby="news-editor-label" className="min-w-0">
      <h2 id="news-editor-label" className="mb-3 font-semibold text-white">Article body</h2>
      <div className="rounded-2xl border border-slate-700 bg-slate-900 focus-within:border-teal-500/60">
        <div className="sticky top-0 z-10 flex flex-wrap items-stretch gap-1 rounded-t-2xl border-b border-slate-700 bg-slate-900 p-2 sm:p-2.5">
          <div role="group" aria-label="Styles" className="grid content-between justify-items-start gap-1 border-r border-slate-700 px-1.5">
            <select aria-label="Paragraph style" className="h-8 max-w-full rounded-md border border-slate-700 bg-slate-950 px-2 text-sm text-slate-100" disabled={disabled || !editor} value={format?.heading ?? "p"} onChange={(event) => {
              const style = event.target.value;
              const chain = editor?.chain().focus();
              if (style === "p") chain?.setParagraph().run();
              else chain?.setHeading({ level: style === "1" ? 1 : style === "3" ? 3 : 2 }).run();
            }}>
              <option value="p">Normal</option><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option>
            </select>
            <span aria-hidden="true" className="px-1 text-[11px] text-slate-400">Styles</span>
          </div>
          {tools.map(({ name, items }) => (
            <div key={name} role="group" aria-label={name} className="grid min-w-0 content-between gap-1 border-r border-slate-700 px-1.5 last:border-0">
              <div className="flex flex-wrap gap-0.5">{controls(items)}{name === "Font" && colorPicker}</div>
              <span aria-hidden="true" className="px-1 text-[11px] text-slate-400">{name}</span>
            </div>
          ))}
        </div>
        <div className="bg-slate-900/65 p-2 sm:p-5">
          <div className={cn("relative mx-auto max-w-[48rem] rounded-lg border border-slate-700/75 bg-[#101a2b] shadow-lg shadow-slate-950/40", disabled && "opacity-80")}>
            {editor && format?.empty && <p aria-hidden="true" className="pointer-events-none absolute left-5 top-9 text-sm text-slate-400 sm:left-10 sm:top-12">Start writing your article…</p>}
            <EditorContent editor={editor} />
            {!editor && <div className="min-h-[23rem] px-5 py-7 text-sm text-slate-400 sm:min-h-[28rem]">Loading editor…</div>}
          </div>
        </div>
        <div className="flex justify-end rounded-b-2xl border-t border-slate-700 px-4 py-2 text-xs text-slate-400">{format?.words ?? 0} {format?.words === 1 ? "word" : "words"}</div>
      </div>
      <Dialog open={Boolean(insert)} onOpenChange={(open) => { if (!open && !processingImage.current) setInsert(null); }}>
        <DialogContent onCloseAutoFocus={(event) => { event.preventDefault(); editor?.commands.focus(); }}>
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{insert === "image" ? "Insert image" : "Insert link"}</DialogTitle>
              <DialogDescription>{insert === "image" ? "Use an HTTPS image URL or upload a file from your device." : "Paste an HTTPS address or a path within CineHub."}</DialogDescription>
            </DialogHeader>
            {insert === "image" && (
              <div role="group" aria-label="Image source" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-900 p-1">
                <Button type="button" size="sm" variant={imageMode === "url" ? "secondary" : "ghost"} aria-pressed={imageMode === "url"} disabled={preparingImage} onClick={() => { setImageMode("url"); setFile(null); setError(""); }}>Image URL</Button>
                <Button type="button" size="sm" variant={imageMode === "upload" ? "secondary" : "ghost"} aria-pressed={imageMode === "upload"} disabled={preparingImage} onClick={() => { setImageMode("upload"); setError(""); }}>Upload from device</Button>
              </div>
            )}
            {insert === "image" && imageMode === "upload" ? (
              <label className="grid gap-1.5 text-sm">Image file<Input required type="file" accept="image/jpeg,image/png,image/webp" disabled={preparingImage} onChange={(event) => { setFile(event.target.files?.[0] ?? null); setError(""); }} /><span className="text-xs text-slate-400">JPEG, PNG, or WebP up to 16 MB. Larger images are resized before saving.</span></label>
            ) : <label className="grid gap-1.5 text-sm">Address<Input required autoComplete="off" maxLength={newsLimits.coverUrl} value={url} onChange={(event) => { setUrl(event.target.value); setError(""); }} aria-invalid={Boolean(error)} /></label>}
            {(insert === "image" || showLinkLabel) && <label className="grid gap-1.5 text-sm">{insert === "image" ? "Image alt text" : "Display text"}<Input disabled={preparingImage} maxLength={newsLimits.coverAlt} value={label} onChange={(event) => setLabel(event.target.value)} /></label>}
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            <DialogFooter><Button type="button" variant="outline" disabled={preparingImage} onClick={() => setInsert(null)}>Cancel</Button><Button type="submit" disabled={preparingImage}>{preparingImage ? "Preparing image…" : "Insert"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
