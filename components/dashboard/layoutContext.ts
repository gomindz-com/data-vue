// What every zone on the canvas needs from the dashboard it's drawn in, without threading it
// through each level of the zone tree

import { createContext, useContext } from "react";
import type { Sheet } from "@/lib/spec";
import type { DropHover } from "./drag";

export type LayoutInfo = {
  dashboardId: string;
  rootId: string;
  sheets: Sheet[];
  dragging: boolean; // a sheet, object or zone is being dragged
  hover: DropHover | null;
};

export const LayoutContext = createContext<LayoutInfo | null>(null);

export function useLayout(): LayoutInfo {
  const info = useContext(LayoutContext);
  if (!info) throw new Error("useLayout outside a dashboard canvas");
  return info;
}
