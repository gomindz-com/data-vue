"use client";

// The dashboard canvas: rows of tiles, top to bottom, scrolling when taller than the window.
// While a sheet or tile is dragged, drop zones appear on tile edges, between rows and at the end.

import { IconClick, IconDragDrop, IconPlus } from "@tabler/icons-react";
import { useWorkspace } from "@/store/useWorkspace";
import type { Dashboard } from "@/lib/spec";
import DashboardRow from "./DashboardRow";
import DropZone from "./DropZone";

const HOW_TO_ADD = [
  { icon: IconDragDrop, text: "Drag a sheet from the Sheets list" },
  { icon: IconClick, text: "Double-click a sheet" },
  { icon: IconPlus, text: "Hover a sheet and click its +" },
];

export default function DashboardCanvas({
  dashboard,
  dragging,
}: {
  dashboard: Dashboard;
  dragging: boolean; // a sheet or tile is being dragged
}) {
  const sheets = useWorkspace((s) => s.sheets);
  const endTarget = { kind: "newRow", index: dashboard.rows.length } as const;

  if (dashboard.rows.length === 0) {
    return (
      <div className="h-full bg-pane p-3">
        <DropZone
          id="empty"
          target={endTarget}
          className="relative grid h-full place-items-center border-2 border-dashed"
          line="inset-0 opacity-0"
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
        </DropZone>
      </div>
    );
  }

  return (
    <div data-dashboard-canvas className="h-full overflow-y-auto bg-pane p-3">
      <div className="flex min-h-full flex-col">
        {dashboard.rows.map((row, index) => (
          <DashboardRow
            key={row.id}
            dashboardId={dashboard.id}
            row={row}
            index={index}
            sheets={sheets}
            dragging={dragging}
          />
        ))}
        {/* The space below the last row takes a new row; it shows only while dragging */}
        <div className="relative min-h-20 flex-1">
          {dragging && (
            <DropZone
              id="end"
              target={endTarget}
              className="absolute inset-0 grid place-items-center border-2 border-dashed text-sm text-muted-foreground"
              line="inset-x-0 top-0 h-1"
            >
              New row
            </DropZone>
          )}
        </div>
      </div>
    </div>
  );
}
