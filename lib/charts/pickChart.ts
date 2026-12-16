import type { Field } from "../types";
import {
  aggOf,
  grainOf,
  addsUp,
  isContinuous,
  type AggFn,
  type DateGrain,
  type MarkType,
  type Pill,
  type PillSort,
  type ViewSpec,
} from "../spec";

// What to draw, resolved from the view spec. Not the same thing as the ViewSpec.
export type ChartPlan =
  | SeriesPlan
  | ScatterPlan
  | { type: "card"; measure: Field; agg: AggFn; color?: undefined }; // one big number (a KPI)

// Two measures against each other. Aggregated (Tableau's default), one dot per combination of
// the Color and Detail values; with Aggregate Measures off, one dot per row.
export type ScatterPlan = {
  type: "scatter";
  x: Field;
  y: Field;
  xAgg: AggFn;
  yAgg: AggFn;
  color?: Field;
  aggregate: boolean;
  detail: { field: Field; grain: DateGrain }[];
  size?: { field: Field; agg: AggFn }; // a measure on Size
};

// A field on the Marks card's Tooltip; agg and grain apply to measures and dates
export type TooltipField = { field: Field; agg: AggFn; grain: DateGrain };

// A dimension split by a measure (and maybe by Color): every chart except scatter and card
export type SeriesPlan = {
  type: "bar" | "line" | "text"; // what Automatic picks
  mark: DrawnMark; // what is drawn: Automatic, or the Marks card override
  horizontal: boolean; // true when the dimension is on Rows
  dimension: Field;
  measure: Field;
  agg: AggFn;
  grain: DateGrain;
  continuous: boolean; // the dimension's pill is continuous: a date value placed by time
  color?: Field;
  shade?: { field: Field; agg: AggFn }; // a measure on Color: each bar shaded by its value
  markLabel?: { field: Field; agg: AggFn }; // a measure on Label: each bar shows its value
  sort?: PillSort; // the dimension's sort: by the measure, or Z to A
  // Where the dimension's pill sits, so the axis sort button can set its sort
  sortTarget: { shelf: "columns" | "rows"; index: number };
  pane?: Pane; // a second dimension: one copy of the chart per value
  // Two or more measures on the measure shelf: one chart per measure, each with its own axis.
  // The first is `measure`/`agg`; it also drives the sort.
  measures?: { field: Field; agg: AggFn }[];
  tooltip?: TooltipField[]; // shown on hover, one value per mark (never splits marks)
};

// Tableau's panes. Nested: both dimensions share a shelf, the first is the outer header and each
// pane lists only its own categories. Not nested: the other shelf holds the second dimension
// (small multiples), and every pane lists every category so the marks line up.
export type Pane = { field: Field; grain: DateGrain; direction: "across" | "down"; nested: boolean };

export type DrawnMark = Exclude<MarkType, "auto">;

export const MARK_NAME: Record<DrawnMark, string> = {
  bar: "Bar",
  line: "Line",
  area: "Area",
  circle: "Circle",
  text: "Text table",
  pie: "Pie",
  treemap: "Treemap",
  heatmap: "Heatmap",
};

// Marks the Marks card can offer for a chart; lines, areas and dots need a horizontal axis
export function marksFor(plan: ChartPlan | null): DrawnMark[] {
  if (plan?.type === "card") return [];
  if (!plan || plan.type === "scatter") return ["circle"];
  let marks: DrawnMark[] = ["bar", "line", "area", "circle", "text"];
  if (plan.horizontal) marks = ["bar", "text"];
  // One chart per measure: bars or lines, each on its own axis
  if (plan.measures) return marks.filter((m) => m !== "text");
  // Parts of a whole: one value per category, adding up (so no dates, Color or averages)
  if (!plan.color && plan.dimension.type !== "date" && addsUp(plan.agg)) {
    marks.push("pie", "treemap");
  }
  // Two dimensions (one on Color) make the grid's two sides
  // In panes each heatmap would need its own scale, so it isn't offered there
  if (plan.color && !plan.pane) marks.push("heatmap");
  return marks;
}

// Either a chart (with notes about fields it ignored) or a hint saying what to drop next
export type PickResult =
  | { plan: ChartPlan; notes: string[] }
  | { plan: null; hint: string };

// index: the pill's position on its shelf in the spec
type Resolved = { pill: Pill; field: Field; index: number };

export const EMPTY_HINT = "Drop fields on Columns and Rows to see a chart.";

export function pickChart(spec: ViewSpec, fields: Field[]): PickResult {
  const byName = new Map(fields.map((f) => [f.name, f]));
  const resolve = (pills: Pill[]): Resolved[] =>
    pills.flatMap((pill, index) => {
      const field = byName.get(pill.field);
      return field ? [{ pill, field, index }] : [];
    });

  const columns = resolve(spec.columns);
  const rows = resolve(spec.rows);
  const dimOf = (list: Resolved[]) => list.find((p) => p.field.role === "dimension");
  // A discrete measure makes headers, not an axis: it shows as the values of a text table
  const isAxisMeasure = (p: Resolved) =>
    p.field.role === "measure" && isContinuous(p.pill, p.field);
  const measureOf = (list: Resolved[]) => list.find(isAxisMeasure);
  const discreteMeasure = [...columns, ...rows].find(
    (p) => p.field.role === "measure" && !isAxisMeasure(p)
  );

  const colorField = spec.color ? byName.get(spec.color.field) : undefined;
  const color = colorField?.role === "dimension" ? colorField : undefined;

  // A measure on Label: the card's number when Columns and Rows are empty, as in Tableau
  let label: Resolved | undefined;
  const labelField = spec.label ? byName.get(spec.label.field) : undefined;
  if (spec.label && labelField?.role === "measure") {
    label = { pill: spec.label, field: labelField, index: 0 };
  }

  const plan = choose(columns, rows, dimOf, measureOf, color, label ?? discreteMeasure);
  if (!plan) return { plan: null, hint: hintFor(columns, rows) };
  if (plan.type === "card") {
    const notes = spec.color ? ["A card shows one number, so Color isn't used."] : [];
    if (label && plan.measure.name !== label.field.name) {
      notes.push(`Not shown yet: ${label.field.name} on Label. Remove it, or clear Columns and Rows to see it as a card.`);
    }
    return { plan, notes };
  }
  const notes: string[] = [];
  // Several measures on the measure shelf: one chart each (Tableau's one axis per measure).
  // Not in panes, nor as a text table (Tableau's Measure Names columns), for now.
  if (plan.type !== "scatter") {
    const measureShelf = plan.horizontal ? columns : rows;
    const measures = measureShelf.filter(isAxisMeasure);
    if (measures.length >= 2 && !plan.pane && plan.type !== "text") {
      plan.measures = measures.map((m) => ({ field: m.field, agg: aggOf(m.pill) }));
    } else if (measures.length >= 2) {
      notes.push(`Several measures draw as separate charts without panes for now, so only ${plan.measure.name} is shown.`);
    }
  }

  // A chosen mark that doesn't fit this view falls back to Automatic, and says so
  if (plan.type !== "scatter" && spec.mark !== "auto") {
    if (marksFor(plan).includes(spec.mark)) {
      plan.mark = spec.mark;
    } else {
      notes.push(`${MARK_NAME[spec.mark]} doesn't fit this view, so the automatic chart is shown.`);
    }
  }

  // Size and Detail change scatter dots only, for now
  const sizeField = spec.size ? byName.get(spec.size.field) : undefined;
  const detail = spec.detail.flatMap((pill) => {
    const field = byName.get(pill.field);
    if (field?.role !== "dimension") return [];
    return [{ field, grain: grainOf(pill) }];
  });
  if (plan.type === "scatter") {
    plan.aggregate = spec.aggregate;
    plan.detail = detail;
    if (spec.size && sizeField?.role === "measure") {
      plan.size = { field: sizeField, agg: aggOf(spec.size) };
    }
  } else {
    if (sizeField) notes.push(`Size works on scatter plots only for now, so ${sizeField.name} isn't shown.`);
    if (detail.length > 0) {
      const names = detail.map((d) => d.field.name).join(", ");
      notes.push(`Detail splits scatter plots only for now, so ${names} isn't used.`);
    }
  }

  // Tooltip fields show in the hover card of bars, lines and areas
  const tooltip = spec.tooltip.flatMap((pill) => {
    const field = byName.get(pill.field);
    if (!field) return [];
    return [{ field, agg: aggOf(pill), grain: grainOf(pill) }];
  });
  const hovers = plan.type !== "scatter" && ["bar", "line", "area", "circle"].includes(plan.mark);
  if (tooltip.length > 0 && plan.type !== "scatter" && hovers) plan.tooltip = tooltip;
  if (tooltip.length > 0 && !hovers) {
    notes.push("Tooltip fields show on bars, lines and areas for now.");
  }

  // A measure on Color shades each bar by its value (bars only, for now)
  if (spec.color && colorField?.role === "measure") {
    if (plan.type !== "scatter" && plan.mark === "bar") {
      plan.shade = { field: colorField, agg: aggOf(spec.color) };
    } else {
      notes.push(`A measure on Color shades bars only for now, so ${colorField.name} isn't shown.`);
    }
  }

  // Fields on the shelves that this chart doesn't use yet
  const used = new Set(
    plan.type === "scatter"
      ? [plan.x.name, plan.y.name]
      : [plan.dimension.name, plan.measure.name]
  );
  if (plan.type !== "scatter" && plan.pane) used.add(plan.pane.field.name);
  if (plan.type !== "scatter" && plan.measures) {
    for (const m of plan.measures) used.add(m.field.name);
  }
  const ignored = [...columns, ...rows]
    .map((p) => p.field.name)
    .filter((name) => !used.has(name));
  // A measure on Label writes each bar's value on it (one series only: stacked labels come later).
  // A text table's values already are the Label measure.
  if (label && plan.type !== "text") {
    if (plan.type !== "scatter" && plan.mark === "bar" && !plan.color) {
      plan.markLabel = { field: label.field, agg: aggOf(label.pill) };
    } else {
      notes.push(`Labels show on bars without Color for now, so ${label.field.name} on Label isn't shown.`);
    }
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

  // Dimension on Columns, measure on Rows: vertical bars, or a line for dates.
  // The last dimension on Columns draws the marks; a second one makes panes.
  if (colDim && rowMeasure) {
    const colDims = columns.filter((p) => p.field.role === "dimension");
    const inner = colDims[colDims.length - 1];
    const outerRow = dimOf(rows);
    let pane: Pane | undefined;
    if (colDims.length >= 2) {
      pane = { field: colDims[0].field, grain: grainOf(colDims[0].pill), direction: "across", nested: true };
    } else if (outerRow) {
      pane = { field: outerRow.field, grain: grainOf(outerRow.pill), direction: "down", nested: false };
    }
    const isDate = inner.field.type === "date";
    return {
      type: isDate ? "line" : "bar",
      mark: isDate ? "line" : "bar",
      horizontal: false,
      dimension: inner.field,
      measure: rowMeasure.field,
      agg: aggOf(rowMeasure.pill),
      grain: grainOf(inner.pill),
      continuous: isContinuous(inner.pill, inner.field),
      color,
      pane,
      sort: inner.pill.sort,
      sortTarget: { shelf: "columns", index: inner.index },
    };
  }

  // Dimension on Rows, measure on Columns: horizontal bars. The last dimension on Rows draws
  // the bars; a second one nests them in panes down, one on Columns sets panes across.
  if (rowDim && colMeasure) {
    const rowDims = rows.filter((p) => p.field.role === "dimension");
    const inner = rowDims[rowDims.length - 1];
    const outerCol = dimOf(columns);
    let pane: Pane | undefined;
    if (rowDims.length >= 2) {
      pane = { field: rowDims[0].field, grain: grainOf(rowDims[0].pill), direction: "down", nested: true };
    } else if (outerCol) {
      pane = { field: outerCol.field, grain: grainOf(outerCol.pill), direction: "across", nested: false };
    }
    return {
      type: "bar",
      mark: "bar",
      horizontal: true,
      dimension: inner.field,
      measure: colMeasure.field,
      agg: aggOf(colMeasure.pill),
      grain: grainOf(inner.pill),
      continuous: isContinuous(inner.pill, inner.field),
      color,
      pane,
      sort: inner.pill.sort,
      sortTarget: { shelf: "rows", index: inner.index },
    };
  }

  // Measure on both: scatter
  if (colMeasure && rowMeasure) {
    return {
      type: "scatter",
      x: colMeasure.field,
      y: rowMeasure.field,
      xAgg: aggOf(colMeasure.pill),
      yAgg: aggOf(rowMeasure.pill),
      color,
      aggregate: true,
      detail: [],
    };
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
      continuous: false,
      color,
      sort: tableDim.pill.sort,
      sortTarget: { shelf: tableDim === rowDim ? "rows" : "columns", index: tableDim.index },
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
