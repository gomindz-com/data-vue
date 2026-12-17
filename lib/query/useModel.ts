"use client";

import { useMemo } from "react";
import { useWorkspace } from "@/store/useWorkspace";
import { modelOf, type Model } from "./model";

// The open data source as a query model; null until a source is open
export function useModel(): Model | null {
  const dataSource = useWorkspace((s) => s.dataSource);
  return useMemo(() => (dataSource ? modelOf(dataSource) : null), [dataSource]);
}
