// What a drag on a dashboard carries: a sheet from the Sheets list (add) or a tile (move).
// Drop zones carry a DropTarget in their own data.

import type { DropTarget } from "@/lib/spec";

export type DashboardDrag =
  | { kind: "add"; sheetId: string; sheetName: string; rowHeight: number } // height if it starts a row
  | { kind: "move"; sheetId: string; sheetName: string };

export type DropZoneData = { target: DropTarget };
