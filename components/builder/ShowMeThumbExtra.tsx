// Show Me thumbnails for side-by-side bars, circle views and discrete lines (the rest are in
// ShowMeThumb). Our own drawings, in the chart palette.

import type { ShowMeType } from "@/lib/charts/showMe";

const S1 = "var(--series-1)";
const S2 = "var(--series-2)";
const AXIS = "var(--chart-axis)";

export const EXTRA_THUMBS = new Set<ShowMeType>([
  "sidebyside",
  "circles",
  "sidecircles",
  "line-discrete",
]);

export default function ShowMeThumbExtra({ type }: { type: ShowMeType }) {
  return (
    <svg viewBox="0 0 48 36" className="h-full w-full" aria-hidden>
      <line x1="4" y1="32" x2="44" y2="32" stroke={AXIS} />
      {type === "sidebyside" &&
        [6, 26].map((x) => (
          <g key={x}>
            <rect x={x} y="12" width="7" height="20" rx="1" fill={S1} />
            <rect x={x + 8} y="20" width="7" height="12" rx="1" fill={S2} />
          </g>
        ))}
      {type === "circles" &&
        [
          [10, 12, S1],
          [10, 22, S2],
          [24, 8, S1],
          [24, 18, S2],
          [38, 16, S1],
          [38, 26, S2],
        ].map(([x, y, fill]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill={String(fill)} />)}
      {type === "sidecircles" && (
        <>
          <line x1="24" y1="4" x2="24" y2="32" stroke={AXIS} />
          {[
            [9, 14],
            [17, 22],
            [31, 10],
            [39, 20],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3" fill={S1} />
          ))}
        </>
      )}
      {type === "line-discrete" && (
        <>
          <polyline
            points="7,22 15,12 23,18 31,8 39,14"
            fill="none"
            stroke={S1}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {[7, 15, 23, 31, 39].map((x) => (
            <line key={x} x1={x} y1="32" x2={x} y2="34" stroke={AXIS} />
          ))}
        </>
      )}
    </svg>
  );
}
