"use client";

// A filter's checklist: search, tick values, and the Exclude box that flips what a tick means.
// A date picks the level it filters by first (years, quarters, ...), as Tableau asks.

import { useState } from "react";
import { IconSearch } from "@tabler/icons-react";
import { useWorkspace } from "@/store/useWorkspace";
import { formatBucket } from "@/lib/data/dates";
import type { ValuesFilter } from "@/lib/spec";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverTitle } from "@/components/ui/popover";
import DateLevelSelect from "./DateLevelSelect";
import TopNSection from "./TopNSection";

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
      <TopNSection filter={filter} />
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
