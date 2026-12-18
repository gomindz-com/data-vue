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

// How close to a container's outer edge the pointer must be to drop beside the whole container
const CONTAINER_EDGE_PX = 12;

// The zone under the pointer and its nearest edge, or null off every zone. Near the edge of a
// tiled container the leaf sits in, the outermost such container wins, as in Tableau.
export function hoverOf(event: DragMoveEvent | DragEndEvent): DropHover | null {
  const over = event.over;
  const data = over?.data.current as DropData | undefined;
  if (!over || !data || data.kind !== "zone") return null;
  const start = event.activatorEvent;
  // The keyboard has no pointer: land below
  if (!(start instanceof MouseEvent)) return { zoneId: data.zoneId, side: "bottom" };

  const pointerX = start.clientX + event.delta.x;
  const pointerY = start.clientY + event.delta.y;

  // Containers around the leaf, inner to outer; a floating item's containers can't take a drop
  const leaf = document.querySelector(`[data-zone="${data.zoneId}"]`);
  const containers: Element[] = [];
  if (leaf && !leaf.closest("[data-floating]")) {
    let container = leaf.parentElement?.closest("[data-zone]");
    while (container) {
      containers.push(container);
      container = container.parentElement?.closest("[data-zone]");
    }
  }
  for (const container of containers.reverse()) {
    // Inside the outer padding, where its children's drop areas start and its band is drawn
    const inner = container.querySelector(":scope > [data-zone-box]") ?? container;
    const box = inner.getBoundingClientRect();
    const edges: [ZoneSide, number][] = [
      ["left", pointerX - box.left],
      ["right", box.right - pointerX],
      ["top", pointerY - box.top],
      ["bottom", box.bottom - pointerY],
    ];
    let nearestEdge = edges[0];
    for (const entry of edges) {
      if (entry[1] < nearestEdge[1]) nearestEdge = entry;
    }
    const zoneId = container.getAttribute("data-zone");
    if (zoneId && nearestEdge[1] <= CONTAINER_EDGE_PX) return { zoneId, side: nearestEdge[0] };
  }

  const x = (pointerX - over.rect.left) / over.rect.width;
  const y = (pointerY - over.rect.top) / over.rect.height;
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
