"use client";

import { usePathname } from "next/navigation";
import { MobileSkeleton, type MobileSkeletonVariant } from "./MobileSkeleton";

const variants: Partial<Record<string, MobileSkeletonVariant>> = {
  "": "home", home: "home",
  "watch-movie": "watch", "watch-tv": "episode",
  movie: "title-detail", tv: "title-detail", actor: "detail",
  explore: "catalog", search: "catalog", watchlist: "catalog", "favorite-actors": "catalog",
  admin: "staff", moderation: "staff",
  login: "form", register: "form", "forgot-password": "form", contact: "form",
  blog: "article", about: "article", press: "article",
};

export default function MobileRouteSkeleton() {
  const section = usePathname().split("/")[2] ?? "";
  const variant = variants[section] ?? "list";
  return <MobileSkeleton variant={variant} />;
}
