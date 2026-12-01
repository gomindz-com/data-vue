"use client";

// The thin bar at the very bottom: what's in the view, the dashboard's sheet count,
// or the data source size.

import { useWorkspace } from "@/store/useWorkspace";
import type { WorkbookView } from "./WorkbookShell";

export default function StatusBar({ view }: { view: WorkbookView }) {
  const dataset = useWorkspace((s) => s.dataset);
  const status = useWorkspace((s) => s.status);
  const dashboardSheets = useWorkspace(
    (s) => s.dashboards.find((d) => d.id === s.activeDashboardId)?.sheetIds.length ?? 0
  );
  if (!dataset) return null;

  let parts = [`${dataset.fields.length} fields`, `${dataset.rows.length.toLocaleString()} rows`];
  if (view === "sheet" && status) {
    parts = [`${status.marks.toLocaleString()} marks`, status.detail, status.total].filter(Boolean);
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
