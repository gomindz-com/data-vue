"use client";

import { canvasLayout } from "@/lib/canvasLayout";
import type { DataSource } from "@/lib/dataSource";
import { cn } from "@/lib/utils";
import { elbowPath } from "./elbowPath";
import TableCard from "./TableCard";
import { CARD_DRAG_TYPE } from "./useDropTarget";

const CARD_WIDTH = 232;
const CARD_HEIGHT = 48;
const COLUMN_GAP = 64;
const ROW_HEIGHT = 64;
// Cards slide to their new place as the tree grows, as Tableau's do
const MOVE = "transition-[left,top] duration-300 ease-out motion-reduce:transition-none";

const leftOf = (column: number) => column * (CARD_WIDTH + COLUMN_GAP);
const middleOf = (row: number) => row * ROW_HEIGHT + CARD_HEIGHT / 2;

type Props = {
  source: DataSource;
  selectedId: string;
  dropTargetId?: string;
  movingId: string | null;
  onMoveStart: (tableId: string) => void;
  onMoveEnd: () => void;
  onSelect: (id: string) => void;
  onEditRelationship: (tableId: string, parentId?: string) => void;
};

// The tables as Tableau draws them: cards in a tree, curved lines from each parent to its
// children. A table that isn't related hangs from the main table on a dashed line with a "!".
export default function RelationshipTree({
  source,
  selectedId,
  dropTargetId,
  movingId,
  onMoveStart,
  onMoveEnd,
  onSelect,
  onEditRelationship,
}: Props) {
  const { cards, lines, rows, columns } = canvasLayout(source);
  const main = source.tables[0];
  const width = leftOf(columns) - COLUMN_GAP;
  const height = rows * ROW_HEIGHT;
  const placeOf = (tableId: string) => cards.find((c) => c.tableId === tableId);
  const nameOf = (tableId: string) => source.tables.find((t) => t.id === tableId)?.name ?? "";

  return (
    <div className="relative" style={{ width, height }}>
      <svg className="pointer-events-none absolute inset-0" width={width} height={height}>
        {lines.map((line) => {
          const from = placeOf(line.parentId);
          const to = placeOf(line.childId);
          if (!from || !to) return null;
          const x1 = leftOf(from.column) + CARD_WIDTH;
          const x2 = leftOf(to.column);
          const y1 = middleOf(from.row);
          const y2 = middleOf(to.row);
          return (
            <path
              key={line.childId}
              d={elbowPath(x1, y1, x2, y2)}
              fill="none"
              strokeWidth={2}
              strokeDasharray={line.related ? undefined : "4 3"}
              className={cn(
                "transition-[d] duration-300 ease-out motion-reduce:transition-none",
                line.related ? "stroke-muted-foreground/50" : "stroke-brand",
              )}
            />
          );
        })}
      </svg>

      {lines.map((line) => {
        const to = placeOf(line.childId);
        if (!to) return null;
        return (
          <button
            key={`edit-${line.childId}`}
            type="button"
            aria-label={`Relationship: ${nameOf(line.parentId)} and ${nameOf(line.childId)}`}
            title={line.related ? "Edit relationship" : "Not related yet: click to relate"}
            onClick={() => onEditRelationship(line.childId, line.parentId)}
            className={cn(
              "absolute grid size-5 place-items-center rounded-full text-xs font-bold",
              MOVE,
              line.related
                ? "bg-transparent text-transparent hover:bg-brand hover:text-white"
                : "border-2 border-destructive bg-background text-destructive",
            )}
            style={{ left: leftOf(to.column) - 10, top: middleOf(to.row) - 10 }}
          >
            {line.related ? "+" : "!"}
          </button>
        );
      })}

      {cards.map((card) => {
        const table = source.tables.find((t) => t.id === card.tableId);
        if (!table) return null;
        const isMain = table.id === main.id;
        const isRelated = isMain || source.relationships.some((r) => r.tableId === table.id);
        return (
          <div
            key={table.id}
            data-table-id={table.id}
            data-drop-target={dropTargetId === table.id || undefined}
            // The main table stays put; any other card can be dragged to hang from another
            draggable={!isMain}
            onDragStart={(e) => {
              e.dataTransfer.setData(CARD_DRAG_TYPE, table.id);
              e.dataTransfer.effectAllowed = "move";
              onMoveStart(table.id);
            }}
            onDragEnd={onMoveEnd}
            className={cn(
              "absolute rounded-sm",
              MOVE,
              !isMain && "cursor-grab active:cursor-grabbing",
              dropTargetId === table.id && "ring-2 ring-brand ring-offset-2",
              movingId === table.id && "opacity-40",
            )}
            style={{
              left: leftOf(card.column) + 12,
              top: card.row * ROW_HEIGHT,
              width: CARD_WIDTH - 12,
            }}
          >
            <TableCard
              table={table}
              isMain={isMain}
              isRelated={isRelated}
              selected={selectedId === table.id}
              onSelect={() => onSelect(table.id)}
              onEditRelationship={isMain ? undefined : () => onEditRelationship(table.id)}
            />
          </div>
        );
      })}
    </div>
  );
}
