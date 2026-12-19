export const MOBILE_ROOT = "/mobile";

const pages = new Set([
  "about", "actor", "admin", "blog", "contact", "explore", "favorite-actors",
  "forgot-password", "history", "login", "moderation", "movie", "press", "profile",
  "register", "search", "tv", "watch-movie", "watch-tv", "watchlist",
]);

export function isMobilePath(path: string) {
  return /^\/mobile(?:[/?#]|$)/.test(path);
}

export function mobilePath(href: string) {
  const path = href.split(/[?#]/, 1)[0];
  if (!path.startsWith("/") || path.includes("\\")) return href;
  if (path === "/" || path === "/home") return MOBILE_ROOT + href.slice(path.length);
  if (!pages.has(path.split("/")[1])) return href;
  if (/^\/blog\/[^/]+\/(?:images|cover)(?:\/|$)/.test(path)) return href;
  return MOBILE_ROOT + href;
}

export function webPath(path: string) {
  if (!isMobilePath(path)) return path;

  const suffix = path.slice(MOBILE_ROOT.length);
  if (suffix === "" || suffix === "/" || suffix === "/home") return "/home";
  if (suffix === "/account") return "/profile";
  if (suffix === "/library") return "/watchlist";
  return mobilePath(suffix) === path ? suffix : path;
}
