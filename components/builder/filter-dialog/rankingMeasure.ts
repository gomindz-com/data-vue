// The measure a new Condition or Top starts from: the one already in the view, as Tableau
// suggests, else the first measure in the data

import type { AggFn, ViewSpec } from "@/lib/spec";
import type { Field } from "@/lib/types";

export function rankingMeasure(spec: ViewSpec, fields: Field[]): { by: string; agg: AggFn } | null {
  const measures = fields.filter((f) => f.role === "measure");
  const inView = [...spec.columns, ...spec.rows].find((p) =>
    measures.some((m) => m.name === p.field),
  );
  if (inView) return { by: inView.field, agg: inView.agg ?? "sum" };
  if (measures.length === 0) return null;
  return { by: measures[0].name, agg: "sum" };
}
