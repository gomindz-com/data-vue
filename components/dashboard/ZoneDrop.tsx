"use client";

// Drop areas, shown only while dragging. Over a zone, the half nearest the pointer turns grey:
// the dragged sheet lands on that side, as in Tableau.

import { useDroppable } from "@dnd-kit/core";
import type { ZoneSide } from "@/lib/dashboard/zones";
import { cn } from "@/lib/utils";
import type { DropData, DropHover } from "./drag";

const SIDE_AREA: Record<ZoneSide, string> = {
  left: "inset-y-0 left-0 w-1/2",
  right: "inset-y-0 right-0 w-1/2",
  top: "inset-x-0 top-0 h-1/2",
  bottom: "inset-x-0 bottom-0 h-1/2",
};

export default function ZoneDrop({ zoneId, hover }: { zoneId: string; hover: DropHover | null }) {
  const data: DropData = { kind: "zone", zoneId };
  const { setNodeRef } = useDroppable({ id: `zone:${zoneId}`, data });
  let side: ZoneSide | null = null;
  if (hover && hover.zoneId === zoneId) side = hover.side;

  return (
    <div ref={setNodeRef} data-drop-zone={zoneId} className="absolute inset-0 z-20">
      {side && (
        <span
          aria-hidden
          data-drop-side={side}
          className={cn(
            "pointer-events-none absolute bg-foreground/15 ring-1 ring-foreground/30 ring-inset",
            SIDE_AREA[side],
          )}
        />
      )}
    </div>
  );
}

// An empty container (the whole canvas, for an empty dashboard): an item dropped anywhere fills it
export function EmptyLayoutDrop({
  containerId,
  children,
}: {
  containerId: string;
  children: React.ReactNode;
}) {
  const data: DropData = { kind: "empty", containerId };
  const { setNodeRef, isOver } = useDroppable({ id: `empty:${containerId}`, data });
  return (
    <div
      ref={setNodeRef}
      data-drop-zone="empty"
      className={cn(
        "relative grid min-h-0 flex-1 place-items-center border-2 border-dashed",
        isOver && "bg-brand/10",
      )}
    >
      {children}
    </div>
  );
}
