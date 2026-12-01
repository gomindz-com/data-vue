import { create } from "zustand";
import type { Dataset, Field } from "@/lib/types";
import { convertValue, defaultRole } from "@/lib/data/convert";
import {
  emptySpec,
  isDateDimension,
  type MarkType,
  type Pill,
  type ShelfId,
  type ViewSpec,
} from "@/lib/spec";

export type { ShelfId } from "@/lib/spec";

type PillPatch = Partial<Pick<Pill, "agg" | "grain">>;

// What the status bar shows about the current view
export type ViewStatus = { marks: number; detail: string; total: string };

const HISTORY_LIMIT = 50;

type State = {
  dataset: Dataset | null;
  spec: ViewSpec;
  past: ViewSpec[]; // undo stack
  future: ViewSpec[]; // redo stack
  openFilter: string | null; // field whose filter checklist is open
  showMeOpen: boolean;
  status: ViewStatus | null;
  lastEdit: string | null; // key of the last coalescing edit

  setDataset: (dataset: Dataset) => void;
  updateField: (
    name: string,
    patch: Partial<Pick<Field, "type" | "role">>
  ) => void;
  addPill: (shelf: ShelfId, field: Field) => void;
  removePill: (shelf: ShelfId, name: string) => void;
  updatePill: (shelf: ShelfId, name: string, patch: PillPatch) => void;
  addFilter: (field: string, allValues: string[]) => void;
  setFilter: (field: string, include: string[]) => void;
  removeFilter: (field: string) => void;
  setOpenFilter: (field: string | null) => void;
  setSpec: (spec: ViewSpec) => void; // replace the whole view (Show Me)
  setMark: (mark: MarkType) => void;
  // key: repeated changes with the same key (an opacity drag) make one undo step
  setMarkStyle: (patch: Partial<Pick<ViewSpec, "markColor" | "opacity">>, key?: string) => void;
  swapShelves: () => void;
  clearSheet: () => void;
  undo: () => void;
  redo: () => void;
  toggleShowMe: () => void;
  setStatus: (status: ViewStatus | null) => void;
};

// Every view change goes through here so it can be undone.
// A key repeated back to back (e.g. dragging the opacity slider) replaces, not stacks.
function commit(state: State, spec: ViewSpec, key: string | null = null) {
  if (key && key === state.lastEdit) return { spec, future: [], lastEdit: key };
  return {
    spec,
    past: [...state.past, state.spec].slice(-HISTORY_LIMIT),
    future: [],
    lastEdit: key,
  };
}

// Apply fn to every pill on every shelf
function mapPills(spec: ViewSpec, fn: (p: Pill) => Pill): ViewSpec {
  return {
    ...spec,
    columns: spec.columns.map(fn),
    rows: spec.rows.map(fn),
    color: spec.color && fn(spec.color),
  };
}

// Drop pill settings that no longer fit the field's type and role
function fitPill(pill: Pill, field: Field): Pill {
  const next = { ...pill };
  if (field.role !== "measure") delete next.agg;
  if (!isDateDimension(field)) delete next.grain;
  return next;
}

export function newPill(field: Field): Pill {
  const pill: Pill = { field: field.name };
  if (field.role === "measure") pill.agg = "sum";
  if (isDateDimension(field)) pill.grain = "month";
  return pill;
}

export const useWorkspace = create<State>((set) => ({
  dataset: null,
  spec: emptySpec(),
  past: [],
  future: [],
  openFilter: null,
  showMeOpen: true,
  status: null,
  lastEdit: null,

  setDataset: (dataset) =>
    set({
      dataset,
      spec: emptySpec(),
      past: [],
      future: [],
      openFilter: null,
      status: null,
    }),

  // Changing a field's type or role isn't undoable (it rewrites the data); history resets
  updateField: (name, patch) =>
    set((state) => {
      const { dataset } = state;
      const current = dataset?.fields.find((f) => f.name === name);
      if (!dataset || !current) return state;

      const type = patch.type ?? current.type;
      const role =
        patch.role ?? (patch.type ? defaultRole(patch.type) : current.role);
      const updated: Field = { ...current, type, role };

      const rows =
        type !== current.type
          ? dataset.rows.map((r) => ({
              ...r,
              [name]: convertValue(r[name], type),
            }))
          : dataset.rows;

      const spec = mapPills(state.spec, (p) =>
        p.field === name ? fitPill(p, updated) : p
      );
      // Filters are for dimensions only, and a new type changes the values
      if (role !== "dimension" || type !== current.type) {
        spec.filters = spec.filters.filter((f) => f.field !== name);
      }

      return {
        dataset: {
          ...dataset,
          rows,
          fields: dataset.fields.map((f) => (f.name === name ? updated : f)),
        },
        spec,
        past: [],
        future: [],
      };
    }),

  addPill: (shelf, field) =>
    set((state) => {
      const pill = newPill(field);
      // Color holds one field only; rows and columns can hold many
      if (shelf === "color") return commit(state, { ...state.spec, color: pill });

      const current = state.spec[shelf];
      if (current.some((p) => p.field === field.name)) return state;
      return commit(state, { ...state.spec, [shelf]: [...current, pill] });
    }),

  removePill: (shelf, name) =>
    set((state) => {
      if (shelf === "color") return commit(state, { ...state.spec, color: null });
      return commit(state, {
        ...state.spec,
        [shelf]: state.spec[shelf].filter((p) => p.field !== name),
      });
    }),

  updatePill: (shelf, name, patch) =>
    set((state) => {
      const apply = (p: Pill) => (p.field === name ? { ...p, ...patch } : p);
      if (shelf === "color") {
        return commit(state, {
          ...state.spec,
          color: state.spec.color && apply(state.spec.color),
        });
      }
      return commit(state, { ...state.spec, [shelf]: state.spec[shelf].map(apply) });
    }),

  // A new filter starts with every value included, and opens its checklist
  addFilter: (field, allValues) =>
    set((state) => {
      if (state.spec.filters.some((f) => f.field === field)) {
        return { openFilter: field };
      }
      return {
        ...commit(state, {
          ...state.spec,
          filters: [...state.spec.filters, { field, include: allValues }],
        }),
        openFilter: field,
      };
    }),

  setFilter: (field, include) =>
    set((state) =>
      commit(state, {
        ...state.spec,
        filters: state.spec.filters.map((f) =>
          f.field === field ? { field, include } : f
        ),
      })
    ),

  removeFilter: (field) =>
    set((state) => ({
      ...commit(state, {
        ...state.spec,
        filters: state.spec.filters.filter((f) => f.field !== field),
      }),
      openFilter: state.openFilter === field ? null : state.openFilter,
    })),

  setOpenFilter: (field) => set({ openFilter: field }),

  setSpec: (spec) => set((state) => commit(state, spec)),

  setMark: (mark) => set((state) => commit(state, { ...state.spec, mark })),

  setMarkStyle: (patch, key) =>
    set((state) => commit(state, { ...state.spec, ...patch }, key ?? null)),

  swapShelves: () =>
    set((state) =>
      commit(state, { ...state.spec, columns: state.spec.rows, rows: state.spec.columns })
    ),

  clearSheet: () => set((state) => ({ ...commit(state, emptySpec()), openFilter: null })),

  undo: () =>
    set((state) => {
      const prev = state.past[state.past.length - 1];
      if (!prev) return state;
      return {
        spec: prev,
        past: state.past.slice(0, -1),
        future: [state.spec, ...state.future],
        openFilter: null,
        lastEdit: null,
      };
    }),

  redo: () =>
    set((state) => {
      const [next, ...rest] = state.future;
      if (!next) return state;
      return {
        spec: next,
        past: [...state.past, state.spec],
        future: rest,
        openFilter: null,
        lastEdit: null,
      };
    }),

  toggleShowMe: () => set((state) => ({ showMeOpen: !state.showMeOpen })),

  setStatus: (status) => set({ status }),
}));
