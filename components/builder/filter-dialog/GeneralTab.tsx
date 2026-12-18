"use client";

// The General tab: tick the values to keep (or, with Exclude, to drop), search them, and read a
// summary of every tab. A date picks the level it filters by first, as Tableau asks.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IconSearch } from "@tabler/icons-react";
import { useWorkspace } from "@/store/useWorkspace";
import { useModel } from "@/lib/query/useModel";
import { distinctOptions } from "@/lib/query/queries";
import { formatBucket } from "@/lib/data/dates";
import type { DateRangeFilter, ValuesFilter } from "@/lib/spec";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import DateLevelSelect from "../DateLevelSelect";
import FilterSummary from "./FilterSummary";

export default function GeneralTab({
  draft,
  onChange,
  onPickLevel,
}: {
  draft: ValuesFilter;
  onChange: (next: ValuesFilter) => void;
  onPickLevel: (next: ValuesFilter | DateRangeFilter) => void;
}) {
  const dataset = useWorkspace((s) => s.dataset);
  const model = useModel();
  const [query, setQuery] = useState("");

  // The draft's own level: a date switched to quarters lists quarters before OK
  const field = dataset?.fields.find((f) => f.name === draft.field);
  const distinct = useQuery(distinctOptions(dataset?.version ?? 0, model, field, draft.grain));
  const values = distinct.data?.values ?? [];

  const ticked = new Set(draft.values);
  const excluding = draft.mode === "exclude";
  // Date buckets are keys ("2025-04"); people read and search them as "Q2 2025"
  const textOf = (value: string) => {
    if (draft.grain) return formatBucket(value, draft.grain);
    return value;
  };
  const search = query.trim().toLowerCase();
  const shown = values.filter((v) => textOf(v).toLowerCase().includes(search));

  function toggle(value: string, checked: boolean) {
    let next = draft.values.filter((v) => v !== value);
    if (checked) next = [...draft.values, value];
    onChange({ ...draft, values: next });
  }

  return (
    <div className="space-y-3">
      {draft.grain && <DateLevelSelect filter={draft} onPick={onPickLevel} />}
      <div className="relative">
        <IconSearch className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search values"
          className="pl-8"
        />
      </div>
      <div className="h-48 space-y-0.5 overflow-y-auto rounded-md border p-1">
        {shown.map((v) => (
          <label
            key={v}
            className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted"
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
                excluding && ticked.has(v) && "text-muted-foreground line-through",
              )}
            >
              {textOf(v)}
            </span>
          </label>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => onChange({ ...draft, values })}>
          All
        </Button>
        <Button size="sm" variant="outline" onClick={() => onChange({ ...draft, values: [] })}>
          None
        </Button>
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-brand"
            checked={excluding}
            onChange={(e) => {
              let mode: ValuesFilter["mode"] = "include";
              if (e.target.checked) mode = "exclude";
              onChange({ ...draft, mode });
            }}
          />
          Exclude
        </label>
      </div>
      <FilterSummary draft={draft} total={values.length} />
    </div>
  );
}
