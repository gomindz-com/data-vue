// The quick sort button's state and action for a bar chart: shown on single bar charts in the
// editor only. Dates keep time order; panes and dashboard tiles stay as they are.

import type { SeriesPlan } from "@/lib/charts/pickChart";
import type { SortDirection } from "@/lib/spec";
import { useWorkspace } from "@/store/useWorkspace";
import type { SortControl } from "./parts";

// Quick sort cycles: original order, largest first, smallest first, back to original
const NEXT_SORT: Record<"none" | SortDirection, SortDirection | undefined> = {
  none: "desc",
  desc: "asc",
  asc: undefined,
};

export function useSortControl(plan: SeriesPlan, fill: boolean): SortControl | undefined {
  const updatePill = useWorkspace((s) => s.updatePill);
  const isDate = plan.dimension.type === "date";
  if (plan.mark !== "bar" || plan.pane || isDate || fill) return undefined;
  const target = plan.sortTarget;
  return {
    direction: plan.sort,
    onToggle: () => {
      const next = NEXT_SORT[plan.sort ?? "none"];
      updatePill(target.shelf, target.index, { sort: next });
    },
  };
}
