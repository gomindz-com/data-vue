"use client";

// One zone of a dashboard, drawn recursively. A container is a flex row or column whose tiled
// children grow by their weights, with a splitter between each pair. An empty container the
// user added waits for items, as in Tableau.

import { Fragment } from "react";
import type { Zone } from "@/lib/dashboard/zones";
import { cn } from "@/lib/utils";
import Splitter from "./Splitter";
import ZoneLeaf from "./ZoneLeaf";
import ZoneMenu from "./ZoneMenu";
import { EmptyLayoutDrop } from "./ZoneDrop";
import { ZONE_NAME } from "./drag";
import { useLayout } from "./layoutContext";

export default function ZoneView({ zone, parent }: { zone: Zone; parent: Zone | null }) {
  const { dashboardId } = useLayout();
  if (!zone.children) return <ZoneLeaf zone={zone} parent={parent} />;

  const tiled = zone.children.filter((child) => !child.floating);
  return (
    <div
      data-zone={zone.id}
      data-zone-kind={zone.kind}
      data-zone-slot
      className={cn(
        "group/zone relative flex min-h-0 min-w-0",
        zone.kind === "horizontal" ? "flex-row" : "flex-col",
      )}
      style={{ flex: `${zone.weight} 1 0` }}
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
      {tiled.map((child, i) => (
        <Fragment key={child.id}>
          {i > 0 && <Splitter dashboardId={dashboardId} container={zone} index={i} />}
          <ZoneView zone={child} parent={zone} />
        </Fragment>
      ))}
    </div>
  );
}
