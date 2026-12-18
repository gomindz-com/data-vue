"use client";

// Tableau's Objects: containers, text, an image and a blank, dragged onto the canvas or
// double-clicked to add at the end. The Tiled / Floating toggle sets how new items land.

import { useDraggable } from "@dnd-kit/core";
import {
  IconLayoutColumns,
  IconLayoutRows,
  IconPhoto,
  IconSquare,
  IconTypography,
} from "@tabler/icons-react";
import { useWorkspace } from "@/store/useWorkspace";
import type { Placement, ZoneKind } from "@/lib/dashboard/zones";
import { cn } from "@/lib/utils";
import { ZONE_NAME, type DashboardDrag } from "./drag";

const OBJECTS: { kind: ZoneKind; icon: typeof IconPhoto }[] = [
  { kind: "horizontal", icon: IconLayoutColumns },
  { kind: "vertical", icon: IconLayoutRows },
  { kind: "text", icon: IconTypography },
  { kind: "image", icon: IconPhoto },
  { kind: "blank", icon: IconSquare },
];

function ObjectItem({
  kind,
  icon: Icon,
  onAdd,
}: {
  kind: ZoneKind;
  icon: typeof IconPhoto;
  onAdd: () => void;
}) {
  const drag: DashboardDrag = { kind: "object", object: kind, sheetName: ZONE_NAME[kind] };
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `object:${kind}`,
    data: drag,
  });
  return (
    <li
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-label={`${ZONE_NAME[kind]} object: drag onto the dashboard`}
      onDoubleClick={onAdd}
      className={cn(
        "flex cursor-grab items-center gap-2 px-3 py-1 text-sm hover:bg-muted",
        isDragging && "opacity-40",
      )}
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      {ZONE_NAME[kind]}
    </li>
  );
}

export default function ObjectsList({
  dashboardId,
  newFloating,
  onNewFloatingChange,
}: {
  dashboardId: string;
  newFloating: boolean;
  onNewFloatingChange: (floating: boolean) => void;
}) {
  const addObject = useWorkspace((s) => s.addObject);
  let placement: Placement = { kind: "tiled", target: null };
  if (newFloating) placement = { kind: "floating", x: 24, y: 24 };

  return (
    <section aria-label="Objects" className="border-t">
      <h2 className="px-3 pt-3 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Objects
      </h2>
      <ul>
        {OBJECTS.map(({ kind, icon }) => (
          <ObjectItem
            key={kind}
            kind={kind}
            icon={icon}
            onAdd={() => addObject(dashboardId, kind, placement)}
          />
        ))}
      </ul>
      <div role="group" aria-label="New items" className="m-3 grid grid-cols-2 border text-sm">
        <button
          type="button"
          aria-pressed={!newFloating}
          onClick={() => onNewFloatingChange(false)}
          className={cn("py-1", !newFloating && "bg-brand text-white")}
        >
          Tiled
        </button>
        <button
          type="button"
          aria-pressed={newFloating}
          onClick={() => onNewFloatingChange(true)}
          className={cn("py-1", newFloating && "bg-brand text-white")}
        >
          Floating
        </button>
      </div>
    </section>
  );
}
