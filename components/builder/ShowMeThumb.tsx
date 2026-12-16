// Show Me thumbnails: our own small drawings of each chart type, in the chart palette.

import type { ShowMeType } from "@/lib/charts/showMe";
import ShowMeThumbExtra, { EXTRA_THUMBS } from "./ShowMeThumbExtra";

const S1 = "var(--series-1)";
const S2 = "var(--series-2)";
const S3 = "var(--series-3)";
const AXIS = "var(--chart-axis)";

export default function ShowMeThumb({ type }: { type: ShowMeType }) {
  if (EXTRA_THUMBS.has(type)) return <ShowMeThumbExtra type={type} />;
  return (
    <svg viewBox="0 0 48 36" className="h-full w-full" aria-hidden>
      {type === "bar" && (
        <>
          <line x1="4" y1="32" x2="44" y2="32" stroke={AXIS} />
          <rect x="8" y="16" width="7" height="16" rx="1" fill={S1} />
          <rect x="20" y="6" width="7" height="26" rx="1" fill={S1} />
          <rect x="32" y="20" width="7" height="12" rx="1" fill={S1} />
        </>
      )}
      {type === "hbar" && (
        <>
          <line x1="6" y1="4" x2="6" y2="32" stroke={AXIS} />
          <rect x="6" y="6" width="30" height="6" rx="1" fill={S1} />
          <rect x="6" y="15" width="20" height="6" rx="1" fill={S1} />
          <rect x="6" y="24" width="36" height="6" rx="1" fill={S1} />
        </>
      )}
      {type === "stacked" && (
        <>
          <line x1="4" y1="32" x2="44" y2="32" stroke={AXIS} />
          {[
            [8, 10, 8],
            [20, 6, 12],
            [32, 12, 6],
          ].map(([x, a, b]) => (
            <g key={x}>
              <rect x={x} y={32 - a} width="7" height={a} fill={S1} />
              <rect x={x} y={32 - a - b - 1} width="7" height={b} fill={S2} />
              <rect x={x} y={32 - a - b - 7} width="7" height="5" rx="1" fill={S3} />
            </g>
          ))}
        </>
      )}
      {type === "line" && (
        <>
          <line x1="4" y1="32" x2="44" y2="32" stroke={AXIS} />
          <polyline points="6,24 14,14 22,19 30,8 42,13" fill="none" stroke={S1} strokeWidth="2" strokeLinejoin="round" />
          <polyline points="6,29 14,24 22,26 30,20 42,23" fill="none" stroke={S2} strokeWidth="2" strokeLinejoin="round" />
        </>
      )}
      {type === "area" && (
        <>
          <line x1="4" y1="32" x2="44" y2="32" stroke={AXIS} />
          <path d="M6,24 L14,14 L22,19 L30,8 L42,13 L42,32 L6,32 Z" fill={S1} fillOpacity="0.25" />
          <polyline points="6,24 14,14 22,19 30,8 42,13" fill="none" stroke={S1} strokeWidth="2" strokeLinejoin="round" />
        </>
      )}
      {type === "text" && (
        <>
          {[8, 16, 24, 32].map((y) => (
            <line key={y} x1="4" y1={y} x2="44" y2={y} stroke={AXIS} strokeWidth="0.75" />
          ))}
          {[12, 20, 28].map((y) => (
            <g key={y}>
              <rect x="6" y={y - 1.5} width="10" height="2" rx="1" fill={AXIS} />
              <text x="30" y={y + 2} fontSize="6" textAnchor="end" fill={S1}>
                Abc
              </text>
              <text x="43" y={y + 2} fontSize="6" textAnchor="end" fill={S1}>
                123
              </text>
            </g>
          ))}
        </>
      )}
      {type === "pie" && (
        <>
          <circle cx="24" cy="18" r="11" fill="none" stroke={S1} strokeWidth="7" strokeDasharray="34 100" transform="rotate(-90 24 18)" />
          <circle cx="24" cy="18" r="11" fill="none" stroke={S2} strokeWidth="7" strokeDasharray="0 35 20 100" transform="rotate(-90 24 18)" />
          <circle cx="24" cy="18" r="11" fill="none" stroke={S3} strokeWidth="7" strokeDasharray="0 56 13 100" transform="rotate(-90 24 18)" />
        </>
      )}
      {type === "treemap" && (
        <>
          <rect x="4" y="4" width="22" height="28" rx="1" fill={S1} />
          <rect x="27" y="4" width="17" height="15" rx="1" fill={S1} fillOpacity="0.75" />
          <rect x="27" y="20" width="9" height="12" rx="1" fill={S1} fillOpacity="0.55" />
          <rect x="37" y="20" width="7" height="12" rx="1" fill={S1} fillOpacity="0.4" />
        </>
      )}
      {type === "heatmap" &&
        [0.2, 0.5, 0.85, 0.35, 0.7, 0.25, 1, 0.45, 0.3, 0.9, 0.55, 0.15].map((shade, i) => (
          <rect key={i} x={5 + (i % 4) * 10} y={5 + Math.floor(i / 4) * 9} width="9" height="8" rx="1" fill={S1} fillOpacity={shade} />
        ))}
      {type === "card" && (
        <>
          <rect x="6" y="9" width="14" height="2" rx="1" fill={AXIS} />
          <text x="6" y="28" fontSize="15" fontWeight="300" fill={S1}>
            123
          </text>
        </>
      )}
      {type === "scatter" && (
        <>
          <line x1="6" y1="32" x2="44" y2="32" stroke={AXIS} />
          <line x1="6" y1="4" x2="6" y2="32" stroke={AXIS} />
          {[
            [12, 26, S1], [17, 20, S2], [22, 23, S1], [26, 14, S3],
            [31, 17, S1], [35, 9, S2], [40, 12, S1], [15, 28, S3],
          ].map(([x, y, c], i) => (
            <circle key={i} cx={x} cy={y} r="2.2" fill={c as string} />
          ))}
        </>
      )}
    </svg>
  );
}
