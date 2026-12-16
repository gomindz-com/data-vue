// Gridlines across a bar chart at each tick, with the tick values when this pane shows the axis.

import { axisText } from "./parts";

export default function ValueGrid({
  ticks,
  format,
  scale,
  length,
  horizontal = false,
  showValues,
}: {
  ticks: number[];
  format: (v: number) => string;
  scale: (v: number) => number;
  length: number; // px the lines span: plot height for horizontal bars, width for vertical
  horizontal?: boolean; // horizontal bars: the value axis runs along the bottom
  showValues: boolean;
}) {
  return ticks.map((t) => {
    const at = scale(t);
    if (horizontal) {
      return (
        <g key={t}>
          <line x1={at} x2={at} y1={0} y2={length} stroke="var(--chart-grid)" />
          {showValues && (
            <text x={at} y={length + 18} textAnchor="middle" {...axisText}>
              {format(t)}
            </text>
          )}
        </g>
      );
    }
    return (
      <g key={t}>
        <line x1={0} x2={length} y1={at} y2={at} stroke="var(--chart-grid)" />
        {showValues && (
          <text x={-8} y={at} textAnchor="end" dominantBaseline="middle" {...axisText}>
            {format(t)}
          </text>
        )}
      </g>
    );
  });
}
