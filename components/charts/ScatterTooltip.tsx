// The hovered dot's tooltip: its Detail values as the title, then Color, the two measures and Size.

import type { ChartFormats } from "@/lib/charts/fieldFormats";
import { useFormats } from "./formats";
import type { ScatterPlan } from "@/lib/charts/pickChart";
import type { XY } from "@/lib/query/types";
import type { AggFn } from "@/lib/spec";
import type { Field } from "@/lib/types";
import { ChartTooltip, type TooltipRow } from "./ChartTooltip";

// Aggregated dots are SUM(Sales) and so on; with Aggregate Measures off, each row's own value
export function measureName(plan: ScatterPlan, field: Field, agg: AggFn): string {
  if (plan.aggregate) return `${agg.toUpperCase()}(${field.name})`;
  return field.name;
}

export default function ScatterTooltip({
  plan,
  point,
  at,
  width,
  colorOf,
}: {
  plan: ScatterPlan;
  point: XY;
  at: { x: number; y: number }; // the pointer, in chart pixels
  width: number;
  colorOf: (group: string) => string;
}) {
  const { formats } = useFormats();
  return (
    <ChartTooltip
      x={at.x}
      y={at.y}
      width={width}
      title={titleOf(plan, point, formats)}
      rows={tooltipRows(plan, point, colorOf, formats)}
    />
  );
}

// The dot's Detail values (dates as their bucket), else its Color value
function titleOf(plan: ScatterPlan, point: XY, formats: ChartFormats): string {
  if (point.detail) {
    const values = point.detail.map((value, i) => {
      const { field, grain } = plan.detail[i];
      if (field.type === "date") return formats.bucket(field.name, value, grain);
      return value;
    });
    return values.join(" · ");
  }
  if (point.group !== undefined) return point.group;
  if (plan.aggregate) return "All rows";
  return "Row";
}

function tooltipRows(
  plan: ScatterPlan,
  point: XY,
  colorOf: (group: string) => string,
  formats: ChartFormats,
): TooltipRow[] {
  const rows: TooltipRow[] = [];
  const print = (field: string, agg: AggFn, v: number) =>
    formats.measure(field, plan.aggregate ? agg : null).full(v);
  const group = point.group;
  // With Detail as the title, Color gets its own row; otherwise the title is the Color value
  // and its swatch goes on the first measure
  let swatch: string | undefined;
  if (plan.color && group !== undefined) {
    if (point.detail) rows.push({ name: plan.color.name, value: group, color: colorOf(group) });
    else swatch = colorOf(group);
  }
  rows.push({
    name: measureName(plan, plan.x, plan.xAgg),
    value: print(plan.x.name, plan.xAgg, point.x),
    color: swatch,
  });
  rows.push({
    name: measureName(plan, plan.y, plan.yAgg),
    value: print(plan.y.name, plan.yAgg, point.y),
  });
  if (plan.size && point.size !== undefined) {
    const sizeName = measureName(plan, plan.size.field, plan.size.agg);
    rows.push({ name: sizeName, value: print(plan.size.field.name, plan.size.agg, point.size) });
  }
  return rows;
}
