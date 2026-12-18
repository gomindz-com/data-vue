// What a drag on a dashboard carries: a sheet from the Sheets list (add), an item from the
// Objects list (object) or a tiled zone (move). Drop areas carry DropData.

import type { Zone, ZoneKind, ZoneSide } from "@/lib/dashboard/zones";
import type { Sheet } from "@/lib/spec";

export type DashboardDrag =
  | { kind: "add"; sheetId: string; sheetName: string }
  | { kind: "object"; object: ZoneKind; sheetName: string }
  | { kind: "move"; zoneId: string; sheetName: string };

// A zone to land beside, or an empty container to land in
export type DropData = { kind: "zone"; zoneId: string } | { kind: "empty"; containerId: string };

// The zone under the pointer and its nearest edge: where Tableau shows its grey highlight
export type DropHover = { zoneId: string; side: ZoneSide };

// Names for the zone kinds, as the Objects panel and zone labels show them
export const ZONE_NAME: Record<ZoneKind, string> = {
  horizontal: "Horizontal",
  vertical: "Vertical",
  worksheet: "Sheet",
  text: "Text",
  image: "Image",
  blank: "Blank",
};

// What a zone is called in its menu, the Layout pane and the item tree: its sheet's name, or its kind
export function zoneLabel(zone: Zone, sheets: Sheet[]): string {
  const sheet = sheets.find((s) => s.id === zone.ref);
  if (sheet) return sheet.name;
  return ZONE_NAME[zone.kind];
}
