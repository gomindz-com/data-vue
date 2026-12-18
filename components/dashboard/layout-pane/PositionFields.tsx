"use client";

// Floating and the item's x, y, w, h. A floating item edits its box directly; a tiled one shows
// the size it's drawn at, read-only, as Tableau does.

import { useEffect, useState } from "react";
import { useWorkspace } from "@/store/useWorkspace";
import type { Zone, ZoneRect } from "@/lib/dashboard/zones";
import { useLayout } from "../layoutContext";
import { zoneRectInLayout } from "../layoutRect";
import { NumberField } from "./fields";

// The tiled item's drawn box, re-read when it or the canvas resizes, or the layout changes
function useDrawnRect(zone: Zone): ZoneRect | null {
  const [rect, setRect] = useState<ZoneRect | null>(null);
  useEffect(() => {
    const element = document.querySelector(`[data-zone="${zone.id}"]`);
    const layout = document.querySelector("[data-layout-root]");
    if (!element || !layout) return;
    const observer = new ResizeObserver(() => setRect(zoneRectInLayout(zone.id)));
    observer.observe(element);
    observer.observe(layout);
    return () => observer.disconnect();
  }, [zone]);
  return rect;
}

export default function PositionFields({ zone, isRoot }: { zone: Zone; isRoot: boolean }) {
  const { dashboardId } = useLayout();
  const setFloating = useWorkspace((s) => s.setFloating);
  const setZoneRect = useWorkspace((s) => s.setZoneRect);
  const drawn = useDrawnRect(zone);

  let rect: ZoneRect = { x: zone.x, y: zone.y, width: zone.width, height: zone.height };
  if (!zone.floating && drawn) rect = drawn;
  const edit = (patch: Partial<ZoneRect>) =>
    setZoneRect(dashboardId, zone.id, { ...rect, ...patch });

  return (
    <section className="grid gap-2">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-brand"
          checked={zone.floating}
          disabled={isRoot}
          onChange={() => {
            const current = zoneRectInLayout(zone.id);
            if (current) setFloating(dashboardId, zone.id, !zone.floating, current);
          }}
        />
        Floating
      </label>
      <div className="grid grid-cols-4 gap-1.5">
        <NumberField
          label="x"
          value={rect.x}
          min={-10000}
          readOnly={!zone.floating}
          onCommit={(x) => edit({ x })}
        />
        <NumberField
          label="y"
          value={rect.y}
          min={-10000}
          readOnly={!zone.floating}
          onCommit={(y) => edit({ y })}
        />
        <NumberField
          label="w"
          value={rect.width}
          min={60}
          readOnly={!zone.floating}
          onCommit={(width) => edit({ width })}
        />
        <NumberField
          label="h"
          value={rect.height}
          min={40}
          readOnly={!zone.floating}
          onCommit={(height) => edit({ height })}
        />
      </div>
    </section>
  );
}
