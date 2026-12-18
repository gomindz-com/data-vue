"use client";

// The Condition tab: None, or keep a value when its aggregate of a measure passes a comparison,
// judged inside the other filters as Top is

import { useState } from "react";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import type { AggFn, Condition, ConditionOp, ValuesFilter } from "@/lib/spec";
import { Input } from "@/components/ui/input";
import { AGGS } from "../PillMenu";
import { rankingMeasure } from "./rankingMeasure";

const SELECT = "h-8 rounded-md border bg-background px-2 text-sm";
const OPS: ConditionOp[] = [">=", ">", "=", "<", "<="];

export default function ConditionTab({
  draft,
  onChange,
}: {
  draft: ValuesFilter;
  onChange: (next: ValuesFilter) => void;
}) {
  const fields = useWorkspace((s) => s.dataset?.fields ?? []);
  const spec = useWorkspace(selectSpec);
  const measures = fields.filter((f) => f.role === "measure");
  const condition = draft.condition;
  // The box keeps what was typed; the condition only takes a number
  const [valueText, setValueText] = useState(String(condition?.value ?? 0));

  function turnOn() {
    const start = rankingMeasure(spec, fields);
    if (!start) return;
    setValueText("0");
    onChange({ ...draft, condition: { ...start, op: ">=", value: 0 } });
  }

  function change(patch: Partial<Condition>) {
    if (!condition) return;
    onChange({ ...draft, condition: { ...condition, ...patch } });
  }

  function changeValue(text: string) {
    setValueText(text);
    const value = Number(text);
    if (text.trim() !== "" && Number.isFinite(value)) change({ value });
  }

  return (
    <div className="space-y-3 text-sm">
      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="radio"
          name="condition-kind"
          className="size-4 accent-brand"
          checked={!condition}
          onChange={() => onChange({ ...draft, condition: undefined })}
        />
        None
      </label>
      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="radio"
          name="condition-kind"
          className="size-4 accent-brand"
          checked={!!condition}
          disabled={measures.length === 0}
          onChange={turnOn}
        />
        By field
      </label>
      {condition && (
        <div className="flex flex-wrap items-center gap-1.5 pl-6">
          <select
            aria-label="Condition measure"
            value={condition.by}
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
            aria-label="Condition aggregation"
            value={condition.agg}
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
            aria-label="Condition comparison"
            value={condition.op}
            onChange={(e) => change({ op: e.target.value as ConditionOp })}
            className={SELECT}
          >
            {OPS.map((op) => (
              <option key={op} value={op}>
                {op}
              </option>
            ))}
          </select>
          <Input
            aria-label="Condition value"
            inputMode="decimal"
            value={valueText}
            onChange={(e) => changeValue(e.target.value)}
            className="h-8 w-28"
          />
        </div>
      )}
    </div>
  );
}
