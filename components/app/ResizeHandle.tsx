"use client";

// Drag handles for resizable panes. Sizes are pixels, remembered per browser.
// While dragging, only the pane's CSS size changes (no React renders); React and
// localStorage get the final size on release, and charts redraw once then.

import { useState } from "react";
import { cn } from "@/lib/utils";

export const RESIZE_END_EVENT = "datavue:resize-end";

type Bounds = { initial: number; min: number; max: number };

// Pane size in px, saved to localStorage under `key`. Only used in client-only views.
// The pane element carries data-pane={key} so its handle can find it mid-drag.
export function usePaneSize(key: string, { initial, min, max }: Bounds) {
  const storageKey = `datavue:pane:${key}`;
  const [size, setSizeState] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(storageKey));
      return saved >= min && saved <= max ? saved : initial;
    } catch {
      return initial;
    }
  });

  const clamp = (n: number) => Math.round(Math.min(max, Math.max(min, n)));

  function setSize(next: number) {
    const clamped = clamp(next);
    setSizeState(clamped);
    try {
      localStorage.setItem(storageKey, String(clamped));
    } catch {
      // storage blocked (private window): the size just isn't remembered
    }
  }

  return { key, size, setSize, clamp, min, max, initial };
}

type Pane = ReturnType<typeof usePaneSize>;

// Tell charts the drag is over so they measure and redraw once
function endResize() {
  delete document.body.dataset.resizing;
  document.body.style.cursor = "";
  document.body.style.userSelect = "";
  window.dispatchEvent(new Event(RESIZE_END_EVENT));
}

// grow: which way a positive drag enlarges the pane. A pane left of the handle grows
// to the right (+1); a pane right of it grows to the left (-1). Same for up/down.
export function ResizeHandle({
  pane,
  label,
  orientation = "vertical",
  grow = 1,
  className,
}: {
  pane: Pane;
  label: string;
  orientation?: "vertical" | "horizontal";
  grow?: 1 | -1;
  className?: string;
}) {
  const vertical = orientation === "vertical";
  const dimension = vertical ? "width" : "height";

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const el = document.querySelector<HTMLElement>(`[data-pane="${pane.key}"]`);
    if (!el || e.button !== 0) return;
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);

    const start = vertical ? e.clientX : e.clientY;
    const startSize = pane.size;
    let next = startSize;
    let frame = 0;

    document.body.dataset.resizing = "true";
    document.body.style.cursor = vertical ? "col-resize" : "row-resize";
    document.body.style.userSelect = "none";

    const move = (ev: PointerEvent) => {
      next = pane.clamp(startSize + grow * ((vertical ? ev.clientX : ev.clientY) - start));
      // One style write per frame, straight to the DOM
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          el.style[dimension] = `${next}px`;
        });
      }
    };
    const up = () => {
      cancelAnimationFrame(frame);
      el.style[dimension] = `${next}px`;
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      pane.setSize(next);
      endResize();
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const keys = vertical ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const dir = e.key === keys[1] ? 1 : -1;
    pane.setSize(pane.size + grow * dir * 16);
    requestAnimationFrame(() => window.dispatchEvent(new Event(RESIZE_END_EVENT)));
  }

  function reset() {
    pane.setSize(pane.initial);
    requestAnimationFrame(() => window.dispatchEvent(new Event(RESIZE_END_EVENT)));
  }

  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-valuenow={pane.size}
      aria-valuemin={pane.min}
      aria-valuemax={pane.max}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={reset}
      title="Drag to resize. Double-click to reset."
      className={cn(
        "relative z-20 shrink-0 touch-none bg-transparent outline-none",
        "transition-colors duration-150 hover:bg-brand/40 focus-visible:bg-brand active:bg-brand",
        // A wider invisible grab area than the 4px line you see
        vertical
          ? "-mx-[2px] w-1 cursor-col-resize before:absolute before:inset-y-0 before:-inset-x-1.5"
          : "-my-[2px] h-1 cursor-row-resize before:absolute before:inset-x-0 before:-inset-y-1.5",
        className
      )}
    />
  );
}
