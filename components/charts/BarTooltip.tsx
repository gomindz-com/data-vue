// The hovered bar's or line point's tooltip: each series' value, and the stack total when it
// adds up (lines pass showTotal false: they don't stack).

import { formatValue } from "@/lib/charts/format";
import { ChartTooltip, type TooltipRow } from "./ChartTooltip";
import type { BarProps } from "./barProps";

export default function BarTooltip({
  hover,
  chart,
  measureLabel,
}: {
  hover: { label: string; x: number; y: number };
  chart: BarProps; // the bar chart's own props
  measureLabel: string;
}) {
  const { data, hasColor, showTotal, colorOf } = chart;
  const present = data.series.filter((s) => s.values[hover.label] !== undefined);
  const rows: TooltipRow[] = present.map((s) => ({
    name: hasColor ? s.name : measureLabel,
    value: formatValue(s.values[hover.label]),
    color: colorOf(s.name),
  }));
  if (hasColor && showTotal && data.series.length > 1) {
    const total = data.series.reduce((sum, s) => sum + (s.values[hover.label] ?? 0), 0);
    rows.push({ name: "Total", value: formatValue(total) });
  }

  let title = hover.label;
  if (chart.formatLabel) title = chart.formatLabel(hover.label);
  return <ChartTooltip x={hover.x} y={hover.y} width={chart.width} title={title} rows={rows} />;
}
