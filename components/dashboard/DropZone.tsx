"use client";

// A place a dragged sheet can land. Rendered only while dragging; the hovered one shows a
// brand-coloured line exactly where the sheet will go.

import { useDroppable } from "@dnd-kit/core";
import type { DropTarget } from "@/lib/spec";
import { cn } from "@/lib/utils";
import type { DropZoneData } from "./drag";

export default function DropZone({
  id,
  target,
  className,
  line,
  children,
}: {
  id: string;
  target: DropTarget;
  className: string; // position and size of the zone
  line: string; // position and size of the line shown when hovered
  children?: React.ReactNode;
}) {
  const data: DropZoneData = { target };
  const { setNodeRef, isOver } = useDroppable({ id, data });
  return (
    <div ref={setNodeRef} data-drop-zone={id} className={cn(className, isOver && "bg-brand/10")}>
      {isOver && <span aria-hidden className={cn("pointer-events-none absolute bg-brand", line)} />}
      {children}
    </div>
  );
}

// A tile's two halves: dropping on the left half places the sheet before it, the right half after
export function TileDropZones({
  sheetId,
  rowId,
  index,
}: {
  sheetId: string;
  rowId: string;
  index: number; // the tile's position in its row
}) {
  return (
    <>
      <DropZone
        id={`left:${sheetId}`}
        target={{ kind: "beside", rowId, index }}
        className="absolute inset-y-0 left-0 z-20 w-1/2"
        line="inset-y-0 left-0 w-1"
      />
      <DropZone
        id={`right:${sheetId}`}
        target={{ kind: "beside", rowId, index: index + 1 }}
        className="absolute inset-y-0 right-0 z-20 w-1/2"
        line="inset-y-0 right-0 w-1"
      />
    </>
  );
}
