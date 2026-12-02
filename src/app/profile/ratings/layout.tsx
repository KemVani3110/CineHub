import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Ratings",
  description: "View your ratings and reviews on CineHub.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
