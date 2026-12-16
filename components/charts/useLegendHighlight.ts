// Click a Color legend item to highlight its marks and dim the rest; click it again to clear.
// UI state only: it isn't saved with the sheet, and a new Color field starts unhighlighted.

import { useState } from "react";
import type { ColorScale } from "@/lib/charts/palette";

export type LegendHighlight = { active: string | null; toggle: (name: string) => void };

export function useLegendHighlight(colorField: string | undefined) {
  const [picked, setPicked] = useState<{ field: string; name: string } | null>(null);
  let active: string | null = null;
  if (picked && picked.field === colorField) active = picked.name;

  function toggle(name: string) {
    if (!colorField) return;
    if (active === name) setPicked(null);
    else setPicked({ field: colorField, name });
  }

  // Every mark reads its color here, so dimming the scale dims bars, lines, dots and slices alike
  function apply(scale: ColorScale): ColorScale {
    if (!active) return scale;
    const colorOf = (name: string) => {
      const color = scale.colorOf(name);
      if (name === active) return color;
      return `color-mix(in oklab, ${color} 18%, var(--chart-surface))`;
    };
    return { ...scale, colorOf };
  }

  const highlight: LegendHighlight = { active, toggle };
  return { highlight, apply };
}
