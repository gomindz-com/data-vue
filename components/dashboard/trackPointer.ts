import { RESIZE_END_EVENT } from "@/components/app/ResizeHandle";

// Follows a resize drag from pointer-down to release: onMove gets the distance moved, onEnd runs
// once. Charts hold their drawing while body[data-resizing] is set and redraw on RESIZE_END_EVENT.
export function trackPointer(
  e: React.PointerEvent,
  onMove: (dx: number, dy: number) => void,
  onEnd: () => void
) {
  const handle = e.currentTarget as HTMLElement;
  const startX = e.clientX;
  const startY = e.clientY;
  handle.setPointerCapture(e.pointerId);
  document.body.dataset.resizing = "true";

  const move = (ev: PointerEvent) => onMove(ev.clientX - startX, ev.clientY - startY);
  const up = () => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", up);
    delete document.body.dataset.resizing;
    onEnd();
    window.dispatchEvent(new Event(RESIZE_END_EVENT));
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", up);
}
