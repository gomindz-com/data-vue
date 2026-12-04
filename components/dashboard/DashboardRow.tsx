"use client";

// One row of tiles. Dividers share width between tiles, the handle under the row sets its height,
// a tile's corner does both. All write to the DOM while dragging and commit once on release.

import { Fragment } from "react";
import { useWorkspace } from "@/store/useWorkspace";
import type { DashboardRow as Row, Sheet } from "@/lib/spec";
import DashboardTile from "./DashboardTile";
import DropZone, { TileDropZones } from "./DropZone";
import { trackPointer } from "./trackPointer";
import { cn } from "@/lib/utils";

const MIN_TILE_WIDTH = 120; // px; narrower and a chart's axes collide
const MIN_ROW_HEIGHT = 100; // px; the store clamps to the same floor

export default function DashboardRow({
  dashboardId,
  row,
  index,
  sheets,
  dragging,
}: {
  dashboardId: string;
  row: Row;
  index: number; // position among the rows, for the drop zone above it
  sheets: Sheet[];
  dragging: boolean;
}) {
  const resizeRow = useWorkspace((s) => s.resizeRow);
  const last = row.tiles.length - 1;

  // One resize drag. `pair`: the two tiles (left, right) that trade width as the pointer moves
  // across, or null. `withHeight`: the drag also sets the row's height.
  function startResize(e: React.PointerEvent, pair: [number, number] | null, withHeight: boolean) {
    const box = (e.currentTarget as HTMLElement).closest("[data-row-box]") as HTMLElement;
    const rowEl = box.querySelector("[data-row]") as HTMLElement;
    const slots = [...rowEl.querySelectorAll<HTMLElement>(":scope > [data-tile-slot]")];
    const totalPx = slots.reduce((sum, slot) => sum + slot.getBoundingClientRect().width, 0);
    const minShare = MIN_TILE_WIDTH / totalPx;
    const startWidths = row.tiles.map((t) => t.width);
    let widths = startWidths;
    let height = row.height;

    trackPointer(
      e,
      (dx, dy) => {
        if (pair) {
          const [a, b] = pair;
          const both = startWidths[a] + startWidths[b];
          const left = Math.min(Math.max(startWidths[a] + dx / totalPx, minShare), both - minShare);
          widths = [...startWidths];
          widths[a] = left;
          widths[b] = both - left;
          slots[a].style.flexGrow = String(widths[a]);
          slots[b].style.flexGrow = String(widths[b]);
        }
        if (withHeight) {
          height = Math.max(row.height + dy, MIN_ROW_HEIGHT);
          rowEl.style.height = `${height}px`;
        }
      },
      () => {
        if (widths !== startWidths || height !== row.height) {
          resizeRow(dashboardId, row.id, height, widths);
        }
      }
    );
  }

  // A tile's corner trades width with its right neighbour; the last tile's corner sits on its
  // left edge and trades with its left neighbour. A tile alone in its row only changes height.
  function cornerPair(i: number): [number, number] | null {
    if (row.tiles.length === 1) return null;
    if (i === last) return [i - 1, i];
    return [i, i + 1];
  }

  return (
    <div data-row-box className="flex shrink-0 flex-col">
      <div data-row={row.id} className="relative flex shrink-0" style={{ height: row.height }}>
        {dragging && (
          <DropZone
            id={`gap:${row.id}`}
            target={{ kind: "newRow", index }}
            className="absolute inset-x-0 -top-3 z-30 h-5"
            line="inset-x-0 top-1/2 h-1 -translate-y-1/2"
          />
        )}
        {row.tiles.map((tile, i) => {
          const sheet = sheets.find((s) => s.id === tile.sheetId);
          if (!sheet) return null;
          return (
            <Fragment key={tile.sheetId}>
              {i > 0 && (
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={`Resize ${sheet.name}`}
                  onPointerDown={(e) => startResize(e, [i - 1, i], false)}
                  className="group/divider flex w-2 shrink-0 cursor-col-resize touch-none justify-center"
                >
                  <span className="w-0.5 group-hover/divider:bg-brand" />
                </div>
              )}
              <div
                data-tile-slot
                className="group/slot relative h-full min-w-0"
                style={{ flex: `${tile.width} 1 0` }}
              >
                <DashboardTile sheet={sheet} dashboardId={dashboardId} />
                <div
                  role="separator"
                  aria-label={`Resize ${sheet.name} width and height`}
                  onPointerDown={(e) => startResize(e, cornerPair(i), true)}
                  className={cn(
                    "absolute bottom-0 z-10 size-3.5 touch-none border-b-2 border-brand opacity-0 group-hover/slot:opacity-100",
                    i === last && last > 0
                      ? "left-0 cursor-nesw-resize border-l-2"
                      : "right-0 cursor-nwse-resize border-r-2"
                  )}
                />
                {dragging && <TileDropZones sheetId={tile.sheetId} rowId={row.id} index={i} />}
              </div>
            </Fragment>
          );
        })}
      </div>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize row height"
        onPointerDown={(e) => startResize(e, null, true)}
        className="group/row flex h-2 shrink-0 cursor-row-resize touch-none items-center"
      >
        <span className="h-0.5 w-full group-hover/row:bg-brand" />
      </div>
    </div>
  );
}
