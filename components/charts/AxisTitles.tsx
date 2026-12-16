// The axis titles of a chart drawn on x and y axes: the category (or x measure) centred under
// the plot, the value measure rotated beside it. Unset ones are left out (panes draw them once).

import { axisTitle } from "./parts";

export default function AxisTitles({
  xLabel,
  yLabel,
  innerW,
  innerH,
  left,
  xTitleY,
}: {
  xLabel: string | null;
  yLabel: string | null;
  innerW: number;
  innerH: number;
  left: number; // the plot's left margin: the rotated title sits at its outer edge
  xTitleY: number; // baseline of the x title, below the axis labels
}) {
  return (
    <>
      {xLabel !== null && (
        <text x={innerW / 2} y={xTitleY} textAnchor="middle" {...axisTitle}>
          {xLabel}
        </text>
      )}
      {yLabel !== null && (
        <text
          transform={`translate(${-left + 12},${innerH / 2}) rotate(-90)`}
          textAnchor="middle"
          {...axisTitle}
        >
          {yLabel}
        </text>
      )}
    </>
  );
}
