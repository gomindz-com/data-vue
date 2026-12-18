// What every zone on the canvas, and the Layout pane, need from the open dashboard, without
// threading it through each level of the zone tree

import { createContext, useContext } from "react";
import type { Sheet } from "@/lib/spec";
import type { DropHover } from "./drag";

export type LayoutInfo = {
  dashboardId: string;
  rootId: string;
  sheets: Sheet[];
  dragging: boolean; // a sheet, object or zone is being dragged
  hover: DropHover | null;
  selectedId: string | null; // the zone the Layout pane edits
  select: (zoneId: string | null) => void;
};

export const LayoutContext = createContext<LayoutInfo | null>(null);

export function useLayout(): LayoutInfo {
  const info = useContext(LayoutContext);
  if (!info) throw new Error("useLayout outside a dashboard view");
  return info;
}
