"use client";

// One sheet on the dashboard: its chart, read-only, with Go to sheet and Remove on hover

import { IconArrowUpRight, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import ChartRenderer from "@/components/charts/ChartRenderer";
import { useWorkspace } from "@/store/useWorkspace";
import type { Sheet } from "@/lib/spec";

export default function DashboardTile({
  sheet,
  dashboardId,
}: {
  sheet: Sheet;
  dashboardId: string;
}) {
  const setActiveSheet = useWorkspace((s) => s.setActiveSheet);
  const removeFromDashboard = useWorkspace((s) => s.removeFromDashboard);

  const actions = (
    <div className="flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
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
    <div data-tile={sheet.name} className="group h-full min-h-0 min-w-0">
      <ChartRenderer sheet={sheet} variant="tile" actions={actions} />
    </div>
  );
}
