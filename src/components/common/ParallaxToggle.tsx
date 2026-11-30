"use client";

import { Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setParallaxOptIn, useParallaxPreference } from "@/hooks/useParallaxPreference";

export default function ParallaxToggle() {
  const { enabled, systemReduced } = useParallaxPreference();
  if (!systemReduced) return null;

  const action = enabled ? "Use system motion setting" : "Enable CineHub parallax";
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="CineHub parallax"
      aria-pressed={enabled}
      title={action}
      onClick={() => setParallaxOptIn(!enabled)}
      className="size-9 shrink-0 rounded-full text-teal-200"
    >
      <Waves aria-hidden="true" className="size-4" />
    </Button>
  );
}
