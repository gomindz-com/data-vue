import type { Filter } from "@/lib/spec";
import { formatBucket } from "@/lib/data/dates";
import { formatCard } from "@/lib/charts/format";

// What the pill says the filter is doing, short because the card is narrow:
// "6/7" kept, "−1" excluded, "≤10K" for a measure
export function badgeFor(filter: Filter, values: string[]): { text: string; title: string } | null {
  if (filter.kind === "measure") {
    const name = `${filter.agg.toUpperCase()}(${filter.field})`;
    const { min, max } = filter;
    if (min !== null && max !== null) {
      return {
        text: `${formatCard(min)}–${formatCard(max)}`,
        title: `${name} from ${min} to ${max}`,
      };
    }
    if (max !== null) return { text: `≤${formatCard(max)}`, title: `${name} at most ${max}` };
    if (min !== null) return { text: `≥${formatCard(min)}`, title: `${name} at least ${min}` };
    return null;
  }
  if (filter.kind === "dates") {
    const from = filter.from ? formatBucket(filter.from, "day") : "the start";
    const to = filter.to ? formatBucket(filter.to, "day") : "the end";
    if (!filter.from && !filter.to) return null;
    return { text: "range", title: `From ${from} to ${to}` };
  }
  // Top N is what a reader most needs to know; the full wording is on hover
  if (filter.top) {
    const { direction, n, by, agg } = filter.top;
    const word = direction === "top" ? "Top" : "Bottom";
    return { text: `${word} ${n}`, title: `${word} ${n} by ${agg.toUpperCase()}(${by})` };
  }
  if (filter.condition) {
    const { by, agg, op, value } = filter.condition;
    const title = `${agg.toUpperCase()}(${by}) ${op} ${value}`;
    return { text: `${op}${formatCard(value)}`, title };
  }
  if (filter.wildcard) return { text: "match", title: `Matches "${filter.wildcard.pattern}"` };
  const ticked = new Set(filter.values);
  const kept = values.filter((v) => ticked.has(v)).length;
  if (filter.mode === "include" && kept < values.length) {
    return { text: `${kept}/${values.length}`, title: `${kept} of ${values.length} kept` };
  }
  if (filter.mode === "exclude" && filter.values.length > 0) {
    return { text: `−${filter.values.length}`, title: `${filter.values.length} excluded` };
  }
  return null;
}
