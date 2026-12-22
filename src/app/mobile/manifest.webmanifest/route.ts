import type { MetadataRoute } from "next";
import { mobileShortcuts } from "@/components/mobile/mobile-shortcuts";

export const dynamic = "force-static";

export function GET() {
  const manifest: MetadataRoute.Manifest = {
    id: "/mobile",
    name: "CineHub",
    short_name: "CineHub",
    description: "Discover movies and series and pick up where you left off.",
    start_url: "/mobile",
    scope: "/mobile",
    display: "standalone",
    lang: "en",
    background_color: "#0d1b2a",
    theme_color: "#0d1b2a",
    icons: [
      { src: "/mobile/app-icon/round-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/mobile/app-icon/round-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/mobile/app-icon/round-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: mobileShortcuts.map(({ name, href, image }) => ({
      name,
      url: href,
      icons: [{ src: `/mobile/app-icon/${image}`, sizes: "192x192", type: "image/png" }],
    })),
  };
  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json" } });
}
