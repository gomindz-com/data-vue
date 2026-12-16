// The hovered bar's or line point's tooltip: each series' value, and the stack total when it
// adds up (lines pass showTotal false: they don't stack).

import { tooltipText } from "@/lib/charts/fieldFormats";
import { tooltipKey } from "@/lib/query/types";
import { useFormats } from "./formats";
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
  const { value, formats } = useFormats();
  const present = data.series.filter((s) => s.values[hover.label] !== undefined);
  const rows: TooltipRow[] = [];
  for (const s of present) {
    rows.push({
      name: hasColor ? s.name : measureLabel,
      value: value.full(s.values[hover.label]),
      color: colorOf(s.name),
    });
    // The Tooltip shelf's fields for this mark, under its own row
    const extras = data.tooltips?.[tooltipKey(hover.label, s.name)] ?? [];
    for (const extra of extras) {
      rows.push({
        name: `${hasColor ? "  " : ""}${extra.name}`,
        value: tooltipText(extra, formats),
      });
    }
  }
  if (hasColor && showTotal && data.series.length > 1) {
    const total = data.series.reduce((sum, s) => sum + (s.values[hover.label] ?? 0), 0);
    rows.push({ name: "Total", value: value.full(total) });
  }

  let title = hover.label;
  if (chart.formatLabel) title = chart.formatLabel(hover.label);
  return <ChartTooltip x={hover.x} y={hover.y} width={chart.width} title={title} rows={rows} />;
}
