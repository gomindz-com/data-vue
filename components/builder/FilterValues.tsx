"use client";

// A filter's checklist: search, tick values, and the Exclude box that flips what a tick means.
// A date picks the level it filters by first (years, quarters, ...), as Tableau asks.

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { IconSearch } from "@tabler/icons-react";
import { toast } from "sonner";
import { useWorkspace } from "@/store/useWorkspace";
import { distinctOptions } from "@/lib/query/queries";
import { formatBucket } from "@/lib/data/dates";
import type { DateGrain, ValuesFilter } from "@/lib/spec";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverTitle } from "@/components/ui/popover";
import { DATE_PARTS, DATE_VALUES } from "./PillMenu";

// A new level lists new values, so every one starts ticked again
function DateLevelSelect({ filter }: { filter: ValuesFilter }) {
  const queryClient = useQueryClient();
  const replaceFilter = useWorkspace((s) => s.replaceFilter);

  async function change(grain: DateGrain) {
    const dataset = useWorkspace.getState().dataset;
    const field = dataset?.fields.find((f) => f.name === filter.field);
    if (!dataset || !field) return;
    try {
      const distinct = await queryClient.fetchQuery(distinctOptions(dataset.version, field, grain));
      replaceFilter({ ...filter, grain, mode: "include", values: distinct.values });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not list ${filter.field}`);
    }
  }

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Filter by</span>
      <select
        aria-label="Filter by date level"
        value={filter.grain}
        onChange={(e) => change(e.target.value as DateGrain)}
        className="h-8 flex-1 rounded-md border bg-background px-2 text-sm"
      >
        <optgroup label="Date part">
          {DATE_PARTS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </optgroup>
        <optgroup label="Date value">
          {DATE_VALUES.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}

export default function FilterValues({ filter, values }: { filter: ValuesFilter; values: string[] }) {
  const replaceFilter = useWorkspace((s) => s.replaceFilter);
  const setOpenFilter = useWorkspace((s) => s.setOpenFilter);
  const [query, setQuery] = useState("");

  const ticked = new Set(filter.values);
  const excluding = filter.mode === "exclude";
  // Date buckets are keys ("2025-04"); people read and search them as "Q2 2025"
  const textOf = (value: string) => {
    if (filter.grain) return formatBucket(value, filter.grain);
    return value;
  };
  const search = query.trim().toLowerCase();
  const shown = values.filter((v) => textOf(v).toLowerCase().includes(search));
  const setValues = (next: string[]) => replaceFilter({ ...filter, values: next });

  let count = `${values.filter((v) => ticked.has(v)).length} of ${values.length}`;
  if (excluding) count = `${filter.values.length} excluded`;

  function toggle(value: string, checked: boolean) {
    const next = checked ? [...filter.values, value] : filter.values.filter((v) => v !== value);
    setValues(next);
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <PopoverTitle>Filter {filter.field}</PopoverTitle>
        <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
      </div>
      {filter.grain && <DateLevelSelect filter={filter} />}
      {values.length > 8 && (
        <div className="relative">
          <IconSearch className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search values"
            className="pl-8"
          />
        </div>
      )}
      <div className="max-h-64 space-y-0.5 overflow-y-auto">
        {shown.map((v) => (
          <label
            key={v}
            className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
          >
            <input
              type="checkbox"
              className="size-4 accent-brand"
              checked={ticked.has(v)}
              onChange={(e) => toggle(v, e.target.checked)}
            />
            {/* Excluded values are struck through, as on Tableau's filter card */}
            <span
              className={cn(
                "truncate",
                excluding && ticked.has(v) && "text-muted-foreground line-through"
              )}
            >
              {textOf(v)}
            </span>
          </label>
        ))}
      </div>
      <label className="flex cursor-pointer items-center gap-2 border-t px-2 pt-3 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-brand"
          checked={excluding}
          onChange={(e) => replaceFilter({ ...filter, mode: e.target.checked ? "exclude" : "include" })}
        />
        Exclude
      </label>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setValues(values)}>
          Select all
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setValues([])}>
          Clear
        </Button>
        <Button size="sm" className="ml-auto" onClick={() => setOpenFilter(null)}>
          Done
        </Button>
      </div>
    </>
  );
}
