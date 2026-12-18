"use client";

// Tableau's Item hierarchy: the tiled tree, then the floating items top first, each a button that
// selects its zone, so containers and small items that are hard to click on the canvas can be picked.

import type { Zone } from "@/lib/dashboard/zones";
import { cn } from "@/lib/utils";
import { zoneLabel } from "../drag";
import { useLayout } from "../layoutContext";

function ItemRow({ zone, depth }: { zone: Zone; depth: number }) {
  const { sheets, selectedId, select } = useLayout();
  const tiled = (zone.children ?? []).filter((child) => !child.floating);
  let label = zoneLabel(zone, sheets);
  if (depth === 0) label = `Tiled (${label})`;

  return (
    <li>
      <button
        type="button"
        aria-pressed={selectedId === zone.id}
        onClick={() => select(zone.id)}
        className={cn(
          "w-full truncate py-0.5 pr-2 text-left text-sm hover:bg-muted",
          selectedId === zone.id && "bg-brand/10 font-medium text-brand",
        )}
        style={{ paddingLeft: 8 + depth * 12 }}
      >
        {label}
      </button>
      {tiled.length > 0 && (
        <ul>
          {tiled.map((child) => (
            <ItemRow key={child.id} zone={child} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function ItemTree({ root }: { root: Zone }) {
  // Drawn last is on top, and Tableau lists the top item first
  const floating = (root.children ?? []).filter((child) => child.floating).reverse();
  return (
    <nav aria-label="Item hierarchy">
      <h3 className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Item hierarchy
      </h3>
      <ul>
        <ItemRow zone={root} depth={0} />
        {floating.map((zone) => (
          <ItemRow key={zone.id} zone={zone} depth={1} />
        ))}
      </ul>
    </nav>
  );
}
