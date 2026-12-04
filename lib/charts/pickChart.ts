import type { Field } from "../types";
import {
  aggOf,
  grainOf,
  type AggFn,
  type DateGrain,
  type MarkType,
  type Pill,
  type ViewSpec,
} from "../spec";

// What to draw, resolved from the view spec. Not the same thing as the ViewSpec.
export type ChartPlan =
  | SeriesPlan
  | { type: "scatter"; x: Field; y: Field; color?: Field }
  | { type: "card"; measure: Field; agg: AggFn; color?: undefined }; // one big number (a KPI)

// A dimension split by a measure (and maybe by Color): every chart except scatter and card
export type SeriesPlan = {
  type: "bar" | "line" | "text"; // what Automatic picks
  mark: DrawnMark; // what is drawn: Automatic, or the Marks card override
  horizontal: boolean; // true when the dimension is on Rows
  dimension: Field;
  measure: Field;
  agg: AggFn;
  grain: DateGrain;
  color?: Field;
};

export type DrawnMark = Exclude<MarkType, "auto">;

export const MARK_NAME: Record<DrawnMark, string> = {
  bar: "Bar",
  line: "Line",
  area: "Area",
  circle: "Circle",
  text: "Text table",
  pie: "Pie",
  treemap: "Treemap",
};

// Marks the Marks card can offer for a chart; lines, areas and dots need a horizontal axis
export function marksFor(plan: ChartPlan | null): DrawnMark[] {
  if (plan?.type === "card") return [];
  if (!plan || plan.type === "scatter") return ["circle"];
  let marks: DrawnMark[] = ["bar", "line", "area", "circle", "text"];
  if (plan.horizontal) marks = ["bar", "text"];
  // Parts of a whole: one value per category, adding up (so no dates, Color or averages)
  if (!plan.color && plan.dimension.type !== "date" && plan.agg !== "avg") {
    marks.push("pie", "treemap");
  }
  return marks;
}

// Either a chart (with notes about fields it ignored) or a hint saying what to drop next
export type PickResult =
  | { plan: ChartPlan; notes: string[] }
  | { plan: null; hint: string };

type Resolved = { pill: Pill; field: Field };

export const EMPTY_HINT = "Drop fields on Columns and Rows to see a chart.";

export function pickChart(spec: ViewSpec, fields: Field[]): PickResult {
  const byName = new Map(fields.map((f) => [f.name, f]));
  const resolve = (pills: Pill[]): Resolved[] =>
    pills.flatMap((pill) => {
      const field = byName.get(pill.field);
      return field ? [{ pill, field }] : [];
    });

  const columns = resolve(spec.columns);
  const rows = resolve(spec.rows);
  const dimOf = (list: Resolved[]) => list.find((p) => p.field.role === "dimension");
  const measureOf = (list: Resolved[]) => list.find((p) => p.field.role === "measure");

  const colorField = spec.color ? byName.get(spec.color.field) : undefined;
  const color = colorField?.role === "dimension" ? colorField : undefined;

  // A measure on Label: the card's number when Columns and Rows are empty, as in Tableau
  let label: Resolved | undefined;
  const labelField = spec.label ? byName.get(spec.label.field) : undefined;
  if (spec.label && labelField?.role === "measure") label = { pill: spec.label, field: labelField };

  const plan = choose(columns, rows, dimOf, measureOf, color, label);
  if (!plan) return { plan: null, hint: hintFor(columns, rows) };
  if (plan.type === "card") {
    const notes = spec.color ? ["A card shows one number, so Color isn't used."] : [];
    if (label && plan.measure.name !== label.field.name) {
      notes.push(`Not shown yet: ${label.field.name} on Label. Remove it, or clear Columns and Rows to see it as a card.`);
    }
    return { plan, notes };
  }
  // A chosen mark that doesn't fit this view falls back to Automatic, and says so
  const notes: string[] = [];
  if (plan.type !== "scatter" && spec.mark !== "auto") {
    if (marksFor(plan).includes(spec.mark)) {
      plan.mark = spec.mark;
    } else {
      notes.push(`${MARK_NAME[spec.mark]} doesn't fit this view, so the automatic chart is shown.`);
    }
  }

  // Fields on the shelves that this chart doesn't use yet
  const used = new Set(
    plan.type === "scatter"
      ? [plan.x.name, plan.y.name]
      : [plan.dimension.name, plan.measure.name]
  );
  const ignored = [...columns, ...rows]
    .map((p) => p.field.name)
    .filter((name) => !used.has(name));
  const labelUsed = plan.type !== "scatter" && plan.measure.name === label?.field.name;
  if (label && !labelUsed) {
    notes.push(`Labels on marks come later, so ${label.field.name} on Label isn't shown in this chart.`);
  }
  if (ignored.length) {
    notes.push(
      `Not shown yet: ${ignored.join(", ")}. Charts use one field on Columns and one on Rows for now.`
    );
  }

  return { plan, notes };
}

function choose(
  columns: Resolved[],
  rows: Resolved[],
  dimOf: (l: Resolved[]) => Resolved | undefined,
  measureOf: (l: Resolved[]) => Resolved | undefined,
  color: Field | undefined,
  label: Resolved | undefined
): ChartPlan | null {
  const colDim = dimOf(columns);
  const colMeasure = measureOf(columns);
  const rowDim = dimOf(rows);
  const rowMeasure = measureOf(rows);

  // Dimension on Columns, measure on Rows: vertical bars, or a line for dates
  if (colDim && rowMeasure) {
    return {
      type: colDim.field.type === "date" ? "line" : "bar",
      mark: colDim.field.type === "date" ? "line" : "bar",
      horizontal: false,
      dimension: colDim.field,
      measure: rowMeasure.field,
      agg: aggOf(rowMeasure.pill),
      grain: grainOf(colDim.pill),
      color,
    };
  }

  // Dimension on Rows, measure on Columns: horizontal bars
  if (rowDim && colMeasure) {
    return {
      type: "bar",
      mark: "bar",
      horizontal: true,
      dimension: rowDim.field,
      measure: colMeasure.field,
      agg: aggOf(colMeasure.pill),
      grain: grainOf(rowDim.pill),
      color,
    };
  }

  // Measure on both: scatter
  if (colMeasure && rowMeasure) {
    return { type: "scatter", x: colMeasure.field, y: rowMeasure.field, color };
  }

  // One measure and no dimension anywhere on the shelves: a card. Tableau needs a Text mark and
  // manual formatting for this; here it is automatic.
  const onShelves = [...columns, ...rows];
  const lone = onShelves.length === 1 ? onShelves[0] : undefined;
  if (lone && lone.field.role === "measure") {
    return { type: "card", measure: lone.field, agg: aggOf(lone.pill) };
  }
  if (onShelves.length === 0 && label) {
    return { type: "card", measure: label.field, agg: aggOf(label.pill) };
  }

  // Dimensions and no measure on the shelves, a measure on Label: a text table, as in Tableau
  const tableDim = rowDim ?? colDim;
  if (tableDim && label && !colMeasure && !rowMeasure) {
    return {
      type: "text",
      mark: "text",
      horizontal: tableDim === rowDim,
      dimension: tableDim.field,
      measure: label.field,
      agg: aggOf(label.pill),
      grain: grainOf(tableDim.pill),
      color,
    };
  }

  return null;
}

function hintFor(columns: Resolved[], rows: Resolved[]): string {
  if (columns.length === 0 && rows.length === 0) return EMPTY_HINT;

  const describe = (list: Resolved[], other: "Rows" | "Columns") => {
    const measure = list.find((p) => p.field.role === "measure");
    const hasDim = list.some((p) => p.field.role === "dimension");
    if (measure && hasDim) return `Move ${measure.field.name} to ${other}.`;
    if (measure) {
      return `Drop a dimension (blue) on ${other} to split ${measure.field.name}, or another measure for a scatter plot.`;
    }
    return `Drop a measure (green) on ${other} to see values.`;
  };

  if (rows.length === 0) return describe(columns, "Rows");
  if (columns.length === 0) return describe(rows, "Columns");
  return "Add a measure (green) to Columns or Rows to see values.";
}
