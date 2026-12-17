// The notes over a chart: what the plan couldn't show, and what the view cut short

import type { ChartPlan } from "@/lib/charts/pickChart";
import type { ColorScale } from "@/lib/charts/palette";
import { MAX_POINTS } from "@/lib/query/compile";
import type { ChartView } from "@/lib/query/types";

export function chartNotes(
  plan: ChartPlan,
  planNotes: string[],
  view: ChartView,
  scale: ColorScale,
): string[] {
  const notes = [...planNotes, ...view.notes];
  if (plan.type !== "scatter" && plan.type !== "card" && plan.pane && view.panes) {
    const { panes, count } = view.panes;
    if (count > panes.length) {
      notes.push(
        `Showing the first ${panes.length} of ${count} ${plan.pane.field.name} values. Filter ${plan.pane.field.name} to choose which.`,
      );
    }
  }
  if (view.points && view.pointTotal > view.points.length) {
    notes.push(
      `Showing the first ${MAX_POINTS.toLocaleString()} of ${view.pointTotal.toLocaleString()} points. Filter the data to see the rest.`,
    );
  }
  if (plan.type === "scatter" && plan.color && scale.names.length > 3) {
    notes.push(
      `${plan.color.name} has ${scale.names.length} values. More than 3 colors are hard to tell apart in a scatter plot; try filtering it.`,
    );
  }
  return notes;
}
