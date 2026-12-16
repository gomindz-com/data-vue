// Drop rules for the worksheet: which shelves take a field, and where among the pills it lands.

import type { DragEndEvent } from "@dnd-kit/core";
import type { ShelfId } from "@/lib/spec";
import type { Field } from "@/lib/types";

// Why a field can't go on a shelf, or null when it can
export function refusal(shelf: ShelfId, field: Field): string | null {
  if (shelf === "label" && field.role !== "measure") {
    return `Label takes a measure for now. ${field.name} is a dimension.`;
  }
  if (shelf === "size" && field.role !== "measure") {
    return `Size takes a measure for now. ${field.name} is a dimension.`;
  }
  if (shelf === "detail" && field.role !== "dimension") {
    return `Detail takes dimensions for now. ${field.name} is a measure.`;
  }
  return null;
}

// Where a drop lands among a shelf's pills: how many pills come before the pointer, reading
// the wrapped lines top to bottom, then left to right
export function dropIndex(shelf: ShelfId, event: DragEndEvent): number {
  const start = event.activatorEvent as PointerEvent;
  const x = start.clientX + event.delta.x;
  const y = start.clientY + event.delta.y;
  const pills = document.querySelectorAll(`[data-pill="${shelf}"]`);
  let before = 0;
  for (const pill of pills) {
    const r = pill.getBoundingClientRect();
    const onEarlierLine = r.bottom < y;
    const earlierOnLine = r.top <= y && y <= r.bottom && r.left + r.width / 2 < x;
    if (onEarlierLine || earlierOnLine) before += 1;
  }
  return before;
}
