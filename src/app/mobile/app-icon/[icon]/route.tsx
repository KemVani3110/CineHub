import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { mobileShortcuts } from "@/components/mobile/mobile-shortcuts";

const icons = new Map([
  ["round-180.png", 180],
  ["round-192.png", 192],
  ["round-512.png", 512],
  ["round-maskable.png", 512],
]);

const shortcutGlyphs = {
  "shortcut-history.png": '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5M12 7v5l4 2"/>',
  "shortcut-search.png": '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  "shortcut-watchlist.png": '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  "shortcut-explore.png": '<path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/><circle cx="12" cy="12" r="10"/>',
} satisfies Record<(typeof mobileShortcuts)[number]["image"], string>;

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return [
    ...Array.from(icons.keys(), (icon) => ({ icon })),
    ...mobileShortcuts.map(({ image }) => ({ icon: image })),
  ];
}

export async function GET(_request: Request, { params }: { params: Promise<{ icon: string }> }) {
  const { icon } = await params;
  const shortcut = mobileShortcuts.find(({ image }) => image === icon);
  if (shortcut) {
    const glyph = `<svg xmlns="http://www.w3.org/2000/svg" width="92" height="92" viewBox="0 0 24 24" fill="none" stroke="#67e8db" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${shortcutGlyphs[shortcut.image]}</svg>`;
    return new ImageResponse(
      <div style={{ display: "flex", width: 192, height: 192, alignItems: "center", justifyContent: "center" }}>
        <div style={{
          display: "flex",
          width: 172,
          height: 172,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 86,
          backgroundColor: "#163044",
          border: "4px solid #285366",
        }}>
          <img src={`data:image/svg+xml;base64,${Buffer.from(glyph).toString("base64")}`} alt="" width={92} height={92} />
        </div>
      </div>,
      { width: 192, height: 192 },
    );
  }
  const size = icons.get(icon);
  if (!size) return new Response(null, { status: 404 });

  const artwork = await readFile(join(process.cwd(), "public", "mobile", "app-512.png"));
  const maskable = icon === "round-maskable.png";
  const diameter = maskable ? 352 : size;

  return new ImageResponse(
    <div style={{
      display: "flex",
      width: size,
      height: size,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: maskable ? "#0d1b2a" : "transparent",
    }}>
      <img
        src={`data:image/png;base64,${artwork.toString("base64")}`}
        alt=""
        width={diameter}
        height={diameter}
        style={{ borderRadius: diameter / 2 }}
      />
    </div>,
    { width: size, height: size },
  );
}
