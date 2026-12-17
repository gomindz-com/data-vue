"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { getDb } from "@/lib/duckdb/db";
import { loadFile } from "@/lib/loaders";
import { useWorkspace } from "@/store/useWorkspace";

// The real steps of opening a file, in order; the start page draws its progress from them
export type ImportStage = "fetching" | "starting" | "reading" | "opening";

export type ImportProgress = {
  stage: ImportStage;
  fileName: string;
  fileSize: number;
  // "saved": the autosaved workbook coming back after a refresh
  source: "disk" | "sample" | "saved";
  // Date.now() when the import began, and at the start of each step reached so far
  startedAt: number;
  stageStarts: Partial<Record<ImportStage, number>>;
  // Known once the table is built, shown while the workbook opens
  rowCount?: number;
  fieldCount?: number;
};

type FileInfo = Pick<ImportProgress, "fileName" | "fileSize" | "source">;

export function useImportFile() {
  const router = useRouter();
  const openDataSource = useWorkspace((s) => s.openDataSource);
  const [progress, setProgress] = useState<ImportProgress | null>(null);

  function enterStage(stage: ImportStage, info: FileInfo) {
    setProgress((prev) => {
      const stageStarts = { ...prev?.stageStarts };
      stageStarts[stage] = Date.now();
      const startedAt = prev?.startedAt ?? Date.now();
      return { ...prev, ...info, stage, startedAt, stageStarts };
    });
  }

  async function openFile(file: File, source: ImportProgress["source"]) {
    const info = { fileName: file.name, fileSize: file.size, source };
    try {
      // Usually already warm from the start page; on a cold visit this is the ~3 s wait
      enterStage("starting", info);
      await getDb();
      enterStage("reading", info);
      const opened = await loadFile(file);
      openDataSource(opened);
      // Left set on success: the page stays on "opening" until the workbook replaces it
      enterStage("opening", info);
      setProgress(
        (prev) =>
          prev && {
            ...prev,
            rowCount: opened.dataset.rowCount,
            fieldCount: opened.dataset.fields.length,
          },
      );
      router.push("/workbook");
    } catch (err) {
      setProgress(null);
      toast.error(err instanceof Error ? err.message : "Could not read file");
    }
  }

  function importFile(file: File) {
    return openFile(file, "disk");
  }

  async function importSample(fileName: string) {
    enterStage("fetching", { fileName, fileSize: 0, source: "sample" });
    try {
      const res = await fetch(`/samples/${fileName}`);
      if (!res.ok) throw new Error(`Sample not found: ${fileName}`);
      const blob = await res.blob();
      await openFile(new File([blob], fileName), "sample");
    } catch (err) {
      setProgress(null);
      toast.error(err instanceof Error ? err.message : "Could not load sample");
    }
  }

  return { importFile, importSample, progress, loading: progress !== null };
}
