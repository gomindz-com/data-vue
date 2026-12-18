"use client";

// The thin bar at the very bottom: what's in the view, the dashboard's sheet count,
// or the data source size.

import { useWorkspace } from "@/store/useWorkspace";
import { sheetIdsOf } from "@/lib/spec";
import type { WorkbookView } from "./WorkbookShell";

export default function StatusBar({ view }: { view: WorkbookView }) {
  const dataset = useWorkspace((s) => s.dataset);
  const status = useWorkspace((s) => s.status);
  const dashboardSheets = useWorkspace((s) => {
    const dashboard = s.dashboards.find((d) => d.id === s.activeDashboardId);
    if (!dashboard) return 0;
    return sheetIdsOf(dashboard).length;
  });
  if (!dataset) return null;

  const fieldCount = dataset.fields.filter((f) => !f.isCount).length;
  let parts = [`${fieldCount} fields`, `${dataset.rowCount.toLocaleString()} rows`];
  if (view === "sheet" && status) {
    const marks = status.marks === 1 ? "1 mark" : `${status.marks.toLocaleString()} marks`;
    parts = [marks, status.detail, status.total].filter(Boolean);
  } else if (view === "sheet") {
    parts = ["No marks"];
  } else if (view === "dashboard") {
    parts = [dashboardSheets === 1 ? "1 sheet" : `${dashboardSheets} sheets`];
  }

  return (
    <footer className="flex h-6 shrink-0 items-center gap-6 border-t bg-pane px-3 text-xs text-muted-foreground tabular-nums">
      {parts.map((p) => (
        <span key={p}>{p}</span>
      ))}
    </footer>
  );
}
