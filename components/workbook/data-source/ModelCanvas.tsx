"use client";

import { IconLoader2 } from "@tabler/icons-react";
import type { DataSource } from "@/lib/dataSource";
import { cn } from "@/lib/utils";
import CanvasHeader from "./CanvasHeader";
import LiveDropLine from "./LiveDropLine";
import RelationshipTree from "./RelationshipTree";
import LoadingCard from "./LoadingCard";
import { useCanvasDrop } from "./useCanvasDrop";

// A quiet dot grid, so the model reads as a board rather than a page
const DOTS: React.CSSProperties = {
  backgroundImage: "radial-gradient(circle, var(--border) 1px, transparent 1px)",
  backgroundSize: "18px 18px",
};

type Props = {
  source: DataSource;
  selectedId: string;
  onSelect: (id: string) => void;
  onEditRelationship: (tableId: string, parentId?: string) => void;
  onTableAdded: (tableId: string, parentId?: string) => void; // relates it, or asks how
  style: React.CSSProperties;
  paneKey: string;
  className?: string;
};

// The data model: tables in a tree under the main table, on a dotted board. A sheet or file dropped here becomes
// a table, and its relationship opens straight away, to the table the drag line points at. A card
// already here can be dragged to hang from another one.
export default function ModelCanvas(props: Props) {
  const { source, selectedId, onSelect, onEditRelationship, onTableAdded } = props;
  const { style, paneKey, className } = props;
  const drop = useCanvasDrop({ source, onEditRelationship, onTableAdded });
  const { treeRef, lineRef, dotRef, targetId, dragOver, movingId, adding, landing } = drop;

  return (
    <section
      data-pane={paneKey}
      aria-label="Data source canvas"
      {...drop.handlers}
      className={cn("flex shrink-0 flex-col", className)}
      style={style}
    >
      <CanvasHeader source={source} />

      <div
        className={cn(
          "flex min-h-0 flex-1 items-start gap-6 overflow-auto px-6 py-5 transition-colors",
          dragOver && "bg-brand/5",
        )}
        style={DOTS}
      >
        <div ref={treeRef} className="relative">
          <RelationshipTree
            source={source}
            selectedId={selectedId}
            dropTargetId={targetId ?? undefined}
            movingId={movingId}
            onMoveStart={drop.startMove}
            onMoveEnd={drop.endDrag}
            onSelect={onSelect}
            onEditRelationship={onEditRelationship}
          />
          <LiveDropLine lineRef={lineRef} dotRef={dotRef} />
          {landing && adding && <LoadingCard landing={landing} name={adding} />}
        </div>

        {/* The hint is for an empty canvas; a drop without a card to land by loads here */}
        {(source.tables.length === 1 || (adding && !landing)) && (
          <p
            className={cn(
              "flex items-center gap-2 rounded-lg border border-dashed bg-background/80 px-3 py-2.5 text-xs text-muted-foreground",
              dragOver && "border-brand text-foreground",
            )}
          >
            {adding && <IconLoader2 className="size-3.5 animate-spin" />}
            {adding ? `Adding ${adding}…` : "Drag sheets or files here to add tables"}
          </p>
        )}
      </div>
    </section>
  );
}
