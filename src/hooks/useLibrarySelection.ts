"use client";

import { useState } from "react";

export function useLibrarySelection<T extends string | number>() {
  const [enabled, setEnabled] = useState(false);
  const [selected, setSelected] = useState<T[]>([]);

  const toggle = (key: T) => setSelected((items) => {
    if (items.includes(key)) return items.filter((item) => item !== key);
    return items.length < 100 ? [...items, key] : items;
  });

  const clear = () => {
    setSelected([]);
    setEnabled(false);
  };

  return { enabled, selected, toggle, clear, start: () => setEnabled(true) };
}
