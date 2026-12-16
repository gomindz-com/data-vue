"use client";

// A measure filter's card: pick the aggregation, then keep marks whose value is at least
// and/or at most a number. Leaving a box empty leaves that end open.

import { useState } from "react";
import { useWorkspace } from "@/store/useWorkspace";
import type { AggFn, MeasureFilter } from "@/lib/spec";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverTitle } from "@/components/ui/popover";
import { AGGS } from "./PillMenu";

// "" is an open end; anything that isn't a number is ignored until it is one
function parseBound(text: string): number | null {
  if (text.trim() === "") return null;
  const value = Number(text.replaceAll(",", ""));
  if (Number.isNaN(value)) return null;
  return value;
}

export default function MeasureFilterCard({ filter }: { filter: MeasureFilter }) {
  const replaceFilter = useWorkspace((s) => s.replaceFilter);
  const setOpenFilter = useWorkspace((s) => s.setOpenFilter);
  // The boxes keep what was typed ("1,0" mid-typing); the filter only takes whole numbers
  const [minText, setMinText] = useState(filter.min === null ? "" : String(filter.min));
  const [maxText, setMaxText] = useState(filter.max === null ? "" : String(filter.max));
  const name = `${filter.agg.toUpperCase()}(${filter.field})`;
  const key = `measure-filter:${filter.field}`;

  function changeMin(text: string) {
    setMinText(text);
    replaceFilter({ ...filter, min: parseBound(text) }, key);
  }
  function changeMax(text: string) {
    setMaxText(text);
    replaceFilter({ ...filter, max: parseBound(text) }, key);
  }

  return (
    <>
      <PopoverTitle>Filter {name}</PopoverTitle>
      <p className="text-xs text-muted-foreground">
        Tests each mark&apos;s {name}, not each row.
      </p>
      <label className="flex items-center gap-2 text-sm">
        <span className="w-20 text-muted-foreground">Aggregation</span>
        <select
          aria-label="Filter aggregation"
          value={filter.agg}
          onChange={(e) => replaceFilter({ ...filter, agg: e.target.value as AggFn })}
          className="h-8 flex-1 rounded-md border bg-background px-2 text-sm"
        >
          {AGGS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <span className="w-20 text-muted-foreground">At least</span>
        <Input inputMode="decimal" value={minText} onChange={(e) => changeMin(e.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <span className="w-20 text-muted-foreground">At most</span>
        <Input inputMode="decimal" value={maxText} onChange={(e) => changeMax(e.target.value)} />
      </label>
      <div className="flex gap-2 border-t pt-3">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setMinText("");
            setMaxText("");
            replaceFilter({ ...filter, min: null, max: null });
          }}
        >
          Clear
        </Button>
        <Button size="sm" className="ml-auto" onClick={() => setOpenFilter(null)}>
          Done
        </Button>
      </div>
    </>
  );
}
