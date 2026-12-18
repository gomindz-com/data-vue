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
import { formatBucket } from "@/lib/data/dates";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Card, useDropZone } from "./Shelf";
import { RemoveButton, pillButtonClass, pillClass } from "./Pill";
import { formatCard } from "@/lib/charts/format";
import FilterDialog from "./filter-dialog/FilterDialog";
import MeasureFilterCard from "./MeasureFilterCard";
import DateRangeCard from "./DateRangeCard";

export const FILTERS_SHELF = "filters";

// What the pill says the filter is doing, short because the card is narrow:
// "6/7" kept, "−1" excluded, "≤10K" for a measure
function badgeFor(filter: Filter, values: string[]): { text: string; title: string } | null {
  if (filter.kind === "measure") {
    const name = `${filter.agg.toUpperCase()}(${filter.field})`;
    const { min, max } = filter;
    if (min !== null && max !== null) {
      return { text: `${formatCard(min)}–${formatCard(max)}`, title: `${name} from ${min} to ${max}` };
    }
    if (max !== null) return { text: `≤${formatCard(max)}`, title: `${name} at most ${max}` };
    if (min !== null) return { text: `≥${formatCard(min)}`, title: `${name} at least ${min}` };
    return null;
  }
  if (filter.kind === "dates") {
    const from = filter.from ? formatBucket(filter.from, "day") : "the start";
    const to = filter.to ? formatBucket(filter.to, "day") : "the end";
    if (!filter.from && !filter.to) return null;
    return { text: "range", title: `From ${from} to ${to}` };
  }
  // Top N is what a reader most needs to know; the full wording is on hover
  if (filter.top) {
    const { direction, n, by, agg } = filter.top;
    const word = direction === "top" ? "Top" : "Bottom";
    return { text: `${word} ${n}`, title: `${word} ${n} by ${agg.toUpperCase()}(${by})` };
  }
  if (filter.condition) {
    const { by, agg, op, value } = filter.condition;
    const title = `${agg.toUpperCase()}(${by}) ${op} ${value}`;
    return { text: `${op}${formatCard(value)}`, title };
  }
  if (filter.wildcard) return { text: "match", title: `Matches "${filter.wildcard.pattern}"` };
  const ticked = new Set(filter.values);
  const kept = values.filter((v) => ticked.has(v)).length;
  if (filter.mode === "include" && kept < values.length) {
    return { text: `${kept}/${values.length}`, title: `${kept} of ${values.length} kept` };
  }
  if (filter.mode === "exclude" && filter.values.length > 0) {
    return { text: `−${filter.values.length}`, title: `${filter.values.length} excluded` };
  }
  return null;
}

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
      <IconFilter className="size-3.5 shrink-0 opacity-80" />
      <span className="truncate">{label}</span>
      {badge && (
        <span
          title={badge.title}
          className="shrink-0 rounded-full bg-black/15 px-1.5 text-[11px] whitespace-nowrap tabular-nums"
        >
          {badge.text}
        </span>
      )}
      <IconChevronDown className="ml-auto size-3.5 shrink-0 opacity-70" />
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
