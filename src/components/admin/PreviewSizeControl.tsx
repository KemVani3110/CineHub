import { Monitor, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";

export type PreviewSize = "desktop" | "mobile";

export function PreviewSizeControl({ value, onChange }: {
  value: PreviewSize;
  onChange: (size: PreviewSize) => void;
}) {
  return (
    <div role="group" aria-label="Preview size" className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-background/75 p-1 max-sm:[&_button]:min-h-11">
      <Button type="button" variant={value === "desktop" ? "secondary" : "ghost"} size="sm" aria-pressed={value === "desktop"} onClick={() => onChange("desktop")}>
        <Monitor aria-hidden="true" /> Desktop
      </Button>
      <Button type="button" variant={value === "mobile" ? "secondary" : "ghost"} size="sm" aria-pressed={value === "mobile"} onClick={() => onChange("mobile")}>
        <Smartphone aria-hidden="true" /> Mobile
      </Button>
    </div>
  );
}
