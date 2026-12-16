"use client";

// The Top section of a dimension filter: keep the top (or bottom) n values by a measure.
// It ranks after every other filter, so with Region = West Coast it's the top n in West Coast.

import { useState } from "react";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import type { AggFn, TopN, ValuesFilter } from "@/lib/spec";
import { Input } from "@/components/ui/input";
import { AGGS } from "./PillMenu";

const SELECT = "h-8 rounded-md border bg-background px-2 text-sm";

export default function TopNSection({ filter }: { filter: ValuesFilter }) {
  const replaceFilter = useWorkspace((s) => s.replaceFilter);
  const fields = useWorkspace((s) => s.dataset?.fields ?? []);
  const spec = useWorkspace(selectSpec);
  const measures = fields.filter((f) => f.role === "measure");
  const top = filter.top;
  // The box keeps what was typed; the filter only takes a whole number of 1 or more
  const [nText, setNText] = useState(String(top?.n ?? 10));
  const key = `top-n:${filter.field}`;

  function turnOn() {
    // Rank by the measure already in the view when there is one, as Tableau suggests
    const inView = [...spec.columns, ...spec.rows].find((p) => measures.some((m) => m.name === p.field));
    const by = inView?.field ?? measures[0]?.name;
    if (!by) return;
    setNText("10");
    replaceFilter({ ...filter, top: { direction: "top", n: 10, by, agg: inView?.agg ?? "sum" } });
  }

  function toggle(checked: boolean) {
    if (checked) turnOn();
    else replaceFilter({ ...filter, top: undefined });
  }

  function change(patch: Partial<TopN>) {
    if (!top) return;
    replaceFilter({ ...filter, top: { ...top, ...patch } }, key);
  }

  function changeN(text: string) {
    setNText(text);
    const n = Number(text);
    if (Number.isInteger(n) && n >= 1) change({ n });
  }

  return (
    <div className="space-y-2 border-t pt-3">
      <label className="flex cursor-pointer items-center gap-2 px-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-brand"
          checked={!!top}
          disabled={measures.length === 0}
          onChange={(e) => toggle(e.target.checked)}
        />
        Top
      </label>
      {top && (
        <div className="flex flex-wrap items-center gap-1.5 px-2 text-sm">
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
        </div>
      )}
    </div>
  );
}
