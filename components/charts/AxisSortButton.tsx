// Tableau's quick sort on an axis: click for largest first, again for smallest first, again to
// clear. Drawn inside the chart's SVG, beside the value axis title.

import type { SortControl } from "./parts";

const SIZE = 18;
const NEXT_WORD = {
  none: "largest first",
  desc: "smallest first",
  asc: "the original order",
};

export default function AxisSortButton({
  x,
  y,
  measureLabel,
  control,
}: {
  x: number; // top-left corner
  y: number;
  measureLabel: string;
  control: SortControl;
}) {
  const state = control.direction ?? "none";
  let glyph = "⇅";
  if (state === "desc") glyph = "↓";
  if (state === "asc") glyph = "↑";
  const label = `Sort by ${measureLabel}: show ${NEXT_WORD[state]}`;

  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={state !== "none"}
      className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-ring"
      onClick={control.onToggle}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        control.onToggle();
      }}
    >
      <title>{label}</title>
      <rect
        x={x}
        y={y}
        width={SIZE}
        height={SIZE}
        rx={4}
        fill={state === "none" ? "transparent" : "var(--chart-grid)"}
        stroke="var(--chart-axis)"
      />
      <text
        x={x + SIZE / 2}
        y={y + SIZE / 2}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={12}
        fill="var(--chart-ink)"
      >
        {glyph}
      </text>
    </g>
  );
}
