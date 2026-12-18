"use client";

// The bar between two tiled zones in a container. It takes no room itself: its grab area sits in
// the zones' outer padding. Dragging it trades their shares, writing flex-grow to the DOM while
// dragging and committing once on release, so a resize is one undo step.

import { useWorkspace } from "@/store/useWorkspace";
import type { Zone } from "@/lib/dashboard/zones";
import { trackPointer } from "./trackPointer";

const MIN_ZONE_PX = 80; // narrower and a chart's axes collide

export default function Splitter({
  dashboardId,
  container,
  index,
}: {
  dashboardId: string;
  container: Zone;
  index: number; // the zone after the bar; it trades with the one before
}) {
  const resizeZones = useWorkspace((s) => s.resizeZones);
  const across = container.kind === "horizontal";

  function startResize(e: React.PointerEvent) {
    const parent = (e.currentTarget as HTMLElement).closest("[data-zone-box]") as HTMLElement;
    const slots = [...parent.querySelectorAll<HTMLElement>(":scope > [data-zone-slot]")];
    const sizes = slots.map((slot) => {
      const box = slot.getBoundingClientRect();
      if (across) return box.width;
      return box.height;
    });
    const totalPx = sizes.reduce((sum, px) => sum + px, 0);
    // Shares as drawn, so the first move doesn't jump
    const startWeights = sizes.map((px) => px / totalPx);
    slots.forEach((slot, i) => (slot.style.flexGrow = String(startWeights[i])));
    const before = index - 1;
    const both = startWeights[before] + startWeights[index];
    const minShare = MIN_ZONE_PX / totalPx;
    let weights = startWeights;

    trackPointer(
      e,
      (dx, dy) => {
        let moved = dy;
        if (across) moved = dx;
        const first = Math.min(
          Math.max(startWeights[before] + moved / totalPx, minShare),
          both - minShare,
        );
        weights = [...startWeights];
        weights[before] = first;
        weights[index] = both - first;
        slots[before].style.flexGrow = String(weights[before]);
        slots[index].style.flexGrow = String(weights[index]);
      },
      () => {
        if (weights !== startWeights) resizeZones(dashboardId, container.id, weights);
      },
    );
  }

  if (across) {
    return (
      <div className="relative w-0 shrink-0">
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize width"
          onPointerDown={startResize}
          onClick={(e) => e.stopPropagation()} // a resize isn't a click on the container
          className="group/split absolute inset-y-0 -left-1 z-20 flex w-2 cursor-col-resize touch-none justify-center"
        >
          <span className="w-0.5 group-hover/split:bg-brand" />
        </div>
      </div>
    );
  }
  return (
    <div className="relative h-0 shrink-0">
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize height"
        onPointerDown={startResize}
        onClick={(e) => e.stopPropagation()}
        className="group/split absolute inset-x-0 -top-1 z-20 flex h-2 cursor-row-resize touch-none items-center"
      >
        <span className="h-0.5 w-full group-hover/split:bg-brand" />
      </div>
    </div>
  );
}
