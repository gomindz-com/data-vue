"use client";

// The thin bar at the very bottom: what's in the view, or the data source size.

import { useWorkspace } from "@/store/useWorkspace";

export default function StatusBar({ onSheet }: { onSheet: boolean }) {
  const dataset = useWorkspace((s) => s.dataset);
  const status = useWorkspace((s) => s.status);
  if (!dataset) return null;

  const parts = onSheet
    ? status
      ? [`${status.marks.toLocaleString()} marks`, status.detail, status.total].filter(Boolean)
      : ["No marks"]
    : [
        `${dataset.fields.length} fields`,
        `${dataset.rows.length.toLocaleString()} rows`,
      ];

  return (
    <footer className="flex h-6 shrink-0 items-center gap-6 border-t bg-pane px-3 text-xs text-muted-foreground tabular-nums">
      {parts.map((p) => (
        <span key={p}>{p}</span>
      ))}
    </footer>
  );
}
