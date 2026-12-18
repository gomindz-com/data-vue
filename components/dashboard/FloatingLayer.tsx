"use client";

// Floating items, drawn above the tiled layout at their own pixel positions, so a window resize
// doesn't move them. The bar on top moves one; its corners resize it.

import { IconArrowsMove } from "@tabler/icons-react";
import { useWorkspace } from "@/store/useWorkspace";
import type { Zone, ZoneRect } from "@/lib/dashboard/zones";
import { cn } from "@/lib/utils";
import ZoneView from "./ZoneView";
import { ZONE_NAME } from "./drag";
import { useLayout } from "./layoutContext";
import { trackPointer } from "./trackPointer";

const MIN_WIDTH = 60;
const MIN_HEIGHT = 40;

type Corner = "nw" | "ne" | "sw" | "se";

// Which edges a corner drags: west and north move the box as they shrink it
const CORNER: Record<Corner, { west: boolean; north: boolean; place: string; cursor: string }> = {
  nw: { west: true, north: true, place: "-top-1 -left-1", cursor: "cursor-nwse-resize" },
  ne: { west: false, north: true, place: "-top-1 -right-1", cursor: "cursor-nesw-resize" },
  sw: { west: true, north: false, place: "-bottom-1 -left-1", cursor: "cursor-nesw-resize" },
  se: { west: false, north: false, place: "-right-1 -bottom-1", cursor: "cursor-nwse-resize" },
};

function FloatingFrame({ zone, label }: { zone: Zone; label: string }) {
  const { dashboardId } = useLayout();
  const setZoneRect = useWorkspace((s) => s.setZoneRect);
  const start: ZoneRect = { x: zone.x, y: zone.y, width: zone.width, height: zone.height };

  // One move or resize: writes the frame's style while dragging, commits once on release
  function track(e: React.PointerEvent, corner: Corner | null) {
    e.stopPropagation();
    const frame = (e.currentTarget as HTMLElement).closest("[data-floating]") as HTMLElement;
    let rect = start;
    trackPointer(
      e,
      (dx, dy) => {
        rect = { ...start, x: start.x + dx, y: start.y + dy };
        if (corner) {
          const edges = CORNER[corner];
          let width = start.width + dx;
          let height = start.height + dy;
          if (edges.west) width = start.width - dx;
          if (edges.north) height = start.height - dy;
          width = Math.max(width, MIN_WIDTH);
          height = Math.max(height, MIN_HEIGHT);
          let x = start.x;
          let y = start.y;
          if (edges.west) x = start.x + start.width - width;
          if (edges.north) y = start.y + start.height - height;
          rect = { x, y, width, height };
        }
        frame.style.left = `${rect.x}px`;
        frame.style.top = `${rect.y}px`;
        frame.style.width = `${rect.width}px`;
        frame.style.height = `${rect.height}px`;
      },
      () => {
        if (rect !== start) setZoneRect(dashboardId, zone.id, rect);
      },
    );
  }

  return (
    <div
      data-floating={zone.id}
      className="group/float pointer-events-auto absolute flex flex-col shadow-md"
      style={{ left: zone.x, top: zone.y, width: zone.width, height: zone.height }}
    >
      <button
        type="button"
        aria-label={`Move ${label}`}
        title="Drag to move"
        onPointerDown={(e) => track(e, null)}
        className="absolute -top-5 left-0 z-20 flex h-5 cursor-move touch-none items-center gap-1 rounded-t-sm bg-brand px-1.5 text-xs text-white opacity-0 group-hover/float:opacity-100"
      >
        <IconArrowsMove className="size-3" />
        {label}
      </button>
      <ZoneView zone={zone} parent={null} />
      {(Object.keys(CORNER) as Corner[]).map((corner) => (
        <span
          key={corner}
          role="separator"
          aria-label={`Resize ${label} from the ${corner} corner`}
          onPointerDown={(e) => track(e, corner)}
          className={cn(
            "absolute z-20 size-2.5 touch-none border border-brand bg-background opacity-0 group-hover/float:opacity-100",
            CORNER[corner].place,
            CORNER[corner].cursor,
          )}
        />
      ))}
    </div>
  );
}

export default function FloatingLayer({ root }: { root: Zone }) {
  const { sheets } = useLayout();
  const floating = (root.children ?? []).filter((child) => child.floating);
  return (
    <div className="pointer-events-none absolute inset-0 z-30">
      {floating.map((zone) => {
        const sheet = sheets.find((s) => s.id === zone.ref);
        let label = ZONE_NAME[zone.kind];
        if (sheet) label = sheet.name;
        return <FloatingFrame key={zone.id} zone={zone} label={label} />;
      })}
    </div>
  );
}
