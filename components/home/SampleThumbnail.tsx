import type { Sample } from "@/lib/samples";

// Decorative previews drawn with the chart palette tokens, so they follow the theme
export default function SampleThumbnail({ kind }: { kind: Sample["kind"] }) {
  return (
    <svg viewBox="0 0 160 80" className="h-full w-full" aria-hidden>
      {kind === "bars" && (
        <>
          <line x1="8" y1="76" x2="152" y2="76" stroke="var(--chart-axis)" />
          {[
            [26, 44],
            [56, 18],
            [86, 52],
            [116, 30],
          ].map(([x, y]) => (
            <path
              key={x}
              d={`M${x},76 V${y + 4} Q${x},${y} ${x + 4},${y} H${x + 14} Q${x + 18},${y} ${x + 18},${y + 4} V76 Z`}
              fill="var(--series-1)"
            />
          ))}
        </>
      )}

      {kind === "lines" && (
        <>
          <line x1="8" y1="76" x2="152" y2="76" stroke="var(--chart-axis)" />
          <polyline
            points="12,54 44,30 76,44 108,16 148,28"
            fill="none"
            stroke="var(--series-1)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="12,66 44,52 76,60 108,42 148,50"
            fill="none"
            stroke="var(--series-2)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {kind === "table" && (
        <>
          <rect x="12" y="8" width="136" height="12" rx="3" fill="var(--series-1)" opacity="0.85" />
          {[28, 44, 60].map((y) => (
            <g key={y}>
              <rect x="12" y={y} width="36" height="9" rx="2" fill="var(--chart-axis)" />
              <rect x="56" y={y} width="42" height="9" rx="2" fill="var(--chart-grid)" />
              <rect x="106" y={y} width="42" height="9" rx="2" fill="var(--chart-grid)" />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}
