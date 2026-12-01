"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { loadFile } from "@/lib/loaders";
import { useWorkspace } from "@/store/useWorkspace";

export function useImportFile() {
  const router = useRouter();
  const setDataset = useWorkspace((s) => s.setDataset);
  const [loading, setLoading] = useState(false);

  async function importFile(file: File) {
    setLoading(true);
    try {
      setDataset(await loadFile(file));
      router.push("/workbook");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not read file");
    } finally {
      setLoading(false);
    }
  }

  async function importSample(fileName: string) {
    try {
      const res = await fetch(`/samples/${fileName}`);
      if (!res.ok) throw new Error(`Sample not found: ${fileName}`);
      const blob = await res.blob();
      await importFile(new File([blob], fileName));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load sample");
    }
  }

  return { importFile, importSample, loading };
}