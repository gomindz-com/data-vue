"use client";

// A filter's checklist: search, tick values, and the Exclude box that flips what a tick means.

import { useState } from "react";
import { IconSearch } from "@tabler/icons-react";
import { useWorkspace } from "@/store/useWorkspace";
import type { Filter } from "@/lib/spec";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverTitle } from "@/components/ui/popover";

export default function FilterValues({ filter, values }: { filter: Filter; values: string[] }) {
  const setFilter = useWorkspace((s) => s.setFilter);
  const setFilterMode = useWorkspace((s) => s.setFilterMode);
  const setOpenFilter = useWorkspace((s) => s.setOpenFilter);
  const [query, setQuery] = useState("");

  const ticked = new Set(filter.values);
  const excluding = filter.mode === "exclude";
  const shown = values.filter((v) => v.toLowerCase().includes(query.trim().toLowerCase()));

  let count = `${values.filter((v) => ticked.has(v)).length} of ${values.length}`;
  if (excluding) count = `${filter.values.length} excluded`;

  function toggle(value: string, checked: boolean) {
    const next = checked ? [...filter.values, value] : filter.values.filter((v) => v !== value);
    setFilter(filter.field, next);
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <PopoverTitle>Filter {filter.field}</PopoverTitle>
        <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
      </div>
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
              {v}
            </span>
          </label>
        ))}
      </div>
      <label className="flex cursor-pointer items-center gap-2 border-t px-2 pt-3 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-brand"
          checked={excluding}
          onChange={(e) => setFilterMode(filter.field, e.target.checked ? "exclude" : "include")}
        />
        Exclude
      </label>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setFilter(filter.field, values)}>
          Select all
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setFilter(filter.field, [])}>
          Clear
        </Button>
        <Button size="sm" className="ml-auto" onClick={() => setOpenFilter(null)}>
          Done
        </Button>
      </div>
    </>
  );
}
