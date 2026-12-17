// The heatmap's legend: the measure's name over its color ramp, lowest to highest value.
// A diverging ramp marks where 0 falls, as the legend for a measure on Color does.

import type { ShadeScale } from "@/lib/charts/shade";
import { axisText } from "./parts";
import { useFormats } from "./formats";

export const RAMP_HEIGHT = 28; // px the ramp takes above the grid
const RAMP_WIDTH = 140;

export default function HeatmapRamp({
  x,
  label,
  scale,
}: {
  x: number;
  label: string; // e.g. SUM(Sales)
  scale: ShadeScale;
}) {
  const format = useFormats().value;
  const { min, max } = scale;
  const zeroAt = (0 - min) / (max - min);
  // Near either end, "0" would sit on top of the end label
  const showZero = scale.diverging && zeroAt > 0.18 && zeroAt < 0.82;
  return (
    <g>
      <defs>
        <linearGradient id="heat-ramp">
          <stop offset="0" stopColor={scale.colorOf(min)} />
          {scale.diverging && <stop offset={zeroAt} stopColor={scale.colorOf(0)} />}
          <stop offset="1" stopColor={scale.colorOf(max)} />
        </linearGradient>
      </defs>
      <text x={x} y={10} {...axisText}>
        {label}
      </text>
      <rect x={x} y={14} width={RAMP_WIDTH} height={8} rx={2} fill="url(#heat-ramp)" />
      <text x={x} y={RAMP_HEIGHT + 8} {...axisText}>
        {format.compact(min)}
      </text>
      {showZero && (
        <text x={x + RAMP_WIDTH * zeroAt} y={RAMP_HEIGHT + 8} textAnchor="middle" {...axisText}>
          0
        </text>
      )}
      <text x={x + RAMP_WIDTH} y={RAMP_HEIGHT + 8} textAnchor="end" {...axisText}>
        {format.compact(max)}
      </text>
    </g>
  );
}
