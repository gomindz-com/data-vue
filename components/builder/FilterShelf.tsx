"use client";

// The Filters card: drop a dimension, then tick the values to keep.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { IconChevronDown, IconFilter, IconSearch } from "@tabler/icons-react";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { distinctOptions } from "@/lib/query/queries";
import type { Filter } from "@/lib/spec";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Card, useDropZone } from "./Shelf";
import { RemoveButton, pillButtonClass, pillClass } from "./Pill";

export const FILTERS_SHELF = "filters";

function FilterPill({ filter }: { filter: Filter }) {
  const dataset = useWorkspace((s) => s.dataset);
  const openFilter = useWorkspace((s) => s.openFilter);
  const setOpenFilter = useWorkspace((s) => s.setOpenFilter);
  const setFilter = useWorkspace((s) => s.setFilter);
  const removeFilter = useWorkspace((s) => s.removeFilter);
  const [query, setQuery] = useState("");

  const field = dataset?.fields.find((f) => f.name === filter.field);
  // Same query (and cache) the chart and the filter drop use
  const distinct = useQuery(distinctOptions(dataset?.version ?? 0, field));
  const values = distinct.data?.values ?? [];
  const included = new Set(filter.include);
  const kept = values.filter((v) => included.has(v)).length;
  const shown = values.filter((v) =>
    v.toLowerCase().includes(query.trim().toLowerCase())
  );

  function toggle(value: string, checked: boolean) {
    const next = checked
      ? [...filter.include, value]
      : filter.include.filter((v) => v !== value);
    setFilter(filter.field, next);
  }

  return (
    <span className={pillClass("dimension", true)}>
      <Popover
        open={openFilter === filter.field}
        onOpenChange={(open) => setOpenFilter(open ? filter.field : null)}
      >
        <PopoverTrigger className={pillButtonClass}>
          <IconFilter className="size-3.5 shrink-0 opacity-80" />
          <span className="truncate">{filter.field}</span>
          {kept < values.length && (
            <span className="rounded-full bg-black/15 px-1.5 text-[11px] tabular-nums">
              {kept}/{values.length}
            </span>
          )}
          <IconChevronDown className="ml-auto size-3.5 shrink-0 opacity-70" />
        </PopoverTrigger>
        <PopoverContent side="right" align="start" className="w-72 space-y-3">
          <div className="flex items-center justify-between">
            <PopoverTitle>Filter {filter.field}</PopoverTitle>
            <span className="text-xs text-muted-foreground tabular-nums">
              {kept} of {values.length}
            </span>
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
                  checked={included.has(v)}
                  onChange={(e) => toggle(v, e.target.checked)}
                />
                <span className="truncate">{v}</span>
              </label>
            ))}
          </div>
          <div className="flex gap-2 border-t pt-3">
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
        </PopoverContent>
      </Popover>
      <RemoveButton
        label={`Remove filter on ${filter.field}`}
        onClick={() => removeFilter(filter.field)}
      />
    </span>
  );
}

export default function FiltersCard() {
  const filters = useWorkspace((s) => selectSpec(s).filters);
  const { setNodeRef, zoneClass } = useDropZone(FILTERS_SHELF);

  return (
    <Card title="Filters">
      <div
        ref={setNodeRef}
        data-shelf="Filters"
        className={cn("min-h-16 space-y-1 px-2 pb-2", zoneClass)}
      >
        {filters.map((f) => (
          <FilterPill key={f.field} filter={f} />
        ))}
      </div>
    </Card>
  );
}
