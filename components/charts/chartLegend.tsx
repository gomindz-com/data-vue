// The legends above a chart, and the scales they share with the marks: Color's swatches or
// gradient, and Size's smallest and largest dot.

import type { ChartFormats } from "@/lib/charts/fieldFormats";
import type { ColorScale } from "@/lib/charts/palette";
import { shadeScale, shadeValues, type ShadeScale } from "@/lib/charts/shade";
import { sizeScale, type SizeScale } from "@/lib/charts/sizes";
import type { ChartView } from "@/lib/query/types";
import GradientLegend from "./GradientLegend";
import Legend from "./Legend";
import SizeLegend from "./SizeLegend";
import type { LegendHighlight } from "./useLegendHighlight";

export function chartLegend(
  view: ChartView,
  scale: ColorScale,
  formats: ChartFormats,
  highlight?: LegendHighlight,
) {
  const { plan } = view;
  const legends: React.ReactNode[] = [];

  // A heatmap names its Color values on the grid itself and draws its own value ramp
  const isHeatmap = plan.type !== "scatter" && plan.type !== "card" && plan.mark === "heatmap";
  if (plan.color && scale.names.length > 1 && !isHeatmap) {
    legends.push(
      <Legend
        key="color"
        title={plan.color.name}
        names={scale.names}
        colorOf={scale.colorOf}
        highlight={highlight}
      />,
    );
  }

  // A measure on Color: one gradient over every shaded bar, in every pane
  let shade: ShadeScale | null = null;
  if (plan.type !== "scatter" && plan.type !== "card" && plan.shade) {
    shade = shadeScale(shadeValues(view));
    const { field, agg } = plan.shade;
    const title = `${agg.toUpperCase()}(${field.name})`;
    const format = formats.measure(field.name, agg);
    if (shade)
      legends.push(<GradientLegend key="shade" title={title} scale={shade} format={format} />);
  }

  // A measure on Size: dot areas from the smallest value drawn to the largest
  let size: SizeScale | null = null;
  if (plan.type === "scatter" && plan.size && view.points) {
    const values = view.points.flatMap((p) => (p.size === undefined ? [] : [p.size]));
    size = sizeScale(values);
    const { field, agg } = plan.size;
    let title = field.name;
    if (plan.aggregate) title = `${agg.toUpperCase()}(${field.name})`;
    const format = formats.measure(field.name, plan.aggregate ? agg : null);
    if (size) legends.push(<SizeLegend key="size" title={title} scale={size} format={format} />);
  }

  let legend: React.ReactNode = null;
  if (legends.length > 0)
    legend = <div className="flex flex-wrap items-start gap-x-6 gap-y-3">{legends}</div>;
  return { legend, shade, size };
}
