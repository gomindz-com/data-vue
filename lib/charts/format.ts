// Number formatting for axes and tooltips.

const full = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

// Axis ticks: in full under 10,000, compact (10K, 1.2M) on an axis that reaches it
export function tickFormatter(ticks: number[]) {
  const reach = Math.max(...ticks.map(Math.abs));
  return (v: number) => (reach >= 10_000 ? compact.format(v) : full.format(v));
}

// Big numbers on cards: in full under 10,000 (613, 96.9), compact above (10.5M)
export const formatCard = (v: number) =>
  Math.abs(v) >= 10_000 ? compact.format(v) : full.format(v);

// Tooltips and labels: always the full value
export const formatValue = (v: number) => full.format(v);

// A part of a whole: 42.3%
const share = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });
export const formatShare = (v: number) => share.format(v);

// Rough text width in px for 12px UI text (good enough for layout decisions)
export const textWidth = (s: string, px = 12) => s.length * px * 0.58;

export const truncate = (s: string, max: number) =>
  s.length > max ? `${s.slice(0, max - 1)}…` : s;
