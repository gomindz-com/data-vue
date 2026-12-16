"use client";

// A range-of-dates filter's card: keep rows dated from one day to another, both included.
// An empty box leaves that end open.

import { useWorkspace } from "@/store/useWorkspace";
import type { DateRangeFilter } from "@/lib/spec";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverTitle } from "@/components/ui/popover";
import DateLevelSelect from "./DateLevelSelect";

export default function DateRangeCard({ filter }: { filter: DateRangeFilter }) {
  const replaceFilter = useWorkspace((s) => s.replaceFilter);
  const setOpenFilter = useWorkspace((s) => s.setOpenFilter);
  const key = `date-range:${filter.field}`;

  return (
    <>
      <PopoverTitle>Filter {filter.field}</PopoverTitle>
      <DateLevelSelect filter={filter} />
      <label className="flex items-center gap-2 text-sm">
        <span className="w-12 text-muted-foreground">From</span>
        <Input
          type="date"
          aria-label="From date"
          value={filter.from ?? ""}
          onChange={(e) => replaceFilter({ ...filter, from: e.target.value || null }, key)}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <span className="w-12 text-muted-foreground">To</span>
        <Input
          type="date"
          aria-label="To date"
          value={filter.to ?? ""}
          onChange={(e) => replaceFilter({ ...filter, to: e.target.value || null }, key)}
        />
      </label>
      <div className="flex gap-2 border-t pt-3">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => replaceFilter({ ...filter, from: null, to: null })}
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
