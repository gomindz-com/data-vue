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

// A category label as a vertical bar chart's axis prints it
export const categoryText = (label: string, formatLabel: (label: string) => string) =>
  truncate(formatLabel(label), 24);

// Split a label into at most two lines at the space nearest the middle
export function wrapTwo(text: string): string[] {
  const words = text.split(" ");
  if (words.length < 2) return [text];
  let best = 1;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ").length;
    const b = words.slice(0, best).join(" ").length;
    if (Math.abs(a - text.length / 2) < Math.abs(b - text.length / 2)) best = i;
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

// How a vertical bar chart's category labels fit their slot: one line, two lines
// (like "Office / Supplies"), or rotated, and the axis height that takes
export type CategoryAxis = { mode: "flat" | "wrap" | "rotate"; height: number };

export function categoryAxisFor(texts: string[], step: number): CategoryAxis {
  const room = step - 8;
  const widest = Math.max(...texts.map((t) => textWidth(t)));
  if (widest <= room) return { mode: "flat", height: 52 };
  const wrapsInRoom = texts.every((t) => Math.max(...wrapTwo(t).map((l) => textWidth(l))) <= room);
  if (wrapsInRoom) return { mode: "wrap", height: 66 };
  return { mode: "rotate", height: Math.min(widest * 0.72, 110) + 44 };
}

// The layout that needs the most room, with the tallest height: one fits every pane
export function roomiestCategoryAxis(axes: CategoryAxis[]): CategoryAxis {
  const order = { flat: 0, wrap: 1, rotate: 2 };
  let result: CategoryAxis = { mode: "flat", height: 0 };
  for (const axis of axes) {
    let mode = result.mode;
    if (order[axis.mode] > order[mode]) mode = axis.mode;
    result = { mode, height: Math.max(axis.height, result.height) };
  }
  return result;
}
