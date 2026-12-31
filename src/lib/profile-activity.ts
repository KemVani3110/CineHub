export type ProfileActivityKind = "watch" | "watchlist" | "ratings" | "actors";

export type ProfileActivityEvent = {
  id: string;
  kind: ProfileActivityKind;
  type: string;
  title: string;
  href: string | null;
  date: string;
};

export function profileActivityHref(type: "movie" | "tv" | "actor", value: unknown) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? `/${type}/${id}` : null;
}
