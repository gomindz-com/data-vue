"use client";

// The date filter's "Filter by" list: a level to tick values at (years, quarters, ...), or a
// range of dates. A new level lists new values, so every one starts ticked again.
// onPick: where the new filter goes (the filter dialog's draft); without it, straight to the sheet.

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useWorkspace } from "@/store/useWorkspace";
import { modelOf } from "@/lib/query/model";
import { distinctOptions } from "@/lib/query/queries";
import type { DateGrain, DateRangeFilter, ValuesFilter } from "@/lib/spec";
import { DATE_PARTS, DATE_VALUES } from "./PillMenu";

const RANGE = "range";

export default function DateLevelSelect({
  filter,
  onPick,
}: {
  filter: ValuesFilter | DateRangeFilter;
  onPick?: (next: ValuesFilter | DateRangeFilter) => void;
}) {
  const queryClient = useQueryClient();
  const replaceFilter = useWorkspace((s) => s.replaceFilter);
  const pick = onPick ?? replaceFilter;

  async function change(choice: string) {
    if (choice === RANGE) {
      pick({ kind: "dates", field: filter.field, from: null, to: null });
      return;
    }
    const { dataset, dataSource } = useWorkspace.getState();
    const field = dataset?.fields.find((f) => f.name === filter.field);
    if (!dataset || !dataSource || !field) return;
    const grain = choice as DateGrain;
    try {
      const distinct = await queryClient.fetchQuery(
        distinctOptions(dataset.version, modelOf(dataSource), field, grain),
      );
      pick({
        kind: "values",
        field: filter.field,
        grain,
        mode: "include",
        values: distinct.values,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not list ${filter.field}`);
    }
  }

  let value = RANGE;
  if (filter.kind === "values" && filter.grain) value = filter.grain;

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Filter by</span>
      <select
        aria-label="Filter by date level"
        value={value}
        onChange={(e) => change(e.target.value)}
        className="h-8 flex-1 rounded-md border bg-background px-2 text-sm"
      >
        <option value={RANGE}>Range of dates</option>
        <optgroup label="Date part">
          {DATE_PARTS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </optgroup>
        <optgroup label="Date value">
          {DATE_VALUES.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}
