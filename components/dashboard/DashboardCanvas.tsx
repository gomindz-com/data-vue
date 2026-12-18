"use client";

// The dashboard canvas: the tiled zone tree, floating items above it, in a box sized by the
// dashboard's Size (fixed, a range, or the window). The canvas scrolls when the box is bigger.
// Clicking the canvas outside every zone clears the selection.

import type { CSSProperties } from "react";
import { IconClick, IconDragDrop, IconPlus } from "@tabler/icons-react";
import type { Dashboard } from "@/lib/spec";
import FloatingLayer from "./FloatingLayer";
import ZoneView from "./ZoneView";
import { EmptyLayoutDrop } from "./ZoneDrop";
import { useLayout } from "./layoutContext";
import { cn } from "@/lib/utils";

const HOW_TO_ADD = [
  { icon: IconDragDrop, text: "Drag a sheet or an object from the left" },
  { icon: IconClick, text: "Double-click a sheet" },
  { icon: IconPlus, text: "Hover a sheet and click its +" },
];

export default function DashboardCanvas({ dashboard }: { dashboard: Dashboard }) {
  const { select } = useLayout();
  const root = dashboard.layouts.default;
  const tiledCount = (root.children ?? []).filter((child) => !child.floating).length;
  const size = dashboard.size;

  // Percentages are of the canvas's inner box, so Automatic and Range follow the window
  let box: CSSProperties = { width: "100%", height: "100%" };
  if (size.mode === "fixed") box = { width: size.width, height: size.height };
  if (size.mode === "range") {
    box = {
      width: "100%",
      height: "100%",
      minWidth: size.min[0],
      minHeight: size.min[1],
      maxWidth: size.max[0],
      maxHeight: size.max[1],
    };
  }

  return (
    <div
      data-dashboard-canvas
      className="dot-grid h-full overflow-auto bg-pane p-2.5"
      onClick={() => select(null)}
    >
      <div
        data-layout-root
        data-size-mode={size.mode}
        className={cn(
          "relative mx-auto flex flex-col",
          size.mode !== "automatic" && "bg-background shadow-md ring-1 ring-border/60",
        )}
        style={box}
      >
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
