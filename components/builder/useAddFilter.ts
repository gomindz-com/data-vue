"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useWorkspace } from "@/store/useWorkspace";
import { modelOf } from "@/lib/query/model";
import { distinctOptions } from "@/lib/query/queries";
import { MAX_DISTINCT } from "@/lib/query/compile";
import type { DateGrain } from "@/lib/spec";
import type { Field } from "@/lib/types";

// Adds a filter and opens its card.
// A measure starts open-ended (keeps everything) until a bound is typed.
// A dimension starts with every value ticked; a date lists years first, as Tableau offers.
// The checklist lists at most MAX_DISTINCT values, so a field with more can't be filtered yet.
export function useAddFilter() {
  const queryClient = useQueryClient();
  const addFilter = useWorkspace((s) => s.addFilter);

  return async function addFilterFor(field: Field) {
    if (field.role === "measure") {
      addFilter({ kind: "measure", field: field.name, agg: "sum", min: null, max: null });
      return;
    }

    let grain: DateGrain | undefined;
    if (field.type === "date") grain = "year";
    const { dataset, dataSource } = useWorkspace.getState();
    if (!dataset || !dataSource) return;
    try {
      const distinct = await queryClient.fetchQuery(
        distinctOptions(dataset.version, modelOf(dataSource), field, grain),
      );
      if (distinct.total > MAX_DISTINCT) {
        toast.error(
          `${field.name} has ${distinct.total.toLocaleString()} values. Filters work on fields with up to ${MAX_DISTINCT.toLocaleString()} for now.`,
        );
        return;
      }
      addFilter({
        kind: "values",
        field: field.name,
        mode: "include",
        values: distinct.values,
        grain,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not filter ${field.name}`);
    }
  };
}
