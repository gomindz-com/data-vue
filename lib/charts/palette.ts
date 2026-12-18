// Categorical colors: 8 validated slots in a fixed order (see --series-1..8 in globals.css).
// Colors follow the value, never its rank, so a filter never repaints what's left.
// As in Tableau, every value keeps its own series; past 8 values the slots repeat.

export const SERIES_SLOTS = 8;
export const OTHER = "Other";

const slot = (i: number) => `var(--series-${i + 1})`;
const OTHER_COLOR = "var(--chart-other)";

export type ColorScale = {
  names: string[]; // legend order
  colorOf: (name: string) => string;
};

// allValues: every distinct value of the color field in the full (unfiltered) data, sorted.
// A value past the distinct-value cap isn't listed, so it gets the neutral grey.
export function colorScale(allValues: string[]): ColorScale {
  const index = new Map(allValues.map((v, i) => [v, i]));

  return {
    names: allValues,
    colorOf: (name) => {
      const i = index.get(name);
      if (i === undefined) return OTHER_COLOR;
      return slot(i % SERIES_SLOTS);
    },
  };
}

// One series, no color field: slot 1
export const singleSeries: ColorScale = {
  names: [],
  colorOf: () => slot(0),
};
