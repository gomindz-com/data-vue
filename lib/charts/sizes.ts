// A measure on Size: dot area grows linearly from the smallest value to the largest,
// so a dot twice the area reads as twice the value (radius alone would exaggerate it).

export const DOT_RADIUS = 4; // every dot, when Size is empty
const MIN_RADIUS = 3;
const MAX_RADIUS = 14;

export type SizeScale = { min: number; max: number; radiusOf: (v: number) => number };

export function sizeScale(values: number[]): SizeScale | null {
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const radiusOf = (v: number) => {
    // One value, or all equal: a middle size
    let share = 0.5;
    if (max > min) share = (v - min) / (max - min);
    const area = MIN_RADIUS ** 2 + share * (MAX_RADIUS ** 2 - MIN_RADIUS ** 2);
    return Math.sqrt(area);
  };
  return { min, max, radiusOf };
}
