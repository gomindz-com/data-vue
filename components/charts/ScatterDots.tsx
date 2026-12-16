// The scatter's dots. Each carries a surface ring so overlaps stay readable; with a measure on
// Size the biggest are drawn first, so small dots stay on top and visible.

import { memo } from "react";
import { scaleLinear } from "@/lib/charts/scales";
import { DOT_RADIUS, sizeScale } from "@/lib/charts/sizes";
import type { XY } from "@/lib/query/types";

// Takes plain numbers and strings, not scale functions: memo compares props by identity, and
// rebuilt scales would redraw every dot on each hover move
const ScatterDots = memo(function ScatterDots({
  points,
  domain,
  sizeDomain,
  innerW,
  innerH,
  colorOf,
}: {
  points: XY[];
  domain: string; // "x0,x1,y0,y1" so it compares by value
  sizeDomain: string; // "min,max" of the Size measure; "" without one
  innerW: number;
  innerH: number;
  colorOf: (group: string) => string;
}) {
  const [x0, x1, y0, y1] = domain.split(",").map(Number);
  const sx = scaleLinear([x0, x1], [0, innerW]);
  const sy = scaleLinear([y0, y1], [innerH, 0]);

  let order = points.map((_, i) => i);
  let radius = points.map(() => DOT_RADIUS);
  const size = sizeScale(
    sizeDomain
      .split(",")
      .filter((v) => v !== "")
      .map(Number),
  );
  if (size) {
    radius = points.map((p) => size.radiusOf(p.size ?? size.min));
    order = order.sort((a, b) => radius[b] - radius[a]);
  }

  return (
    <g>
      {order.map((i) => (
        <circle
          key={i}
          cx={sx(points[i].x)}
          cy={sy(points[i].y)}
          r={radius[i]}
          fill={colorOf(points[i].group ?? "")}
          data-mark
          stroke="var(--chart-surface)"
          strokeWidth={1.5}
        />
      ))}
    </g>
  );
});

export default ScatterDots;
