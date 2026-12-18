"use client";

// The dashboard canvas: the tiled zone tree filling the window (Automatic size), floating items
// above it. While dragging, the zone under the pointer shows where a tiled drop lands.

import { IconClick, IconDragDrop, IconPlus } from "@tabler/icons-react";
import { useWorkspace } from "@/store/useWorkspace";
import type { Dashboard } from "@/lib/spec";
import FloatingLayer from "./FloatingLayer";
import ZoneView from "./ZoneView";
import { EmptyLayoutDrop } from "./ZoneDrop";
import type { DropHover } from "./drag";
import { LayoutContext, type LayoutInfo } from "./layoutContext";

const HOW_TO_ADD = [
  { icon: IconDragDrop, text: "Drag a sheet or an object from the left" },
  { icon: IconClick, text: "Double-click a sheet" },
  { icon: IconPlus, text: "Hover a sheet and click its +" },
];

export default function DashboardCanvas({
  dashboard,
  dragging,
  hover,
}: {
  dashboard: Dashboard;
  dragging: boolean;
  hover: DropHover | null;
}) {
  const sheets = useWorkspace((s) => s.sheets);
  const root = dashboard.layouts.default;
  const tiledCount = (root.children ?? []).filter((child) => !child.floating).length;
  const layout: LayoutInfo = { dashboardId: dashboard.id, rootId: root.id, sheets, dragging, hover };

  return (
    <LayoutContext.Provider value={layout}>
      <div data-dashboard-canvas className="flex h-full flex-col bg-pane p-3">
        <div data-layout-root className="relative flex min-h-0 flex-1 flex-col">
          {tiledCount === 0 && (
            <EmptyLayoutDrop containerId={root.id}>
              <div className="text-center">
                <p className="text-lg font-light">Build your dashboard</p>
                <ul className="mt-3 grid gap-2 text-left text-sm text-muted-foreground">
                  {HOW_TO_ADD.map(({ icon: Icon, text }) => (
                    <li key={text} className="flex items-center gap-2">
                      <Icon className="size-4 text-brand" />
                      {text}
                    </li>
                  ))}
                </ul>
              </div>
            </EmptyLayoutDrop>
          )}
          {tiledCount > 0 && <ZoneView zone={root} parent={null} />}
          <FloatingLayer root={root} />
        </div>
      </div>
    </LayoutContext.Provider>
  );
}
