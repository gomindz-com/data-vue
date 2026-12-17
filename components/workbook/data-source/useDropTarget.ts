"use client";

import { useRef, useState } from "react";

type Point = { x: number; y: number };
// The table a drop would relate to, and the line from it to the pointer, in the tree's own pixels
export type DropTarget = { tableId: string; from: Point; to: Point };

// As in Tableau: while a table is dragged over the canvas, the closest card is where it will
// connect, whether that card is related yet or not
export function useDropTarget() {
  const treeRef = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<DropTarget | null>(null);

  function track(e: React.DragEvent) {
    const tree = treeRef.current;
    if (!tree) return;
    const box = tree.getBoundingClientRect();
    let closest: DropTarget | null = null;
    let closestDistance = Infinity;
    for (const card of tree.querySelectorAll<HTMLElement>("[data-table-id]")) {
      const tableId = card.dataset.tableId;
      if (!tableId) continue;
      const r = card.getBoundingClientRect();
      const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
      const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
      const distance = Math.hypot(dx, dy);
      if (distance >= closestDistance) continue;
      closestDistance = distance;
      closest = {
        tableId,
        from: { x: r.right - box.left, y: r.top + r.height / 2 - box.top },
        to: { x: e.clientX - box.left, y: e.clientY - box.top },
      };
    }
    setTarget(closest);
  }

  return { treeRef, target, track, clear: () => setTarget(null) };
}
