"use client";

// Show Me: chart types that fit the fields in the view. Click one to rearrange the shelves.
// The thumbnails are our own drawings.

import { useState } from "react";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { pickChart } from "@/lib/charts/pickChart";
import {
  SHOW_ME,
  available,
  currentType,
  layout,
  type ShowMeType,
} from "@/lib/charts/showMe";
import { cn } from "@/lib/utils";

const S1 = "var(--series-1)";
const S2 = "var(--series-2)";
const S3 = "var(--series-3)";
const AXIS = "var(--chart-axis)";

function Thumb({ type }: { type: ShowMeType }) {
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

export default function ShowMe() {
  const spec = useWorkspace(selectSpec);
  const dataset = useWorkspace((s) => s.dataset);
  const setSpec = useWorkspace((s) => s.setSpec);
  const [hovered, setHovered] = useState<ShowMeType | null>(null);
  if (!dataset) return null;

  const fits = available(spec, dataset.fields);
  const current = currentType(pickChart(spec, dataset.fields).plan);
  const focus = SHOW_ME.find((s) => s.type === (hovered ?? current)) ?? SHOW_ME[0];

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-9 shrink-0 items-center border-b px-3 text-sm font-medium">Show Me</div>
      <div className="grid grid-cols-3 gap-1.5 p-3">
        {SHOW_ME.map(({ type, name }) => {
          const ok = fits.has(type);
          return (
            <button
              key={type}
              type="button"
              disabled={!ok}
              aria-label={name}
              aria-pressed={current === type}
              onClick={() => setSpec(layout(type, spec, dataset.fields))}
              onMouseEnter={() => setHovered(type)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(type)}
              onBlur={() => setHovered(null)}
              className={cn(
                "aspect-[4/3] rounded-sm border bg-background p-1.5 outline-none transition",
                "focus-visible:ring-2 focus-visible:ring-ring/50",
                ok ? "hover:border-brand/60 hover:shadow-xs" : "cursor-not-allowed opacity-30 grayscale",
                current === type && "border-brand ring-2 ring-brand/30"
              )}
            >
              <Thumb type={type} />
            </button>
          );
        })}
      </div>

      <div className="space-y-2 border-t px-3 py-3 text-[13px]">
        <p>
          For <span className="font-medium text-brand">{focus.name}</span> use:
        </p>
        <p className="text-muted-foreground">{focus.needs}</p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          <span className="rounded-full bg-dimension px-2.5 py-0.5 text-xs font-medium text-dimension-foreground">
            Dimension
          </span>
          <span className="rounded-full bg-measure px-2.5 py-0.5 text-xs font-medium text-measure-foreground">
            Measure
          </span>
        </div>
      </div>
    </div>
  );
}
