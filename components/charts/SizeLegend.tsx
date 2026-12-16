// The Size legend: the smallest and largest dot, with their values.

import type { ValueFormat } from "@/lib/charts/fieldFormats";
import type { SizeScale } from "@/lib/charts/sizes";

export default function SizeLegend({
  title,
  scale,
  format,
}: {
  title: string;
  scale: SizeScale;
  format: ValueFormat;
}) {
  const ends = [scale.min, scale.max];
  const box = scale.radiusOf(scale.max) * 2 + 2;
  return (
    <div className="space-y-1.5 text-sm" aria-label={`${title} size legend`}>
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <ul className="flex items-center gap-4">
        {ends.map((v, i) => (
          <li
            key={i}
            className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums"
          >
            <svg width={box} height={box} aria-hidden>
              <circle
                cx={box / 2}
                cy={box / 2}
                r={scale.radiusOf(v)}
                fill="none"
                stroke="var(--chart-ink-2)"
              />
            </svg>
            {format.compact(v)}
          </li>
        ))}
      </ul>
    </div>
  );
}
