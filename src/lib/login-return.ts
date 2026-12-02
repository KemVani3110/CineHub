function safeReturnPath(value?: string | null) {
  if (!value?.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f]/.test(value)) return null;

  const base = "https://cinehub.local";
  const url = new URL(value, base);
  if (url.origin !== base || url.pathname.startsWith("//")) return null;
  if (["/login", "/register"].includes(url.pathname.replace(/\/+$/, ""))) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

export function loginHref(returnTo?: string) {
  const path = safeReturnPath(returnTo);
  return path ? `/login?${new URLSearchParams({ next: path })}` : "/login";
}

export function currentReturnPath() {
  return typeof window === "undefined"
    ? undefined
    : `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

export function loginDestination(role?: string) {
  const next = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("next");
  return safeReturnPath(next) ?? (role === "admin" ? "/admin/dashboard" : "/home");
}

export function registerHref(email?: string) {
  const params = new URLSearchParams();
  const next = typeof window === "undefined" ? null : safeReturnPath(new URLSearchParams(window.location.search).get("next"));
  if (next) params.set("next", next);
  if (email) {
    params.set("email", email);
    params.set("migration", "true");
  }
  return params.size ? `/register?${params}` : "/register";
}
