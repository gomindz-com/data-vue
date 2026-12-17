// Show Me: which chart types fit the fields in the view, and how to lay each one out.
// Applying a type only moves the pills already in the view between shelves.

import type { Field } from "../types";
import {
  addsUp,
  aggOf,
  grainOf,
  isDatePart,
  type DateGrain,
  type MarkType,
  type Pill,
  type ViewSpec,
} from "../spec";
import type { ChartPlan } from "./pickChart";

export type ShowMeType =
  | "card"
  | "text"
  | "bar"
  | "hbar"
  | "stacked"
  | "sidebyside"
  | "circles"
  | "sidecircles"
  | "line"
  | "line-discrete"
  | "area"
  | "pie"
  | "treemap"
  | "heatmap"
  | "scatter";

// What a type needs, as Tableau's Show Me words it: "1 or more Dimensions", each kind in its color.
// Dates count as dimensions in Tableau's hint too, but are named so a line chart's need is clear.
export type ShowMeNeed = { count: string; kind: "dimension" | "measure" | "date" };

const need = (count: string, kind: ShowMeNeed["kind"]): ShowMeNeed => ({ count, kind });

export const SHOW_ME: { type: ShowMeType; name: string; needs: ShowMeNeed[]; note?: string }[] = [
  {
    type: "text",
    name: "Text table",
    needs: [need("1 or more", "dimension"), need("1 or more", "measure")],
  },
  {
    type: "bar",
    name: "Vertical bars",
    needs: [need("1 or more", "dimension"), need("1 or more", "measure")],
  },
  {
    type: "hbar",
    name: "Horizontal bars",
    needs: [need("1 or more", "dimension"), need("1 or more", "measure")],
  },
  {
    type: "stacked",
    name: "Stacked bars",
    needs: [need("2 or more", "dimension"), need("1 or more", "measure")],
  },
  {
    type: "sidebyside",
    name: "Side-by-side bars",
    needs: [need("2 or more", "dimension"), need("1 or more", "measure")],
  },
  {
    type: "circles",
    name: "Circle view",
    needs: [need("1 or more", "dimension"), need("1 or more", "measure")],
  },
  {
    type: "sidecircles",
    name: "Side-by-side circles",
    needs: [need("2 or more", "dimension"), need("1 or more", "measure")],
  },
  {
    type: "line",
    name: "Lines (continuous)",
    needs: [need("1", "date"), need("1 or more", "measure")],
  },
  {
    type: "line-discrete",
    name: "Lines (discrete)",
    needs: [need("1", "date"), need("1 or more", "measure")],
  },
  {
    type: "area",
    name: "Area (continuous)",
    needs: [need("1", "date"), need("1 or more", "measure")],
  },
  {
    type: "pie",
    name: "Pie chart",
    needs: [need("1", "dimension"), need("1", "measure")],
    note: "The dimension can't be a date; the measure is a SUM or COUNT.",
  },
  {
    type: "treemap",
    name: "Treemap",
    needs: [need("1", "dimension"), need("1", "measure")],
    note: "The dimension can't be a date; the measure is a SUM or COUNT.",
  },
  {
    type: "heatmap",
    name: "Highlight table",
    needs: [need("2", "dimension"), need("1", "measure")],
  },
  { type: "scatter", name: "Scatter plot", needs: [need("2 or more", "measure")] },
  {
    type: "card",
    name: "Card (one number)",
    needs: [need("1", "measure")],
    note: "On Label, with no dimensions.",
  },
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
  if (dims.length >= 1 && measures.length >= 1) {
    out.add("text").add("bar").add("hbar").add("circles");
  }
  if (dims.length >= 2 && measures.length >= 1) {
    out.add("stacked").add("heatmap").add("sidebyside").add("sidecircles");
  }
  if (dates.length >= 1 && measures.length >= 1) out.add("line").add("line-discrete").add("area");
  if (measures.length >= 2) out.add("scatter");
  const isWhole = measures.length >= 1 && addsUp(aggOf(measures[0].pill));
  if (others.length >= 1 && isWhole) out.add("pie").add("treemap");
  return out;
}

export function currentType(plan: ChartPlan | null): ShowMeType | null {
  if (!plan) return null;
  if (plan.type === "scatter") return "scatter";
  if (plan.type === "card") return "card";
  if (plan.mark === "text") return "text";
  if (plan.horizontal) return "hbar";
  if (plan.mark === "line" && isDatePart(plan.grain)) return "line-discrete";
  if (plan.mark === "line") return "line";
  if (plan.mark === "area") return "area";
  if (plan.mark === "pie") return "pie";
  if (plan.mark === "treemap") return "treemap";
  if (plan.mark === "heatmap") return "heatmap";
  if (plan.mark === "circle") return plan.pane ? "sidecircles" : "circles";
  // The panes' inner dimension also on Color: Tableau's side-by-side bars
  if (plan.pane?.nested && plan.color?.name === plan.dimension.name) return "sidebyside";
  return plan.color ? "stacked" : "bar";
}

// A date pill as a value on a time axis (continuous lines), or as a part (discrete lines)
function asDateValue(pill: Pill): Pill {
  let grain: DateGrain = grainOf(pill);
  if (isDatePart(grain)) grain = "month";
  return { ...pill, grain, continuous: true };
}
function asDatePart(pill: Pill): Pill {
  let grain: DateGrain = grainOf(pill);
  if (!isDatePart(grain) && grain !== "year") grain = "month-part";
  return { ...pill, grain, continuous: false };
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
      // The Bar mark, so a date draws bars too (Automatic would draw a line)
      return type === "bar"
        ? { ...base, columns: [dim.pill], rows: [measure.pill], color, mark: "bar" }
        : { ...base, rows: [dim.pill], columns: [measure.pill], color, mark: "bar" };
    }
    case "stacked": {
      const [dim, second] = others.length >= 2 ? others : dims;
      return { ...base, columns: [dim.pill], rows: [measures[0].pill], color: second.pill };
    }
    case "sidebyside": {
      // First dimension as panels, the second on the axis and on Color
      const [dim, second] = others.length >= 2 ? others : dims;
      const columns = [dim.pill, second.pill];
      return { ...base, columns, rows: [measures[0].pill], color: second.pill, mark: "bar" };
    }
    case "circles": {
      const [dim, second] = dims;
      const color = second?.pill ?? null;
      return { ...base, columns: [dim.pill], rows: [measures[0].pill], color, mark: "circle" };
    }
    case "sidecircles": {
      // As the circle view, with the second dimension as panels
      const [dim, second] = dims;
      const columns = [second.pill, dim.pill];
      return { ...base, columns, rows: [measures[0].pill], mark: "circle" };
    }
    case "line":
      return {
        ...base,
        columns: [asDateValue(dates[0].pill)],
        rows: [measures[0].pill],
        color: others[0]?.pill ?? null,
      };
    case "line-discrete":
      return {
        ...base,
        columns: [asDatePart(dates[0].pill)],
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
