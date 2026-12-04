// Parts of a whole for pie and treemap: one value per category, from a single-series chart.

import type { Grouped } from "../data/aggregate";
import { OTHER } from "./palette";

export type Share = { name: string; value: number };

// fold maps a category to the slice it belongs to (e.g. "Other"). Zero and negative values
// can't be a share of a whole, so they are counted in `dropped` and left out.
export function sharesOf(data: Grouped, fold: (name: string) => string) {
  const values = data.series[0]?.values ?? {};
  const byName = new Map<string, number>();
  let dropped = 0;
  for (const label of data.labels) {
    const value = values[label];
    if (value === undefined) continue;
    if (value <= 0) {
      dropped += 1;
      continue;
    }
    const name = fold(label);
    byName.set(name, (byName.get(name) ?? 0) + value);
  }

  // Largest first, "Other" always last
  const shares: Share[] = [...byName].map(([name, value]) => ({ name, value }));
  shares.sort((a, b) => {
    if (a.name === OTHER) return 1;
    if (b.name === OTHER) return -1;
    return b.value - a.value;
  });
  const total = shares.reduce((sum, s) => sum + s.value, 0);
  return { shares, total, dropped };
}

// A ring segment between two angles (radians, 0 at 12 o'clock, clockwise)
function slicePath(center: number, outer: number, inner: number, from: number, to: number) {
  const at = (r: number, a: number) => `${center + r * Math.sin(a)},${center - r * Math.cos(a)}`;
  const large = to - from > Math.PI ? 1 : 0;
  return [
    `M${at(outer, from)}`,
    `A${outer},${outer} 0 ${large} 1 ${at(outer, to)}`,
    `L${at(inner, to)}`,
    `A${inner},${inner} 0 ${large} 0 ${at(inner, from)}`,
    "Z",
  ].join(" ");
}

// The donut's slices in a square of `size` px, in the order given, from 12 o'clock
export function donutSlices(shares: Share[], total: number, size: number) {
  const outer = size / 2 - 4;
  const inner = outer * 0.62;
  const slices: (Share & { path: string })[] = [];
  let angle = 0;
  for (const share of shares) {
    const from = angle;
    // A lone slice is a full ring; an arc can't start and end on the same point
    const to = Math.min(from + (share.value / total) * 2 * Math.PI, from + 2 * Math.PI - 0.0001);
    slices.push({ ...share, path: slicePath(size / 2, outer, inner, from, to) });
    angle = to;
  }
  return slices;
}
