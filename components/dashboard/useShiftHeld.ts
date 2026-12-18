import { useEffect, useRef } from "react";

// Whether Shift is down right now. dnd-kit's drag events don't carry modifier keys, so it's
// read off the window's key and pointer events.
export function useShiftHeld() {
  const held = useRef(false);
  useEffect(() => {
    const read = (e: KeyboardEvent | PointerEvent) => (held.current = e.shiftKey);
    window.addEventListener("keydown", read);
    window.addEventListener("keyup", read);
    window.addEventListener("pointermove", read);
    return () => {
      window.removeEventListener("keydown", read);
      window.removeEventListener("keyup", read);
      window.removeEventListener("pointermove", read);
    };
  }, []);
  return held;
}
