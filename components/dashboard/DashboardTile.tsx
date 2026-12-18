"use client";

// One sheet on the dashboard: its chart, read-only. On hover: a grip to move it (tiled only),
// Go to sheet, the zone menu, Remove.

import { IconArrowUpRight, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import ChartRenderer from "@/components/charts/ChartRenderer";
import { useWorkspace } from "@/store/useWorkspace";
import type { Zone } from "@/lib/dashboard/zones";
import type { Sheet } from "@/lib/spec";
import ZoneGrip from "./ZoneGrip";
import ZoneMenu from "./ZoneMenu";
import { useLayout } from "./layoutContext";

export default function DashboardTile({
  sheet,
  zone,
  parent,
}: {
  sheet: Sheet;
  zone: Zone;
  parent: Zone | null;
}) {
  const { dashboardId } = useLayout();
  const setActiveSheet = useWorkspace((s) => s.setActiveSheet);
  const removeZone = useWorkspace((s) => s.removeZone);

  const actions = (
    <div className="flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100">
      {!zone.floating && <ZoneGrip zoneId={zone.id} label={sheet.name} />}
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Go to ${sheet.name}`}
        title="Go to sheet"
        onClick={() => setActiveSheet(sheet.id)}
      >
        <IconArrowUpRight />
      </Button>
      <ZoneMenu zone={zone} parent={parent} label={sheet.name} />
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Remove ${sheet.name} from the dashboard`}
        title="Remove from dashboard"
        onClick={() => removeZone(dashboardId, zone.id)}
      >
        <IconX />
      </Button>
    </div>
  );

  return (
    <div data-tile={sheet.name} className="group h-full min-h-0 min-w-0">
      <ChartRenderer sheet={sheet} variant="tile" actions={actions} showTitle={zone.showTitle} />
    </div>
  );
}
