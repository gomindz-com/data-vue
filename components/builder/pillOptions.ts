// What a pill's dropdown offers. Measures pick an aggregation; date dimensions a part or a
// value; other dimensions on Columns and Rows a sort. On Columns and Rows, measures and dates
// also switch between discrete and continuous.

import {
  aggOf,
  canBeContinuous,
  grainOf,
  isContinuous,
  isDateDimension,
  type Pill,
  type ShelfId,
} from "@/lib/spec";
import type { Field } from "@/lib/types";
import type { PillPatch } from "@/store/useWorkspace";
import { AGGS, DATE_PARTS, DATE_VALUES, SHOW_AS, SORTS, type Menu, type MenuSection } from "./PillMenu";

type Input = {
  shelf: ShelfId;
  index: number;
  pill: Pill;
  field: Field | undefined;
  unaggregated: boolean; // a row-level scatter: measures aren't aggregated, so no menu
  updatePill: (shelf: ShelfId, index: number, patch: PillPatch) => void;
};

export function pillMenu({ shelf, index, pill, field, unaggregated, updatePill }: Input): Menu | null {
  const isMeasure = field?.role === "measure";
  const onAxisShelf = shelf === "columns" || shelf === "rows";
  const continuous = isContinuous(pill, field);
  const sections: MenuSection[] = [];
  let title = "";
  if (isMeasure && !unaggregated) {
    title = "Aggregation";
    sections.push({
      label: "Aggregation",
      options: AGGS,
      value: aggOf(pill),
      onChange: (v) => updatePill(shelf, index, { agg: v as Pill["agg"] }),
    });
  } else if (isDateDimension(field)) {
    title = "Date level";
    const setGrain = (v: string) => updatePill(shelf, index, { grain: v as Pill["grain"] });
    sections.push({
      label: "Date part",
      options: DATE_PARTS,
      value: grainOf(pill),
      onChange: setGrain,
    });
    sections.push({
      label: "Date value",
      options: DATE_VALUES,
      value: grainOf(pill),
      onChange: setGrain,
    });
  } else if (field && onAxisShelf) {
    title = "Sort";
    sections.push({
      label: "Sort",
      options: SORTS,
      value: pill.sort ?? "a-z",
      onChange: (v) => {
        let sort: Pill["sort"] = undefined;
        if (v === "z-a" || v === "desc" || v === "asc") sort = v;
        updatePill(shelf, index, { sort });
      },
    });
  }
  if (title && onAxisShelf && canBeContinuous(field)) {
    sections.push({
      label: "Show as",
      options: SHOW_AS,
      value: continuous ? "continuous" : "discrete",
      onChange: (v) => updatePill(shelf, index, { continuous: v === "continuous" }),
    });
  }
  if (!title) return null;
  return { title, sections };
}
