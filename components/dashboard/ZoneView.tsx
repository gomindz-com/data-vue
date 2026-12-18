"use client";

// One zone of a dashboard, drawn recursively. A container is a flex row or column whose tiled
// children grow by their weights, with a splitter between each pair. An empty container the
// user added waits for items, as in Tableau.

import { Fragment } from "react";
import type { Zone, ZoneSide } from "@/lib/dashboard/zones";
import { cn } from "@/lib/utils";
import Splitter from "./Splitter";
import ZoneLeaf from "./ZoneLeaf";
import ZoneMenu from "./ZoneMenu";
import { EmptyLayoutDrop } from "./ZoneDrop";
import { ZONE_NAME } from "./drag";
import { useLayout } from "./layoutContext";
import { zoneBox } from "./zoneBox";

// A drop on a container's outer edge: a band along that whole edge
const EDGE_BAND: Record<ZoneSide, string> = {
  left: "inset-y-0 left-0 w-6",
  right: "inset-y-0 right-0 w-6",
  top: "inset-x-0 top-0 h-6",
  bottom: "inset-x-0 bottom-0 h-6",
};

export default function ZoneView({ zone, parent }: { zone: Zone; parent: Zone | null }) {
  const { dashboardId, selectedId, select, hover } = useLayout();
  if (!zone.children) return <ZoneLeaf zone={zone} parent={parent} />;

  const tiled = zone.children.filter((child) => !child.floating);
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
          "relative flex min-h-0 min-w-0 flex-1",
          zone.kind === "horizontal" ? "flex-row" : "flex-col",
          selectedId === zone.id && "outline-2 -outline-offset-2 outline-brand",
        )}
        style={box.inner}
      >
        {tiled.length === 0 && (
          <EmptyLayoutDrop containerId={zone.id}>
            <p className="text-sm text-muted-foreground">
              {ZONE_NAME[zone.kind]} container: drop items here
            </p>
            <div className="absolute top-1 right-1">
              <ZoneMenu zone={zone} parent={parent} label={ZONE_NAME[zone.kind]} />
            </div>
          </EmptyLayoutDrop>
        )}
        {hover?.zoneId === zone.id && (
          <span
            aria-hidden
            data-drop-side={hover.side}
            className={cn(
              "pointer-events-none absolute z-30 bg-foreground/15 ring-1 ring-foreground/30 ring-inset",
              EDGE_BAND[hover.side],
            )}
          />
        )}
        {tiled.map((child, i) => (
          <Fragment key={child.id}>
            {i > 0 && <Splitter dashboardId={dashboardId} container={zone} index={i} />}
            <ZoneView zone={child} parent={zone} />
          </Fragment>
        ))}
      </div>
    </div>
  );
}
