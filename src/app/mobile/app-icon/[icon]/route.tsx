import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

const icons = new Map([
  ["round-180.png", 180],
  ["round-192.png", 192],
  ["round-512.png", 512],
  ["round-maskable.png", 512],
]);

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return Array.from(icons.keys(), (icon) => ({ icon }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ icon: string }> }) {
  const { icon } = await params;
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
