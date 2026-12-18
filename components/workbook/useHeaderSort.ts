"use client";

import { isDateDimension, type PillSort, type ShelfId } from "@/lib/spec";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";

// The toolbar's sort buttons act on the first header dimension (not a date), sorting it by the
// view's measure, as the pill's own Sort menu does
export function useHeaderSort() {
  const spec = useWorkspace(selectSpec);
  const dataset = useWorkspace((s) => s.dataset);
  const updatePill = useWorkspace((s) => s.updatePill);

  const fields = dataset?.fields ?? [];
  const shelves: ShelfId[] = ["columns", "rows"];
  let sortSpot: { shelf: ShelfId; index: number; sort: PillSort | undefined } | null = null;
  for (const shelf of shelves) {
    const pills = shelf === "columns" ? spec.columns : spec.rows;
    for (let index = 0; index < pills.length && !sortSpot; index++) {
      const field = fields.find((f) => f.name === pills[index].field);
      if (field?.role === "dimension" && !isDateDimension(field)) {
        sortSpot = { shelf, index, sort: pills[index].sort };
      }
    }
  }
  const sortedAs = sortSpot?.sort;
  const sortBy = (direction: "asc" | "desc") => {
    if (!sortSpot) return;
    // Pressing the active direction again goes back to A to Z
    const next = sortSpot.sort === direction ? undefined : direction;
    updatePill(sortSpot.shelf, sortSpot.index, { sort: next });
  };

  return { canSort: sortSpot !== null, sortedAs, sortBy };
}
