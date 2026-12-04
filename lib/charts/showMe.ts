// Show Me: which chart types fit the fields in the view, and how to lay each one out.
// Applying a type only moves the pills already in the view between shelves.

import type { Field } from "../types";
import { aggOf, type MarkType, type Pill, type ViewSpec } from "../spec";
import type { ChartPlan } from "./pickChart";

export type ShowMeType =
  | "card"
  | "text"
  | "bar"
  | "hbar"
  | "stacked"
  | "line"
  | "area"
  | "pie"
  | "treemap"
  | "heatmap"
  | "scatter";

export const SHOW_ME: { type: ShowMeType; name: string; needs: string }[] = [
  { type: "text", name: "Text table", needs: "1 or more dimensions, 1 or more measures" },
  { type: "bar", name: "Vertical bars", needs: "1 or more dimensions, 1 or more measures" },
  { type: "hbar", name: "Horizontal bars", needs: "1 or more dimensions, 1 or more measures" },
  { type: "stacked", name: "Stacked bars", needs: "2 or more dimensions, 1 or more measures" },
  { type: "line", name: "Lines (continuous)", needs: "1 date, 1 or more measures" },
  { type: "area", name: "Area (continuous)", needs: "1 date, 1 or more measures" },
  { type: "pie", name: "Pie chart", needs: "1 dimension (not a date), 1 measure as SUM or COUNT" },
  { type: "treemap", name: "Treemap", needs: "1 dimension (not a date), 1 measure as SUM or COUNT" },
  { type: "heatmap", name: "Heatmap (highlight table)", needs: "2 dimensions, 1 measure" },
  { type: "scatter", name: "Scatter plot", needs: "2 or more measures" },
  { type: "card", name: "Card (one number)", needs: "1 measure on Label, no dimensions" },
];

type Used = { pill: Pill; field: Field };

// Every field in the view, once, with its pill (keeps SUM/AVG and date grain)
function inView(spec: ViewSpec, fields: Field[]): Used[] {
  const byName = new Map(fields.map((f) => [f.name, f]));
  const seen = new Set<string>();
  const out: Used[] = [];
  const marks: Pill[] = [];
  if (spec.color) marks.push(spec.color);
  if (spec.label) marks.push(spec.label);
  for (const pill of [...spec.columns, ...spec.rows, ...marks]) {
    const field = byName.get(pill.field);
    if (field && !seen.has(field.name)) {
      seen.add(field.name);
      out.push({ pill, field });
    }
  }
  return out;
}

function split(spec: ViewSpec, fields: Field[]) {
  const used = inView(spec, fields);
  const dims = used.filter((u) => u.field.role === "dimension");
  return {
    dims,
    dates: dims.filter((u) => u.field.type === "date"),
    others: dims.filter((u) => u.field.type !== "date"),
    measures: used.filter((u) => u.field.role === "measure"),
  };
}

export function available(spec: ViewSpec, fields: Field[]): Set<ShowMeType> {
  const { dims, dates, others, measures } = split(spec, fields);
  const out = new Set<ShowMeType>();
  if (measures.length >= 1) out.add("card");
  if (dims.length >= 1 && measures.length >= 1) out.add("text").add("bar").add("hbar");
  if (dims.length >= 2 && measures.length >= 1) out.add("stacked").add("heatmap");
  if (dates.length >= 1 && measures.length >= 1) out.add("line").add("area");
  if (measures.length >= 2) out.add("scatter");
  const addsUp = measures.length >= 1 && aggOf(measures[0].pill) !== "avg";
  if (others.length >= 1 && addsUp) out.add("pie").add("treemap");
  return out;
}

export function currentType(plan: ChartPlan | null): ShowMeType | null {
  if (!plan) return null;
  if (plan.type === "scatter") return "scatter";
  if (plan.type === "card") return "card";
  if (plan.mark === "text") return "text";
  if (plan.horizontal) return "hbar";
  if (plan.mark === "line") return "line";
  if (plan.mark === "area") return "area";
  if (plan.mark === "pie") return "pie";
  if (plan.mark === "treemap") return "treemap";
  if (plan.mark === "heatmap") return "heatmap";
  if (plan.mark === "circle") return null; // no Show Me thumbnail for dots yet
  return plan.color ? "stacked" : "bar";
}

// The new view for a chart type; filters are kept as they are
export function layout(type: ShowMeType, spec: ViewSpec, fields: Field[]): ViewSpec {
  const { dims, dates, others, measures } = split(spec, fields);
  const base = {
    ...spec,
    columns: [] as Pill[],
    rows: [] as Pill[],
    color: null as Pill | null,
    label: null as Pill | null,
    mark: "auto" as MarkType,
  };

  switch (type) {
    case "card":
      // Tableau's way: the measure on Label, Columns and Rows empty
      return { ...base, label: measures[0].pill };
    case "bar":
    case "hbar": {
      const [dim] = dims;
      const [measure] = measures;
      // Keep an existing color split; otherwise plain bars (Stacked bars adds one)
      const color = spec.color && spec.color.field !== dim.pill.field ? spec.color : null;
      return type === "bar"
        ? { ...base, columns: [dim.pill], rows: [measure.pill], color }
        : { ...base, rows: [dim.pill], columns: [measure.pill], color };
    }
    case "stacked": {
      const [dim, second] = others.length >= 2 ? others : dims;
      return { ...base, columns: [dim.pill], rows: [measures[0].pill], color: second.pill };
    }
    case "line":
      return {
        ...base,
        columns: [dates[0].pill],
        rows: [measures[0].pill],
        color: others[0]?.pill ?? null,
      };
    case "area":
      return {
        ...base,
        columns: [dates[0].pill],
        rows: [measures[0].pill],
        color: others[0]?.pill ?? null,
        mark: "area",
      };
    case "text": {
      // Dimension down the rows, a second dimension (if any) across as columns
      const [dim, second] = dims;
      return {
        ...base,
        columns: [dim.pill],
        rows: [measures[0].pill],
        color: second?.pill ?? null,
        mark: "text",
      };
    }
    case "heatmap": {
      const [dim, second] = others.length >= 2 ? others : dims;
      return {
        ...base,
        columns: [dim.pill],
        rows: [measures[0].pill],
        color: second.pill,
        mark: "heatmap",
      };
    }
    case "pie":
    case "treemap":
      return { ...base, columns: [others[0].pill], rows: [measures[0].pill], mark: type };
    case "scatter":
      return {
        ...base,
        columns: [measures[0].pill],
        rows: [measures[1].pill],
        color: others[0]?.pill ?? dates[0]?.pill ?? null,
      };
  }
}
