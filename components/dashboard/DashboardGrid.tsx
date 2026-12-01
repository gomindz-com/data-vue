"use client";

// The canvas: an automatic grid of up to 4 tiles that fills the window.
// While a sheet is dragged over it, a dashed slot shows exactly where the sheet will land.

import { useDroppable } from "@dnd-kit/core";
import { IconClick, IconDragDrop, IconPlus } from "@tabler/icons-react";
import { useWorkspace } from "@/store/useWorkspace";
import type { Dashboard } from "@/lib/spec";
import { cn } from "@/lib/utils";
import DashboardTile from "./DashboardTile";

export const CANVAS_ID = "dashboard-canvas";

const HOW_TO_ADD = [
  { icon: IconDragDrop, text: "Drag a sheet from the Sheets list" },
  { icon: IconClick, text: "Double-click a sheet" },
  { icon: IconPlus, text: "Hover a sheet and click its +" },
];

// 1 fills the canvas, 2 side by side, 3 is two on top and one across the bottom, 4 is 2×2
const GRID: Record<number, string> = {
  1: "grid-cols-1 grid-rows-1",
  2: "grid-cols-2 grid-rows-1",
  3: "grid-cols-2 grid-rows-2 [&>*:nth-child(3)]:col-span-2",
  4: "grid-cols-2 grid-rows-2",
};

export default function DashboardGrid({
  dashboard,
  draggingName,
}: {
  dashboard: Dashboard;
  draggingName: string | null; // the sheet being dragged, if any
}) {
  const sheets = useWorkspace((s) => s.sheets);
  const { setNodeRef, isOver } = useDroppable({ id: CANVAS_ID });
  const showGhost = isOver && draggingName !== null;
  const placed = dashboard.sheetIds
    .map((id) => sheets.find((sheet) => sheet.id === id))
    .filter((sheet) => sheet !== undefined);
  const slotCount = placed.length + (showGhost ? 1 : 0);

  if (slotCount === 0) {
    return (
      <div ref={setNodeRef} className="h-full bg-pane p-3">
        <div
          className={cn(
            "grid h-full place-items-center border-2 border-dashed",
            draggingName && "border-brand bg-brand/10"
          )}
        >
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
        </div>
      </div>
    );
  }

  return (
    <div ref={setNodeRef} className={cn("grid h-full gap-2 bg-pane p-3", GRID[slotCount])}>
      {placed.map((sheet) => (
        <DashboardTile key={sheet.id} sheet={sheet} dashboardId={dashboard.id} />
      ))}
      {showGhost && (
        <div className="grid place-items-center border-2 border-dashed border-brand bg-brand/10 text-sm text-brand">
          Drop to add {draggingName}
        </div>
      )}
    </div>
  );
}
