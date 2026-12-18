// A zone's box as Tableau draws it: outer padding outside the border, then border, background
// and corner radius, then inner padding around the content.

import type { CSSProperties } from "react";
import type { Zone } from "@/lib/dashboard/zones";

export function zoneBox(zone: Zone): { outer: CSSProperties; inner: CSSProperties } {
  const inner: CSSProperties = { padding: zone.padding.inner };
  if (zone.border) {
    inner.border = `${zone.border.width}px ${zone.border.style} ${zone.border.color}`;
  }
  if (zone.background) inner.background = zone.background;
  if (zone.cornerRadius) {
    inner.borderRadius = zone.cornerRadius;
    inner.overflow = "hidden";
  }
  return { outer: { padding: zone.padding.outer }, inner };
}
