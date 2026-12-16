// Legend for a measure on Color: the measure's name over its gradient, lowest to highest.
// A diverging gradient marks where 0 falls.

import type { ValueFormat } from "@/lib/charts/fieldFormats";
import type { ShadeScale } from "@/lib/charts/shade";

export default function GradientLegend({
  title,
  scale,
  format,
}: {
  title: string;
  scale: ShadeScale;
  format: ValueFormat;
}) {
  const { min, max } = scale;
  const zeroAt = ((0 - min) / (max - min)) * 100;
  let stops = `${scale.colorOf(min)}, ${scale.colorOf(max)}`;
  if (scale.diverging) {
    stops = `${scale.colorOf(min)}, ${scale.colorOf(0)} ${zeroAt}%, ${scale.colorOf(max)}`;
  }

  return (
    <div className="space-y-1.5 text-sm" aria-label={`${title} color legend`}>
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <div className="w-56">
        <div
          className="h-2.5 rounded-sm"
          style={{ background: `linear-gradient(to right, ${stops})` }}
        />
        <div className="relative mt-1 h-4 text-xs text-muted-foreground tabular-nums">
          <span className="absolute left-0">{format.compact(min)}</span>
          {/* Near either end, "0" would sit on top of the end label */}
          {scale.diverging && zeroAt > 18 && zeroAt < 82 && (
            <span className="absolute -translate-x-1/2" style={{ left: `${zeroAt}%` }}>
              0
            </span>
          )}
          <span className="absolute right-0">{format.compact(max)}</span>
        </div>
      </div>
    </div>
  );
}
