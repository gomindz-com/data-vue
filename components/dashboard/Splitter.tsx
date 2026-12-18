"use client";

// The bar between two tiled zones in a container. Dragging it trades their shares; it writes
// flex-grow to the DOM while dragging and commits once on release, so a resize is one undo step.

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
    const parent = (e.currentTarget as HTMLElement).parentElement as HTMLElement;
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
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize width"
        onPointerDown={startResize}
        className="group/split flex w-2 shrink-0 cursor-col-resize touch-none justify-center"
      >
        <span className="w-0.5 group-hover/split:bg-brand" />
      </div>
    );
  }
  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize height"
      onPointerDown={startResize}
      className="group/split flex h-2 shrink-0 cursor-row-resize touch-none items-center"
    >
      <span className="h-0.5 w-full group-hover/split:bg-brand" />
    </div>
  );
}
