"use client";

// The hover card shown over a chart. It's drawn on the page (or the fullscreen element) at a
// fixed spot, so a narrow pane or a scrolling frame can't clip it, and it stays inside the window.

import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

export type TooltipRow = { name: string; value: string; color?: string };

const GAP = 12; // px between the pointer and the card
const EDGE = 8; // px the card keeps from the window's edges

export function ChartTooltip({
  x,
  y,
  title,
  rows,
}: {
  x: number; // pointer, px from the chart frame's corner
  y: number;
  title: string;
  rows: TooltipRow[];
}) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const shown = useRef(false);

  // Right of and below the pointer; flipped to the other side when that would leave the window.
  // Set on the element, not through state: it glides between marks without a second render.
  useLayoutEffect(() => {
    const element = cardRef.current;
    const anchor = anchorRef.current?.getBoundingClientRect();
    if (!element || !anchor) return;
    const card = element.getBoundingClientRect();
    let left = anchor.left + GAP;
    if (left + card.width > window.innerWidth - EDGE) left = anchor.left - GAP - card.width;
    if (left < EDGE) left = EDGE;
    let top = anchor.top + GAP;
    if (top + card.height > window.innerHeight - EDGE) top = anchor.top - GAP - card.height;
    if (top < EDGE) top = EDGE;

    // First show: jump into place without gliding from the corner, then fade in
    if (!shown.current) {
      element.style.transition = "none";
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
      element.getBoundingClientRect();
      element.style.transition = "";
      element.style.opacity = "1";
      shown.current = true;
      return;
    }
    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
  }, [x, y, title, rows]);

  // In Present mode only the fullscreen element is on screen
  let host: Element | null = null;
  if (typeof document !== "undefined") host = document.fullscreenElement ?? document.body;

  const card = (
    <div
      ref={cardRef}
      role="tooltip"
      className="pointer-events-none fixed top-0 left-0 z-50 min-w-40 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground opacity-0 shadow-md transition-[left,top,opacity] duration-150 ease-out motion-reduce:transition-none"
    >
      <p className="mb-1.5 font-medium">{title}</p>
      <div className="space-y-1">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center gap-2">
            {r.color && (
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: r.color }} />
            )}
            <span className="text-muted-foreground">{r.name}</span>
            <span className="ml-auto pl-3 font-medium tabular-nums">{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <span
        ref={anchorRef}
        aria-hidden
        className="pointer-events-none absolute size-0"
        style={{ left: x, top: y }}
      />
      {host && createPortal(card, host)}
    </>
  );
}
