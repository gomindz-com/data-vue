"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useWorkspace } from "@/store/useWorkspace";
import { distinctOptions } from "@/lib/query/queries";
import { MAX_DISTINCT } from "@/lib/query/compile";
import type { Field } from "@/lib/types";

// Adds a filter with every value ticked. The checklist lists at most MAX_DISTINCT values,
// so a field with more can't be filtered by ticking yet.
export function useAddFilter() {
  const queryClient = useQueryClient();
  const addFilter = useWorkspace((s) => s.addFilter);

  return async function addFilterFor(field: Field) {
    const version = useWorkspace.getState().dataset?.version ?? 0;
    try {
      const distinct = await queryClient.fetchQuery(distinctOptions(version, field));
      if (distinct.total > MAX_DISTINCT) {
        toast.error(
          `${field.name} has ${distinct.total.toLocaleString()} values. Filters work on fields with up to ${MAX_DISTINCT.toLocaleString()} for now.`
        );
        return;
      }
      addFilter(field.name, distinct.values);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not filter ${field.name}`);
    }
  };
}
