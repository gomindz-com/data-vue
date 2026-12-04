"use client";

// One sheet on the dashboard: its chart, read-only. On hover: a grip to move it, Go to sheet, Remove.

import { useDraggable } from "@dnd-kit/core";
import { IconArrowUpRight, IconGripVertical, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import ChartRenderer from "@/components/charts/ChartRenderer";
import { useWorkspace } from "@/store/useWorkspace";
import type { Sheet } from "@/lib/spec";
import { cn } from "@/lib/utils";
import type { DashboardDrag } from "./drag";

export default function DashboardTile({
  sheet,
  dashboardId,
}: {
  sheet: Sheet;
  dashboardId: string;
}) {
  const setActiveSheet = useWorkspace((s) => s.setActiveSheet);
  const removeFromDashboard = useWorkspace((s) => s.removeFromDashboard);
  const drag: DashboardDrag = { kind: "move", sheetId: sheet.id, sheetName: sheet.name };
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `move:${sheet.id}`,
    data: drag,
  });

  const actions = (
    <div className="flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
      <Button
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        variant="ghost"
        size="icon-xs"
        aria-label={`Move ${sheet.name}`}
        title="Drag to move"
        className="cursor-grab"
      >
        <IconGripVertical />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Go to ${sheet.name}`}
        title="Go to sheet"
        onClick={() => setActiveSheet(sheet.id)}
      >
        <IconArrowUpRight />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Remove ${sheet.name} from the dashboard`}
        title="Remove from dashboard"
        onClick={() => removeFromDashboard(dashboardId, sheet.id)}
      >
        <IconX />
      </Button>
    </div>
  );

  return (
    <div data-tile={sheet.name} className={cn("group h-full min-h-0 min-w-0", isDragging && "opacity-40")}>
      <ChartRenderer sheet={sheet} variant="tile" actions={actions} />
    </div>
  );
}
