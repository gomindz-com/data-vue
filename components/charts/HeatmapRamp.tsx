// The heatmap's legend: the measure's name over a light-to-dark ramp from its lowest to highest value.

import { axisText } from "./parts";
import { useFormats } from "./formats";

export const RAMP_HEIGHT = 28; // px the ramp takes above the grid
const RAMP_WIDTH = 140;

export default function HeatmapRamp({
  x,
  label,
  min,
  max,
}: {
  x: number;
  label: string; // e.g. SUM(Sales)
  min: number;
  max: number;
}) {
  const format = useFormats().value;
  return (
    <g>
      <defs>
        <linearGradient id="heat-ramp">
          <stop offset="0" stopColor="var(--seq-low)" />
          <stop offset="1" stopColor="var(--seq-high)" />
        </linearGradient>
      </defs>
      <text x={x} y={10} {...axisText}>
        {label}
      </text>
      <rect x={x} y={14} width={RAMP_WIDTH} height={8} rx={2} fill="url(#heat-ramp)" />
      <text x={x} y={RAMP_HEIGHT + 8} {...axisText}>
        {format.compact(min)}
      </text>
      <text x={x + RAMP_WIDTH} y={RAMP_HEIGHT + 8} textAnchor="end" {...axisText}>
        {format.compact(max)}
      </text>
    </g>
  );
}
