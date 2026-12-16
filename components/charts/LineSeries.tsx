// One series of a line chart: its 2px line (or filled area, or dots alone) and its point markers.

import type { Series } from "@/lib/query/types";

// Overlapping areas muddy fast, so with several series the fills fade and the lines carry it
const AREA_FILL_ONE = 0.2;
const AREA_FILL_MANY = 0.06;

export default function LineSeries({
  series,
  labels,
  xs,
  y,
  color,
  shape,
  manySeries,
  showMarkers,
  hoverLabel,
}: {
  series: Series;
  labels: string[];
  xs: number[]; // x of each label, by index
  y: (v: number) => number;
  color: string;
  shape: "line" | "area" | "circle"; // area: filled down to zero; circle: dots only
  manySeries: boolean;
  showMarkers: boolean; // otherwise only the hovered point shows
  hoverLabel: string | null;
}) {
  const pts = labels
    .map((label, j) => ({ label, px: xs[j], v: series.values[label] }))
    .filter((p) => p.v !== undefined);
  const path = pts.map((p, k) => `${k === 0 ? "M" : "L"}${p.px},${y(p.v)}`).join(" ");

  // The area runs along the line and closes back on the zero line
  let area = "";
  if (shape === "area" && pts.length > 0) {
    area = `${path} L${pts[pts.length - 1].px},${y(0)} L${pts[0].px},${y(0)} Z`;
  }

  return (
    <g>
      {area && (
        <path
          d={area}
          fill={color}
          fillOpacity={manySeries ? AREA_FILL_MANY : AREA_FILL_ONE}
          data-mark
        />
      )}
      {shape !== "circle" && (
        <path
          d={path}
          fill="none"
          stroke={color}
          data-mark
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {pts.map((p) => {
        const hovered = p.label === hoverLabel;
        if (!showMarkers && !hovered) return null;
        return (
          <circle
            key={p.label}
            cx={p.px}
            cy={y(p.v)}
            r={hovered ? 5 : 4}
            fill={color}
            data-mark
            stroke="var(--chart-surface)"
            strokeWidth={2}
          />
        );
      })}
    </g>
  );
}
