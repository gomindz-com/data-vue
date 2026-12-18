"use client";

// Tableau's dashboard Size: Fixed (with its device presets), Range (min and max width x height)
// or Automatic. Every change is one undo step.

import { useWorkspace } from "@/store/useWorkspace";
import type { DashboardSize } from "@/lib/dashboard/zones";
import type { Dashboard } from "@/lib/spec";
import { NumberField } from "./layout-pane/fields";

const PRESETS = [
  { name: "Desktop browser", width: 1000, height: 800 },
  { name: "Laptop browser", width: 800, height: 600 },
  { name: "Generic desktop", width: 1366, height: 768 },
  { name: "Tablet", width: 1024, height: 768 },
];

const MIN_SIDE = 100; // px; smaller and no chart fits

// What each mode starts at when picked
const START: Record<DashboardSize["mode"], DashboardSize> = {
  fixed: { mode: "fixed", width: 1000, height: 800 },
  range: { mode: "range", min: [800, 600], max: [1600, 1200] },
  automatic: { mode: "automatic" },
};

export default function SizeControl({ dashboard }: { dashboard: Dashboard }) {
  const setDashboardSize = useWorkspace((s) => s.setDashboardSize);
  const size = dashboard.size;
  const resize = (next: DashboardSize) => setDashboardSize(dashboard.id, next);

  let preset = "custom";
  if (size.mode === "fixed") {
    const match = PRESETS.find((p) => p.width === size.width && p.height === size.height);
    if (match) preset = match.name;
  }

  return (
    <section aria-label="Size" className="grid gap-2 px-3 py-3">
      <h2 className="font-mono text-[11px] tracking-widest text-brand uppercase">Size</h2>
      <select
        aria-label="Size mode"
        value={size.mode}
        onChange={(e) => resize(START[e.target.value as DashboardSize["mode"]])}
        className="h-8 w-full min-w-0 rounded-lg border bg-pane px-2 text-sm"
      >
        <option value="fixed">Fixed size</option>
        <option value="range">Range</option>
        <option value="automatic">Automatic</option>
      </select>

      {size.mode === "fixed" && (
        <>
          <select
            aria-label="Size preset"
            value={preset}
            onChange={(e) => {
              const picked = PRESETS.find((p) => p.name === e.target.value);
              if (picked) resize({ mode: "fixed", width: picked.width, height: picked.height });
            }}
            className="h-8 w-full min-w-0 rounded-lg border bg-pane px-2 text-sm"
          >
            {PRESETS.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name} ({p.width} × {p.height})
              </option>
            ))}
            <option value="custom">Custom</option>
          </select>
          <div className="grid grid-cols-2 gap-1.5">
            <NumberField
              label="Width"
              value={size.width}
              min={MIN_SIDE}
              onCommit={(width) => resize({ ...size, width })}
            />
            <NumberField
              label="Height"
              value={size.height}
              min={MIN_SIDE}
              onCommit={(height) => resize({ ...size, height })}
            />
          </div>
        </>
      )}

      {size.mode === "range" && (
        <div className="grid grid-cols-2 gap-1.5">
          <NumberField
            label="Min width"
            value={size.min[0]}
            min={MIN_SIDE}
            onCommit={(w) => resize({ ...size, min: [w, size.min[1]] })}
          />
          <NumberField
            label="Min height"
            value={size.min[1]}
            min={MIN_SIDE}
            onCommit={(h) => resize({ ...size, min: [size.min[0], h] })}
          />
          <NumberField
            label="Max width"
            value={size.max[0]}
            min={MIN_SIDE}
            onCommit={(w) => resize({ ...size, max: [w, size.max[1]] })}
          />
          <NumberField
            label="Max height"
            value={size.max[1]}
            min={MIN_SIDE}
            onCommit={(h) => resize({ ...size, max: [size.max[0], h] })}
          />
        </div>
      )}
    </section>
  );
}
