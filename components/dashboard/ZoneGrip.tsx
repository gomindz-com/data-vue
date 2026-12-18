"use client";

// The grip that drags a tiled zone to a new place (Shift or the Floating toggle floats it)

import { useDraggable } from "@dnd-kit/core";
import { IconGripVertical } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import type { DashboardDrag } from "./drag";

export default function ZoneGrip({ zoneId, label }: { zoneId: string; label: string }) {
  const drag: DashboardDrag = { kind: "move", zoneId, sheetName: label };
  const { attributes, listeners, setNodeRef } = useDraggable({ id: `move:${zoneId}`, data: drag });
  return (
    <Button
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      variant="ghost"
      size="icon-xs"
      aria-label={`Move ${label}`}
      title="Drag to move"
      className="cursor-grab"
    >
      <IconGripVertical />
    </Button>
  );
}
