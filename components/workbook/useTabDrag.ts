"use client";

import { useState } from "react";

// Drag a tab onto another to move it there. Sheets and dashboards keep separate lists in the
// store, so each kind has its own drag type and a sheet can't land among dashboards.
export function useTabDrag(
  kind: "sheet" | "dashboard",
  move: (id: string, toIndex: number) => void,
) {
  const [overId, setOverId] = useState<string | null>(null);
  const type = `application/x-datavue-${kind}`;

  // index: the tab's place in the store's full list (hidden sheets included)
  function dragProps(id: string, index: number) {
    return {
      draggable: true,
      onDragStart: (e: React.DragEvent) => {
        e.dataTransfer.setData(type, id);
        e.dataTransfer.effectAllowed = "move";
      },
      onDragOver: (e: React.DragEvent) => {
        if (!e.dataTransfer.types.includes(type)) return;
        e.preventDefault();
        setOverId(id);
      },
      onDragLeave: () => setOverId(null),
      onDragEnd: () => setOverId(null),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        setOverId(null);
        const dragged = e.dataTransfer.getData(type);
        if (dragged && dragged !== id) move(dragged, index);
      },
    };
  }

  return { overId, dragProps };
}
