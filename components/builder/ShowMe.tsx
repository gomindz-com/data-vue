"use client";

// Show Me: chart types that fit the fields in the view. Click one to rearrange the shelves.

import { useState } from "react";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { pickChart } from "@/lib/charts/pickChart";
import {
  SHOW_ME,
  available,
  currentType,
  layout,
  type ShowMeNeed,
  type ShowMeType,
} from "@/lib/charts/showMe";
import { cn } from "@/lib/utils";
import ShowMeThumb from "./ShowMeThumb";

// Dates are dimensions, so they wear the dimension color, as in Tableau's Data pane
const KIND_STYLE: Record<ShowMeNeed["kind"], string> = {
  dimension: "bg-dimension-muted ring-dimension/45",
  date: "bg-dimension-muted ring-dimension/45",
  measure: "bg-measure-muted ring-measure/45",
};
const KIND_NAME: Record<ShowMeNeed["kind"], string> = {
  dimension: "Dimension",
  date: "Date",
  measure: "Measure",
};
// "1 Measure", "2 or more Dimensions"
function kindName(n: ShowMeNeed): string {
  if (n.count === "1") return KIND_NAME[n.kind];
  return `${KIND_NAME[n.kind]}s`;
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
      <h2 className="flex shrink-0 items-center px-3 pt-4 pb-2.5 font-mono text-[11px] tracking-widest text-brand uppercase">
        Show Me
      </h2>
      <div className="grid grid-cols-3 gap-1.5 px-3 pb-3">
        {SHOW_ME.map(({ type, name }) => {
          const ok = fits.has(type);
          return (
            <button
              key={type}
              type="button"
              // aria-disabled, not disabled: a type that doesn't fit still shows its needs on hover
              aria-disabled={!ok}
              aria-label={name}
              aria-pressed={current === type}
              onClick={() => {
                if (ok) setSpec(layout(type, spec, dataset.fields));
              }}
              onMouseEnter={() => setHovered(type)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(type)}
              onBlur={() => setHovered(null)}
              className={cn(
                "aspect-[4/3] rounded-lg border bg-background p-1.5 outline-none transition",
                "focus-visible:ring-2 focus-visible:ring-ring/50",
                ok
                  ? "hover:-translate-y-px hover:border-brand/60 hover:shadow-sm"
                  : "cursor-not-allowed opacity-30 grayscale",
                current === type && "border-brand bg-brand/5 ring-2 ring-brand/25",
              )}
            >
              <ShowMeThumb type={type} />
            </button>
          );
        })}
      </div>

      <div className="mx-3 space-y-2 rounded-lg bg-pane p-3 text-[13px]">
        <p>
          For <span className="font-medium text-brand">{focus.name}</span> try:
        </p>
        <ul className="space-y-1.5">
          {focus.needs.map((n) => (
            <li key={n.kind} className="flex items-center gap-2">
              <span className="w-16 text-muted-foreground">{n.count}</span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
                  KIND_STYLE[n.kind],
                )}
              >
                {kindName(n)}
              </span>
            </li>
          ))}
        </ul>
        {focus.note && <p className="text-xs text-muted-foreground">{focus.note}</p>}
      </div>
    </div>
  );
}
