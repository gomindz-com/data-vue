"use client";

// The Filters card. A dimension opens Tableau's filter dialog (values, wildcard, condition, top).
// A measure: keep marks whose aggregate is at least / at most a number. A date: values at a
// level (in the dialog), or a range of dates.

import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { IconChevronDown, IconFilter } from "@tabler/icons-react";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { useModel } from "@/lib/query/useModel";
import { distinctOptions } from "@/lib/query/queries";
import type { Filter } from "@/lib/spec";
import { badgeFor } from "./filterBadge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Card, useDropZone } from "./Shelf";
import { RemoveButton, pillButtonClass, pillClass, pillIconClass } from "./Pill";
import FilterDialog from "./filter-dialog/FilterDialog";
import MeasureFilterCard from "./MeasureFilterCard";
import DateRangeCard from "./DateRangeCard";

export const FILTERS_SHELF = "filters";

function FilterPill({ filter }: { filter: Filter }) {
  const dataset = useWorkspace((s) => s.dataset);
  const model = useModel();
  const openFilter = useWorkspace((s) => s.openFilter);
  const setOpenFilter = useWorkspace((s) => s.setOpenFilter);
  const removeFilter = useWorkspace((s) => s.removeFilter);

  const field = dataset?.fields.find((f) => f.name === filter.field);
  // Same query (and cache) the chart and the filter drop use; a measure filter lists no values
  const valuesField = filter.kind === "values" ? field : undefined;
  const grain = filter.kind === "values" ? filter.grain : undefined;
  const distinct = useQuery(distinctOptions(dataset?.version ?? 0, model, valuesField, grain));
  const values = distinct.data?.values ?? [];
  const badge = badgeFor(filter, values);

  let label = filter.field;
  if (filter.kind === "measure") label = `${filter.agg.toUpperCase()}(${filter.field})`;

  const open = openFilter === filter.field;
  const setOpen = (next: boolean) => setOpenFilter(next ? filter.field : null);
  const pillContent = (
    <>
      <IconFilter className={cn(pillIconClass(filter.kind !== "values"), "shrink-0")} />
      <span className="truncate">{label}</span>
      {badge && (
        <span
          title={badge.title}
          className="shrink-0 rounded-full bg-foreground/10 px-1.5 text-[11px] whitespace-nowrap tabular-nums"
        >
          {badge.text}
        </span>
      )}
      <IconChevronDown className="ml-auto size-3.5 shrink-0 text-muted-foreground" />
    </>
  );

  return (
    <span className={pillClass(filter.kind !== "values", true)}>
      {filter.kind === "values" && (
        <>
          <button type="button" className={pillButtonClass} onClick={() => setOpen(true)}>
            {pillContent}
          </button>
          <FilterDialog filter={filter} open={open} onOpenChange={setOpen} />
        </>
      )}
      {filter.kind !== "values" && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger className={pillButtonClass}>{pillContent}</PopoverTrigger>
          <PopoverContent side="right" align="start" className="w-72 space-y-3">
            {filter.kind === "measure" && <MeasureFilterCard filter={filter} />}
            {filter.kind === "dates" && <DateRangeCard filter={filter} />}
          </PopoverContent>
        </Popover>
      )}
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
    <Card title="Filters" className="rounded-t-none border-t-0">
      <div
        ref={setNodeRef}
        data-shelf="Filters"
        // Empty, the zone shows a hint from CSS, so it stays a plain list of pills
        className={cn(
          "mx-2 mb-2 min-h-14 space-y-1 p-1",
          "empty:grid empty:place-items-center empty:border empty:border-dashed",
          "empty:before:text-[11px] empty:before:text-muted-foreground empty:before:content-['Drop_fields_to_filter']",
          zoneClass,
        )}
      >
        {filters.map((f) => (
          <FilterPill key={f.field} filter={f} />
        ))}
      </div>
    </Card>
  );
}
