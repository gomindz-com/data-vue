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
  type ShowMeType,
} from "@/lib/charts/showMe";
import { cn } from "@/lib/utils";
import ShowMeThumb from "./ShowMeThumb";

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
              <ShowMeThumb type={type} />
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
