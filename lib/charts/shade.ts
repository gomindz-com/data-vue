// Color by a measure, as Tableau: each mark is shaded by its own value.
// Values on both sides of 0 diverge from gray at 0 (red losses, blue gains), on one scale both
// ways so equal amounts get equal strength. Values all above 0 run light to dark blue from the
// lowest to the highest; values all below 0 deepen red the further they are from 0.

import type { ChartView } from "../query/types";

export type ShadeScale = {
  min: number;
  max: number;
  diverging: boolean;
  colorOf: (value: number) => string;
  // 0 to 1, how far a value's color is from the scale's lightest: text on it flips ink past a point
  strengthOf: (value: number) => number;
};

// share: 0 to 1, how far from `from` toward `to`
const mix = (to: string, from: string, share: number) =>
  `color-mix(in oklab, ${to} ${Math.round(share * 100)}%, ${from})`;

// Which side of 0 a value is on must read at a glance, so a value off 0 starts at this strength
// (a small loss next to a big gain would otherwise look plain gray)
const SIDE_FLOOR = 0.3;
const sideStrength = (share: number) => SIDE_FLOOR + (1 - SIDE_FLOOR) * share;

export function shadeScale(values: number[]): ShadeScale | null {
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);

  if (min < 0 && max > 0) {
    const reach = Math.max(-min, max);
    const strengthOf = (v: number) => {
      if (v === 0) return 0;
      return sideStrength(Math.abs(v) / reach);
    };
    const colorOf = (v: number) => {
      if (v === 0) return "var(--div-mid)";
      if (v < 0) return mix("var(--div-neg)", "var(--div-mid)", strengthOf(v));
      return mix("var(--div-pos)", "var(--div-mid)", strengthOf(v));
    };
    return { min, max, diverging: true, colorOf, strengthOf };
  }

  if (max <= 0) {
    const strengthOf = (v: number) => {
      if (v === 0) return 0;
      return sideStrength(v / min);
    };
    const colorOf = (v: number) => {
      if (v === 0) return "var(--div-mid)";
      return mix("var(--div-neg)", "var(--div-mid)", strengthOf(v));
    };
    return { min, max, diverging: false, colorOf, strengthOf };
  }

  const span = max - min;
  const strengthOf = (v: number) => {
    if (span === 0) return 1;
    return (v - min) / span;
  };
  const colorOf = (v: number) => mix("var(--seq-high)", "var(--seq-low)", strengthOf(v));
  return { min, max, diverging: false, colorOf, strengthOf };
}

// Every shaded mark's value: from the panes when there are any, else the single chart
export function shadeValues(view: ChartView): number[] {
  if (view.panes) return view.panes.panes.flatMap((p) => Object.values(p.data.shades ?? {}));
  return Object.values(view.grouped?.shades ?? {});
}
