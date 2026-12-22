import type { Metadata, Viewport } from "next";
import MobileShell from "@/components/mobile/MobileShell";
import "./mobile.css";

export const metadata: Metadata = {
  title: "CineHub Mobile",
  manifest: "/mobile/manifest.webmanifest",
  robots: { index: false, follow: true },
  appleWebApp: { capable: true, title: "CineHub", statusBarStyle: "black-translucent" },
  icons: {
    icon: "/mobile/app-icon/round-192.png",
    apple: "/mobile/app-icon/round-180.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0d1b2a",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function MobileLayout({ children }: { children: React.ReactNode }) {
  return <MobileShell>{children}</MobileShell>;
}
