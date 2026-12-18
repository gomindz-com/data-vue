// Geometry against the layout root, the box floating items are positioned in (px from its corner)

import type { DragEndEvent, DragMoveEvent } from "@dnd-kit/core";
import type { ZoneRect, ZoneSide } from "@/lib/dashboard/zones";
import type { DropData, DropHover } from "./drag";

export function layoutBox(): DOMRect | null {
  const root = document.querySelector("[data-layout-root]");
  if (!root) return null;
  return root.getBoundingClientRect();
}

// Where a zone is drawn now, so switching it to floating keeps it in place
export function zoneRectInLayout(zoneId: string): ZoneRect | null {
  const layout = layoutBox();
  const zone = document.querySelector(`[data-zone="${zoneId}"]`);
  if (!layout || !zone) return null;
  const box = zone.getBoundingClientRect();
  return {
    x: Math.round(box.left - layout.left),
    y: Math.round(box.top - layout.top),
    width: Math.round(box.width),
    height: Math.round(box.height),
  };
}

// The zone under the pointer and its nearest edge, or null off every zone
export function hoverOf(event: DragMoveEvent | DragEndEvent): DropHover | null {
  const over = event.over;
  const data = over?.data.current as DropData | undefined;
  if (!over || !data || data.kind !== "zone") return null;
  const start = event.activatorEvent;
  // The keyboard has no pointer: land below
  if (!(start instanceof MouseEvent)) return { zoneId: data.zoneId, side: "bottom" };

  const x = (start.clientX + event.delta.x - over.rect.left) / over.rect.width;
  const y = (start.clientY + event.delta.y - over.rect.top) / over.rect.height;
  const distances: [ZoneSide, number][] = [
    ["left", x],
    ["right", 1 - x],
    ["top", y],
    ["bottom", 1 - y],
  ];
  let nearest = distances[0];
  for (const entry of distances) {
    if (entry[1] < nearest[1]) nearest = entry;
  }
  return { zoneId: data.zoneId, side: nearest[0] };
}
