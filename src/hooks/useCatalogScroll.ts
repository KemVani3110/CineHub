import { useEffect } from "react";

export function saveCatalogScroll() {
  window.history.replaceState(
    { ...window.history.state, catalogScroll: { path: window.location.href, top: window.scrollY } },
    "",
  );
}

export function useCatalogScroll(ready: boolean, key: string) {
  useEffect(() => {
    if (!ready) return;
    const saved = window.history.state?.catalogScroll;
    if (saved?.path !== window.location.href) return;
    const frame = requestAnimationFrame(() => window.scrollTo({ top: saved.top, behavior: "instant" }));
    return () => cancelAnimationFrame(frame);
  }, [ready, key]);
}
