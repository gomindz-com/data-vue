"use client";

import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/store/useWorkspace";
import { cn } from "@/lib/utils";

// Show Me's icon: a tiny bar chart in the chart palette
function ShowMeIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden>
      <rect x="1.5" y="8" width="3.5" height="6.5" rx="0.75" fill="var(--series-1)" />
      <rect x="6.25" y="3" width="3.5" height="11.5" rx="0.75" fill="var(--series-2)" />
      <rect x="11" y="6" width="3.5" height="8.5" rx="0.75" fill="var(--series-3)" />
    </svg>
  );
}

// Opens and closes the Show Me pane; only a worksheet has one
export default function ShowMeButton({ onSheet }: { onSheet: boolean }) {
  const showMeOpen = useWorkspace((s) => s.showMeOpen);
  const toggleShowMe = useWorkspace((s) => s.toggleShowMe);
  const open = onSheet && showMeOpen;
  return (
    <Button
      variant="outline"
      size="sm"
      aria-pressed={open}
      disabled={!onSheet}
      onClick={toggleShowMe}
      className={cn("ml-auto shrink-0 rounded-lg xl:ml-0", open && "border-brand/40 bg-brand/10")}
    >
      <ShowMeIcon />
      Show Me
    </Button>
  );
}
