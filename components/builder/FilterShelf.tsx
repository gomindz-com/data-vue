"use client";

// The Filters card: drop a dimension, then tick the values to keep (or, with Exclude, to drop).

import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { IconChevronDown, IconFilter } from "@tabler/icons-react";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { distinctOptions } from "@/lib/query/queries";
import type { Filter } from "@/lib/spec";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Card, useDropZone } from "./Shelf";
import { RemoveButton, pillButtonClass, pillClass } from "./Pill";
import FilterValues from "./FilterValues";

export const FILTERS_SHELF = "filters";

function FilterPill({ filter }: { filter: Filter }) {
  const dataset = useWorkspace((s) => s.dataset);
  const openFilter = useWorkspace((s) => s.openFilter);
  const setOpenFilter = useWorkspace((s) => s.setOpenFilter);
  const removeFilter = useWorkspace((s) => s.removeFilter);

  const field = dataset?.fields.find((f) => f.name === filter.field);
  // Same query (and cache) the chart and the filter drop use
  const distinct = useQuery(distinctOptions(dataset?.version ?? 0, field));
  const values = distinct.data?.values ?? [];

  // The pill says what the filter is doing: "6/7" kept, or "−1" excluded. Short: the card is narrow.
  const ticked = new Set(filter.values);
  const kept = values.filter((v) => ticked.has(v)).length;
  let badge: { text: string; title: string } | null = null;
  if (filter.mode === "include" && kept < values.length) {
    badge = { text: `${kept}/${values.length}`, title: `${kept} of ${values.length} kept` };
  }
  if (filter.mode === "exclude" && filter.values.length > 0) {
    badge = { text: `−${filter.values.length}`, title: `${filter.values.length} excluded` };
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
          {badge && (
            <span
              title={badge.title}
              className="shrink-0 rounded-full bg-black/15 px-1.5 text-[11px] whitespace-nowrap tabular-nums"
            >
              {badge.text}
            </span>
          )}
          <IconChevronDown className="ml-auto size-3.5 shrink-0 opacity-70" />
        </PopoverTrigger>
        <PopoverContent side="right" align="start" className="w-72 space-y-3">
          <FilterValues filter={filter} values={values} />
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
