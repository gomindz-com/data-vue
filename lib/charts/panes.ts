// Shared scales for panes: every pane draws on the same value range, so heights compare.

import type { PaneData } from "../data/aggregate";

// The range covering every pane, from zero. Stacked marks (bars) count each label's stack;
// others (lines, dots) count single values.
export function sharedDomain(panes: PaneData[], stacked: boolean): [number, number] {
  let low = 0;
  let high = 0;
  for (const p of panes) {
    for (const label of p.data.labels) {
      let pos = 0;
      let neg = 0;
      for (const s of p.data.series) {
        const v = s.values[label];
        if (v === undefined) continue;
        if (!stacked) {
          low = Math.min(low, v);
          high = Math.max(high, v);
        } else if (v >= 0) {
          pos += v;
        } else {
          neg += v;
        }
      }
      low = Math.min(low, neg);
      high = Math.max(high, pos);
    }
  }
  return [low, high];
}
