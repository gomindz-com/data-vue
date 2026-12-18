"use client";

// The dashboard canvas: the tiled zone tree filling the window (Automatic size), floating items
// above it. Clicking the canvas outside every zone clears the selection.

import { IconClick, IconDragDrop, IconPlus } from "@tabler/icons-react";
import type { Dashboard } from "@/lib/spec";
import FloatingLayer from "./FloatingLayer";
import ZoneView from "./ZoneView";
import { EmptyLayoutDrop } from "./ZoneDrop";
import { useLayout } from "./layoutContext";

const HOW_TO_ADD = [
  { icon: IconDragDrop, text: "Drag a sheet or an object from the left" },
  { icon: IconClick, text: "Double-click a sheet" },
  { icon: IconPlus, text: "Hover a sheet and click its +" },
];

export default function DashboardCanvas({ dashboard }: { dashboard: Dashboard }) {
  const { select } = useLayout();
  const root = dashboard.layouts.default;
  const tiledCount = (root.children ?? []).filter((child) => !child.floating).length;

  return (
    <div
      data-dashboard-canvas
      className="flex h-full flex-col bg-pane p-3"
      onClick={() => select(null)}
    >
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
  );
}
