"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { getDb } from "@/lib/duckdb/db";
import { discardSaved, loadSavedWorkbook } from "@/lib/persist/restore";
import type { ImportStage } from "@/lib/useImportFile";
import { useWorkspace } from "@/store/useWorkspace";

// With no workbook open (a refresh, or Continue on the start page), brings back the autosaved one,
// or goes to the start page when there's none
export function useRestoreWorkbook(needed: boolean, onRestored: () => void): ImportStage | null {
  const router = useRouter();
  const restoreWorkbook = useWorkspace((s) => s.restoreWorkbook);
  const [stage, setStage] = useState<ImportStage | null>(null);
  // Effects run twice in development; a restore must only start once
  const started = useRef(false);

  useEffect(() => {
    if (!needed || started.current) return;
    started.current = true;

    async function restore() {
      try {
        setStage("starting");
        await getDb();
        setStage("reading");
        const loaded = await loadSavedWorkbook();
        if (!loaded) {
          router.replace("/");
          return;
        }
        setStage("opening");
        restoreWorkbook(loaded.saved, loaded.opened);
        onRestored();
      } catch (err) {
        // A save that can't come back whole would fail the same way on every visit
        await discardSaved().catch(() => undefined);
        const reason = err instanceof Error ? err.message : "unknown error";
        toast.error(`Your last workbook couldn't be restored: ${reason}`);
        router.replace("/");
      }
    }
    void restore();
  }, [needed, onRestored, restoreWorkbook, router]);

  return stage;
}
