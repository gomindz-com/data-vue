// Small helpers that turn data values into pixel positions.

// Maps a number from one range to another
export function scaleLinear(domain: [number, number], range: [number, number]) {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  return (v: number) => (d1 === d0 ? r0 : r0 + ((v - d0) / (d1 - d0)) * (r1 - r0));
}

// Gives each label its own slot along an axis
export function scaleBand(labels: string[], range: [number, number], padding = 0.2) {
  const [r0, r1] = range;
  const step = (r1 - r0) / (labels.length || 1);
  const bandwidth = step * (1 - padding);
  const index = new Map(labels.map((l, i) => [l, i]));
  const position = (label: string) =>
    r0 + (index.get(label) ?? 0) * step + (step - bandwidth) / 2;
  return { position, bandwidth, step };
}

// Clean axis values covering [min, max], e.g. -2,000 / 0 / 2,000 / 4,000.
// Always includes 0 when the data crosses it.
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min === max) {
    if (max === 0) return [0, 1];
    if (min > 0) min = 0;
    else max = 0;
  }
  const raw = (max - min) / count;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const frac = raw / pow;
  const nice = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10;
  const step = nice * pow;

  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; ; v += step) {
    ticks.push(Math.round(v / step) * step); // avoid 0.30000000004
    if (v >= max - step * 1e-9) break;
  }
  return ticks;
}
