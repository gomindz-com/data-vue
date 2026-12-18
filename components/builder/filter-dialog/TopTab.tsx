"use client";

// The Top tab: None, or keep the top (or bottom) n values by a measure. It ranks inside every
// other filter, so with Region = West Coast it's the top n in West Coast.

import { useState } from "react";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import type { AggFn, TopN, ValuesFilter } from "@/lib/spec";
import { Input } from "@/components/ui/input";
import { AGGS } from "../PillMenu";
import { rankingMeasure } from "./rankingMeasure";

const SELECT = "h-8 rounded-md border bg-background px-2 text-sm";

export default function TopTab({
  draft,
  onChange,
}: {
  draft: ValuesFilter;
  onChange: (next: ValuesFilter) => void;
}) {
  const fields = useWorkspace((s) => s.dataset?.fields ?? []);
  const spec = useWorkspace(selectSpec);
  const measures = fields.filter((f) => f.role === "measure");
  const top = draft.top;
  // The box keeps what was typed; the filter only takes a whole number of 1 or more
  const [nText, setNText] = useState(String(top?.n ?? 10));

  function turnOn() {
    const start = rankingMeasure(spec, fields);
    if (!start) return;
    setNText("10");
    onChange({ ...draft, top: { ...start, direction: "top", n: 10 } });
  }

  function change(patch: Partial<TopN>) {
    if (!top) return;
    onChange({ ...draft, top: { ...top, ...patch } });
  }

  function changeN(text: string) {
    setNText(text);
    const n = Number(text);
    if (Number.isInteger(n) && n >= 1) change({ n });
  }

  return (
    <div className="space-y-3 text-sm">
      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="radio"
          name="top-kind"
          className="size-4 accent-brand"
          checked={!top}
          onChange={() => onChange({ ...draft, top: undefined })}
        />
        None
      </label>
      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="radio"
          name="top-kind"
          className="size-4 accent-brand"
          checked={!!top}
          disabled={measures.length === 0}
          onChange={turnOn}
        />
        By field
      </label>
      {top && (
        <div className="flex flex-wrap items-center gap-1.5 pl-6">
          <select
            aria-label="Top or bottom"
            value={top.direction}
            onChange={(e) => change({ direction: e.target.value as TopN["direction"] })}
            className={SELECT}
          >
            <option value="top">Top</option>
            <option value="bottom">Bottom</option>
          </select>
          <Input
            aria-label="How many"
            inputMode="numeric"
            value={nText}
            onChange={(e) => changeN(e.target.value)}
            className="h-8 w-14"
          />
          <span className="text-muted-foreground">by</span>
          <select
            aria-label="Rank by measure"
            value={top.by}
            onChange={(e) => change({ by: e.target.value })}
            className={SELECT}
          >
            {measures.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Rank by aggregation"
            value={top.agg}
            onChange={(e) => change({ agg: e.target.value as AggFn })}
            className={SELECT}
          >
            {AGGS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
