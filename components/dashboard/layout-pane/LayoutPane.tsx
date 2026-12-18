"use client";

// Tableau's Layout tab: the selected item's title, position and box, then the item hierarchy

import { useWorkspace } from "@/store/useWorkspace";
import { findZone } from "@/lib/dashboard/zones";
import type { Dashboard } from "@/lib/spec";
import { zoneLabel } from "../drag";
import { useLayout } from "../layoutContext";
import BoxFields from "./BoxFields";
import ItemTree from "./ItemTree";
import PositionFields from "./PositionFields";

export default function LayoutPane({ dashboard }: { dashboard: Dashboard }) {
  const { sheets, selectedId } = useLayout();
  const editZone = useWorkspace((s) => s.editZone);
  const root = dashboard.layouts.default;
  let zone = null;
  if (selectedId) zone = findZone(root, selectedId);

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {!zone && (
        <p className="px-3 py-4 text-sm text-muted-foreground">
          Select an item on the dashboard, or below, to lay it out.
        </p>
      )}
      {zone && (
        <section aria-label="Selected item" className="grid gap-4 border-b px-3 py-3">
          <h3 className="truncate text-sm font-semibold">{zoneLabel(zone, sheets)}</h3>
          {zone.kind === "worksheet" && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-brand"
                checked={zone.showTitle}
                onChange={(e) => {
                  if (zone) editZone(dashboard.id, zone.id, { showTitle: e.target.checked });
                }}
              />
              Show title
            </label>
          )}
          <PositionFields key={zone.id} zone={zone} isRoot={zone.id === root.id} />
          <BoxFields key={`box-${zone.id}`} zone={zone} />
        </section>
      )}
      <ItemTree root={root} />
    </div>
  );
}
