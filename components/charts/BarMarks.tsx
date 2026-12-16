// One label's stacked bar, either orientation, plus its value when a measure is on Label.
// A 2px gap separates segments; the outermost segment on each side of 0 gets rounded corners.

import type { Grouped } from "@/lib/query/types";
import { stackBar } from "@/lib/charts/bars";
import { axisText, barPath } from "./parts";
import { useFormats } from "./formats";

const GAP = 2;

export default function BarMarks({
  data,
  label,
  value,
  start,
  thickness,
  horizontal,
  colorOf,
  shadeOf,
}: {
  data: Grouped;
  label: string;
  value: (v: number) => number; // data value → px along the value axis
  start: number; // px where the bar starts across the category axis
  thickness: number;
  horizontal: boolean;
  colorOf: (series: string) => string;
  shadeOf?: (value: number) => string;
}) {
  const format = useFormats().label;
  const { segments, pos, neg } = stackBar(data, label);
  // A measure on Color shades the whole bar by its own value; otherwise each series' color
  const shade = data.shades?.[label];
  const fillOf = (series: string) => {
    if (shadeOf && shade !== undefined) return shadeOf(shade);
    return colorOf(series);
  };

  const paths = segments.map((seg) => {
    const gap = seg.from === 0 ? 0 : GAP;
    const up = seg.to > 0;
    let d: string;
    if (horizontal) {
      const a = up ? value(seg.from) + gap : value(seg.to);
      const b = up ? value(seg.to) : value(seg.from) - gap;
      const corner = up ? "right" : "left";
      d = barPath(a, start, b - a, thickness, seg.outer ? corner : "none");
    } else {
      const a = up ? value(seg.to) : value(seg.from) + gap;
      const b = up ? value(seg.from) - gap : value(seg.to);
      const corner = up ? "top" : "bottom";
      d = barPath(start, a, thickness, b - a, seg.outer ? corner : "none");
    }
    if (!d) return null;
    return <path key={seg.series} d={d} fill={fillOf(seg.series)} data-mark />;
  });

  const markValue = data.markLabels?.[label];
  if (markValue === undefined) return <>{paths}</>;
  const negative = markValue < 0;
  const middle = start + thickness / 2;
  const text = format.compact(markValue);
  if (horizontal) {
    return (
      <>
        {paths}
        <text
          data-mark-label
          x={negative ? value(neg) - 6 : value(pos) + 6}
          y={middle}
          textAnchor={negative ? "end" : "start"}
          dominantBaseline="middle"
          {...axisText}
          fill="var(--chart-ink)"
        >
          {text}
        </text>
      </>
    );
  }
  return (
    <>
      {paths}
      <text
        data-mark-label
        x={middle}
        y={negative ? value(neg) + 14 : value(pos) - 6}
        textAnchor="middle"
        {...axisText}
        fill="var(--chart-ink)"
      >
        {text}
      </text>
    </>
  );
}
