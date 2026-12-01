// Categorical colors: 8 validated slots in a fixed order (see --series-1..8 in globals.css).
// Colors follow the value, never its rank, so a filter never repaints what's left.
// Past 8 values, the first 7 keep their slots and the rest fold into "Other".

export const SERIES_SLOTS = 8;
export const OTHER = "Other";

const slot = (i: number) => `var(--series-${i + 1})`;
const OTHER_COLOR = "var(--chart-other)";

export type ColorScale = {
  names: string[]; // legend order, "Other" last
  colorOf: (name: string) => string;
  fold: (value: string) => string; // maps a raw value to its series name
};

// allValues: every distinct value of the color field in the full (unfiltered) data, sorted
export function colorScale(allValues: string[]): ColorScale {
  const folds = allValues.length > SERIES_SLOTS;
  const kept = folds ? allValues.slice(0, SERIES_SLOTS - 1) : allValues;
  const index = new Map(kept.map((v, i) => [v, i]));

  return {
    names: folds ? [...kept, OTHER] : kept,
    colorOf: (name) => {
      const i = index.get(name);
      return i === undefined ? OTHER_COLOR : slot(i);
    },
    fold: (value) => (index.has(value) ? value : OTHER),
  };
}

// One series, no color field: slot 1
export const singleSeries: ColorScale = {
  names: [],
  colorOf: () => slot(0),
  fold: (v) => v,
};
