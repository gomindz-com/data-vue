"use client";

// A zone with no children: a sheet's tile, text, an image or a blank. Objects show a grip and
// their menu on hover; a sheet's tile carries the same buttons in its header. A click selects it
// for the Layout pane.

import type { Zone } from "@/lib/dashboard/zones";
import { cn } from "@/lib/utils";
import DashboardTile from "./DashboardTile";
import ImageZone from "./ImageZone";
import TextZone from "./TextZone";
import ZoneDrop from "./ZoneDrop";
import ZoneGrip from "./ZoneGrip";
import ZoneMenu from "./ZoneMenu";
import { zoneLabel } from "./drag";
import { useLayout } from "./layoutContext";
import { zoneBox } from "./zoneBox";

export default function ZoneLeaf({ zone, parent }: { zone: Zone; parent: Zone | null }) {
  const { dashboardId, sheets, dragging, hover, selectedId, select } = useLayout();
  const sheet = sheets.find((s) => s.id === zone.ref);
  const label = zoneLabel(zone, sheets);
  const box = zoneBox(zone);

  return (
    <div
      data-zone={zone.id}
      data-zone-kind={zone.kind}
      data-zone-slot
      className="flex min-h-0 min-w-0"
      style={{ flex: `${zone.weight} 1 0`, ...box.outer }}
      onClick={(e) => {
        e.stopPropagation();
        select(zone.id);
      }}
    >
      <div
        data-zone-box
        className={cn(
          "group/zone relative min-h-0 min-w-0 flex-1",
          (zone.kind === "text" || zone.kind === "image") && "border bg-card",
          zone.kind === "blank" && "hover:outline-1 hover:outline-dashed hover:outline-border",
          selectedId === zone.id && "outline-2 -outline-offset-2 outline-brand",
        )}
        style={box.inner}
      >
        {sheet && <DashboardTile sheet={sheet} zone={zone} parent={parent} />}
        {zone.kind === "text" && <TextZone zone={zone} dashboardId={dashboardId} />}
        {zone.kind === "image" && <ImageZone zone={zone} dashboardId={dashboardId} />}
        {zone.kind !== "worksheet" && (
          <div className="absolute top-1 right-1 z-10 flex rounded-md bg-background/90 opacity-0 shadow-sm group-hover/zone:opacity-100 focus-within:opacity-100">
            {!zone.floating && <ZoneGrip zoneId={zone.id} label={label} />}
            <ZoneMenu zone={zone} parent={parent} label={label} />
          </div>
        )}
        {/* Nothing lands beside a floating zone: it sits outside the tiled layout */}
        {dragging && !zone.floating && <ZoneDrop zoneId={zone.id} hover={hover} />}
      </div>
    </div>
  );
}
