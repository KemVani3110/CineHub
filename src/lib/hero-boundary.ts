export function observeHeroBoundary(
  container: HTMLElement,
  selector: string,
  onChange: (pastBoundary: boolean) => void,
) {
  let boundary: Element | null = null;
  let pastBoundary = false;
  let frame = 0;

  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      // A jump to the top can skip the visible part of the menu entirely.
      const past = boundary !== null && boundary.getBoundingClientRect().bottom <= 0;
      if (past === pastBoundary) return;
      pastBoundary = past;
      onChange(past);
    });
  }

  const resize = new ResizeObserver(schedule);
  resize.observe(container);
  function syncBoundary() {
    if (boundary && container.contains(boundary)) return;
    if (boundary) resize.unobserve(boundary);
    boundary = container.querySelector(selector);
    if (boundary) resize.observe(boundary);
    schedule();
  }

  // Detail data and route loading states can replace the boundary after mount.
  const content = new MutationObserver(syncBoundary);
  content.observe(container, { childList: true, subtree: true });
  window.addEventListener("scroll", schedule, { passive: true });
  syncBoundary();

  return () => {
    content.disconnect();
    resize.disconnect();
    window.removeEventListener("scroll", schedule);
    cancelAnimationFrame(frame);
  };
}
