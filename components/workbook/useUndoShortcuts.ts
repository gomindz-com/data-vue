"use client";

import { useEffect } from "react";
import { useWorkspace } from "@/store/useWorkspace";

// Ctrl+Z undoes, Ctrl+Y or Ctrl+Shift+Z redoes (Cmd on a Mac). While typing in a field the
// browser's own text undo wins, so renaming a tab still undoes letters, not the workbook.
export function useUndoShortcuts() {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;

      const target = e.target;
      if (target instanceof HTMLElement) {
        const isTyping =
          target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
        if (isTyping) return;
      }

      const key = e.key.toLowerCase();
      const { undo, redo } = useWorkspace.getState();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (key === "y" || (key === "z" && e.shiftKey)) {
        e.preventDefault();
        redo();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
