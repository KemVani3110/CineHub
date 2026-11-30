"use client";

import { useSyncExternalStore } from "react";

const mediaQuery = "(prefers-reduced-motion: reduce)";
const storageKey = "cinehub-parallax-opt-in";
const changeEvent = "cinehub-parallax-change";
let sessionOptIn = false;

function readPreference(): "system-on" | "system-off" | "overridden" {
  if (!window.matchMedia(mediaQuery).matches) return "system-on";
  let optIn = sessionOptIn;
  try {
    optIn = window.localStorage.getItem(storageKey) === "true";
  } catch {
    // The in-memory preference still works when storage is unavailable.
  }
  return optIn ? "overridden" : "system-off";
}

function subscribe(listener: () => void) {
  const media = window.matchMedia(mediaQuery);
  if (media.addEventListener) media.addEventListener("change", listener);
  else media.addListener(listener);
  window.addEventListener("storage", listener);
  window.addEventListener(changeEvent, listener);
  return () => {
    if (media.removeEventListener) media.removeEventListener("change", listener);
    else media.removeListener(listener);
    window.removeEventListener("storage", listener);
    window.removeEventListener(changeEvent, listener);
  };
}

export function setParallaxOptIn(enabled: boolean) {
  sessionOptIn = enabled;
  try {
    if (enabled) window.localStorage.setItem(storageKey, "true");
    else window.localStorage.removeItem(storageKey);
  } catch {
    // Keep the change for the current page even if it cannot be saved.
  }
  window.dispatchEvent(new Event(changeEvent));
}

const serverPreference = () => "pending" as const;

export function useParallaxPreference() {
  const preference = useSyncExternalStore(subscribe, readPreference, serverPreference);
  return {
    enabled: preference === "system-on" || preference === "overridden",
    systemReduced: preference === "system-off" || preference === "overridden",
  };
}
