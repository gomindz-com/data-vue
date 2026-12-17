"use client";

import { useRef, useState } from "react";
import { elbowPath } from "./elbowPath";

// Drag type for a table card already on the canvas, moved to hang from another card
export const CARD_DRAG_TYPE = "application/x-datavue-table-card";

type Point = { x: number; y: number };
// The table a drop would relate to, and the line from it to the pointer, in the tree's own pixels
export type DropTarget = { tableId: string; from: Point; to: Point };
// A card's box in the tree's own pixels, measured once per drag
type CardBox = { tableId: string; left: number; right: number; top: number; bottom: number };

// As in Tableau: while a table is dragged over the canvas, it connects to the card under the
// pointer, else the closest card to its left, so the line always runs forward. Only with no card
// to the left does any card count.
const NOT_TO_THE_LEFT = 1_000_000;

function closestCard(cards: CardBox[], pointer: Point): DropTarget | null {
  let closest: DropTarget | null = null;
  let closestDistance = Infinity;
  for (const card of cards) {
    const dx = Math.max(card.left - pointer.x, 0, pointer.x - card.right);
    const dy = Math.max(card.top - pointer.y, 0, pointer.y - card.bottom);
    let distance = Math.hypot(dx, dy);
    if (distance > 0 && card.right > pointer.x) distance += NOT_TO_THE_LEFT;
    if (distance >= closestDistance) continue;
    closestDistance = distance;
    const from = { x: card.right, y: (card.top + card.bottom) / 2 };
    closest = { tableId: card.tableId, from, to: pointer };
  }
  return closest;
}

// Dragging fires many events a second: cards are measured once per drag, the work runs at most
// once a frame, and the line is drawn straight into the SVG. React only re-renders when the card
// being pointed at changes. skip: cards it can't connect to, such as a moving card and its subtree.
export function useDropTarget() {
  const treeRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const cards = useRef<CardBox[] | null>(null);
  const latest = useRef<DropTarget | null>(null);
  const pointer = useRef<{ clientX: number; clientY: number; skip: Set<string> } | null>(null);
  const frame = useRef<number | null>(null);

  function measure(tree: HTMLElement): CardBox[] {
    const box = tree.getBoundingClientRect();
    return Array.from(tree.querySelectorAll<HTMLElement>("[data-table-id]")).map((card) => {
      const r = card.getBoundingClientRect();
      return {
        tableId: card.dataset.tableId ?? "",
        left: r.left - box.left,
        right: r.right - box.left,
        top: r.top - box.top,
        bottom: r.bottom - box.top,
      };
    });
  }

  function draw(target: DropTarget | null) {
    const line = lineRef.current;
    const dot = dotRef.current;
    if (!line || !dot) return;
    // Over the card itself there's no line, only the card's highlight
    const visible = target !== null && target.to.x > target.from.x;
    line.style.display = visible ? "" : "none";
    dot.style.display = visible ? "" : "none";
    if (!visible) return;
    line.setAttribute("d", elbowPath(target.from.x, target.from.y, target.to.x, target.to.y));
    dot.setAttribute("cx", String(target.to.x));
    dot.setAttribute("cy", String(target.to.y));
  }

  function update() {
    frame.current = null;
    const tree = treeRef.current;
    const at = pointer.current;
    if (!tree || !at) return;
    if (!cards.current) cards.current = measure(tree);
    // The tree can scroll while dragging, so its own box is read each frame: one read, not one a card
    const box = tree.getBoundingClientRect();
    const allowed = cards.current.filter((c) => !at.skip.has(c.tableId));
    const target = closestCard(allowed, { x: at.clientX - box.left, y: at.clientY - box.top });
    latest.current = target;
    draw(target);
    setTargetId(target?.tableId ?? null);
  }

  function track(e: React.DragEvent, skip: Set<string>) {
    pointer.current = { clientX: e.clientX, clientY: e.clientY, skip };
    if (frame.current === null) frame.current = requestAnimationFrame(update);
  }

  function clear() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    pointer.current = null;
    cards.current = null;
    latest.current = null;
    draw(null);
    setTargetId(null);
  }

  // Read at the drop; a frame still waiting runs now, so the drop lands where the pointer is
  function current() {
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      update();
    }
    return latest.current;
  }

  return { treeRef, lineRef, dotRef, targetId, current, track, clear };
}
