"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { saveWorkbook, type WorkbookSnapshot } from "@/lib/persist/autosave";
import { useWorkspace } from "@/store/useWorkspace";

// Long enough that typing a name or dragging pills saves once, short enough to lose little
const SAVE_DELAY_MS = 600;

type Workspace = ReturnType<typeof useWorkspace.getState>;

function snapshotOf(state: Workspace): WorkbookSnapshot | null {
  if (!state.dataSource || !state.workbookId) return null;
  return {
    workbookId: state.workbookId,
    dataSource: state.dataSource,
    fieldFormats: state.fieldFormats,
    sheets: state.sheets,
    dashboards: state.dashboards,
    activeSheetId: state.activeSheetId,
    activeDashboardId: state.activeDashboardId,
  };
}

// The parts of the store a save writes; anything else (open filter, status bar) isn't saved
function savedPartsChanged(state: Workspace, previous: Workspace): boolean {
  return (
    state.workbookId !== previous.workbookId ||
    state.dataSource !== previous.dataSource ||
    state.fieldFormats !== previous.fieldFormats ||
    state.sheets !== previous.sheets ||
    state.dashboards !== previous.dashboards ||
    state.activeSheetId !== previous.activeSheetId ||
    state.activeDashboardId !== previous.activeDashboardId
  );
}

// Saves the open workbook to this browser shortly after each change, one save at a time
export function useAutosave() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let queue: Promise<void> = Promise.resolve();
    let warned = false;

    // Asks the browser not to evict the save (Safari clears script storage after 7 idle days)
    navigator.storage?.persist?.().catch(() => undefined);

    function saveNow() {
      timer = null;
      const snapshot = snapshotOf(useWorkspace.getState());
      if (!snapshot) return;
      queue = queue.then(async () => {
        try {
          await saveWorkbook(snapshot);
        } catch (err) {
          if (warned) return;
          warned = true;
          const reason = err instanceof Error ? err.message : "unknown error";
          toast.error(`Couldn't save to this browser: ${reason}`);
        }
      });
    }

    function saveSoon() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(saveNow, SAVE_DELAY_MS);
    }

    // Leaving the page: write what's pending now rather than lose the last change
    function flush() {
      if (timer) {
        clearTimeout(timer);
        saveNow();
      }
    }

    const unsubscribe = useWorkspace.subscribe((state, previous) => {
      if (savedPartsChanged(state, previous)) saveSoon();
    });
    window.addEventListener("pagehide", flush);
    // A workbook just opened from the start page has had no change yet: save it as it is
    saveSoon();

    return () => {
      unsubscribe();
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);
}
