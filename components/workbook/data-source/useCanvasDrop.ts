"use client";

import { useRef, useState } from "react";
import { type DataSource, parentOf, subtreeIds } from "@/lib/dataSource";
import { useWorkspace } from "@/store/useWorkspace";
import { readSheetDrag, SHEET_DRAG_TYPE, useAddTable } from "./useAddTable";
import { CARD_DRAG_TYPE, type DropTarget, useDropTarget } from "./useDropTarget";

type Options = {
  source: DataSource;
  onEditRelationship: (tableId: string, parentId?: string) => void;
  onTableAdded: (tableId: string, parentId?: string) => void;
};

// Everything dropped on the canvas: a sheet or file becomes a table under the card the drag line
// points at, and a card already here moves to hang from another one
export function useCanvasDrop({ source, onEditRelationship, onTableAdded }: Options) {
  const placeTable = useWorkspace((s) => s.placeTable);
  const { treeRef, lineRef, dotRef, targetId, current, track, clear } = useDropTarget();
  const [dragOver, setDragOver] = useState(false);
  // The card being moved; it and the cards below it can't be where it lands
  const [movingId, setMovingId] = useState<string | null>(null);
  // Worked out once when a move starts, not on every dragover
  const skip = useRef<Set<string>>(new Set());
  // Where a new table was dropped, shown loading there until it's added
  const [landing, setLanding] = useState<DropTarget | null>(null);
  const { adding, addSheet, addFile } = useAddTable(onTableAdded);

  // An unrelated card just moves. A related one needs new keys for its new parent, so its
  // relationship opens there; cancelling leaves it where it was.
  async function moveTable(tableId: string, parentId: string | undefined) {
    const table = source.tables.find((t) => t.id === tableId);
    if (!table || !parentId || parentOf(source, table) === parentId) return;
    if (source.relationships.some((r) => r.tableId === tableId)) {
      onEditRelationship(tableId, parentId);
      return;
    }
    await placeTable(tableId, parentId);
  }

  function endDrag() {
    skip.current = new Set();
    setMovingId(null);
    setDragOver(false);
    clear();
  }

  function onDragOver(e: React.DragEvent) {
    const types = e.dataTransfer.types;
    const accepts = [SHEET_DRAG_TYPE, CARD_DRAG_TYPE, "Files"].some((t) => types.includes(t));
    if (!accepts) return;
    e.preventDefault();
    setDragOver(true);
    track(e, skip.current);
  }

  function onDragLeave(e: React.DragEvent) {
    // Leaving a card for the canvas around it is still inside
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragOver(false);
    clear();
  }

  function startMove(tableId: string) {
    skip.current = subtreeIds(source, tableId);
    setMovingId(tableId);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    const target = current();
    endDrag();
    if (movingId) {
      moveTable(movingId, target?.tableId);
      return;
    }
    setLanding(target);
    const sheet = readSheetDrag(e.dataTransfer.getData(SHEET_DRAG_TYPE));
    const file = e.dataTransfer.files[0];
    if (sheet) addSheet(sheet.file, sheet.sheet, target?.tableId);
    else if (file) addFile(file, target?.tableId);
  }

  return {
    treeRef,
    lineRef,
    dotRef,
    targetId,
    dragOver,
    movingId,
    adding,
    // Only while that drop is still loading
    landing: adding ? landing : null,
    startMove,
    endDrag,
    handlers: { onDragOver, onDragLeave, onDrop },
  };
}
