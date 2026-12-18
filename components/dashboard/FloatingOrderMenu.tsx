"use client";

// Tableau's Floating order submenu: where a floating item sits in the stack of floating items.

import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { useWorkspace } from "@/store/useWorkspace";
import type { FloatingMove, Zone } from "@/lib/dashboard/zones";
import { useLayout } from "./layoutContext";

const MOVES: { move: FloatingMove; name: string; upward: boolean }[] = [
  { move: "front", name: "Bring to front", upward: true },
  { move: "forward", name: "Bring forward", upward: true },
  { move: "backward", name: "Send backward", upward: false },
  { move: "back", name: "Send to back", upward: false },
];

export default function FloatingOrderMenu({ zone }: { zone: Zone }) {
  const { dashboardId } = useLayout();
  const reorderFloating = useWorkspace((s) => s.reorderFloating);
  const root = useWorkspace((s) => s.dashboards.find((d) => d.id === dashboardId)?.layouts.default);
  const floating = (root?.children ?? []).filter((child) => child.floating);
  const position = floating.findIndex((child) => child.id === zone.id);
  const isTop = position === floating.length - 1;
  const isBottom = position === 0;

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>Floating order</DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="w-48">
        {MOVES.map(({ move, name, upward }) => {
          let disabled = isBottom;
          if (upward) disabled = isTop;
          return (
            <DropdownMenuItem
              key={move}
              disabled={disabled}
              onClick={() => reorderFloating(dashboardId, zone.id, move)}
            >
              {name}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
