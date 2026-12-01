import { create } from "zustand";
import type { Dataset, Field } from "@/lib/types";
import { convertValue, defaultRole } from "@/lib/data/convert";
import {
  emptySpec,
  isDateDimension,
  newSheet,
  type MarkType,
  type Pill,
  type Sheet,
  type ShelfId,
  type ViewSpec,
} from "@/lib/spec";

export type { ShelfId } from "@/lib/spec";

type PillPatch = Partial<Pick<Pill, "agg" | "grain">>;

// What the status bar shows about the current view
export type ViewStatus = { marks: number; detail: string; total: string };

const HISTORY_LIMIT = 50;

// The whole workbook at one moment: every sheet and which one was open
type Snapshot = { sheets: Sheet[]; activeSheetId: string };

// One undo step. Undo restores `before`, redo restores `after`, so each lands on the
// sheet that was open at that moment (a change made on Sheet 2 undoes on Sheet 2).
type HistoryEntry = { before: Snapshot; after: Snapshot };

type State = {
  dataset: Dataset | null;
  sheets: Sheet[]; // in tab order
  activeSheetId: string;
  past: HistoryEntry[]; // undo stack, whole workbook
  future: HistoryEntry[]; // redo stack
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

  // Sheets. All but setActiveSheet are undoable.
  addSheet: () => void;
  duplicateSheet: (id: string) => void;
  renameSheet: (id: string, name: string) => boolean; // false: blank or taken
  deleteSheet: (id: string) => void;
  setActiveSheet: (id: string) => void;
};

// The sheet on screen. Falls back to the first sheet so callers never get undefined.
export function selectActiveSheet(state: Pick<State, "sheets" | "activeSheetId">): Sheet {
  const active = state.sheets.find((sheet) => sheet.id === state.activeSheetId);
  return active ?? state.sheets[0];
}

// The spec of the sheet on screen. Components read it through useWorkspace(selectSpec).
export function selectSpec(state: Pick<State, "sheets" | "activeSheetId">): ViewSpec {
  return selectActiveSheet(state).spec;
}

// Every workbook change goes through here so it can be undone
function commitSheets(state: State, sheets: Sheet[], activeSheetId: string) {
  const entry: HistoryEntry = {
    before: { sheets: state.sheets, activeSheetId: state.activeSheetId },
    after: { sheets, activeSheetId },
  };
  return {
    sheets,
    activeSheetId,
    past: [...state.past, entry].slice(-HISTORY_LIMIT),
    future: [],
    lastEdit: null,
  };
}

// A view change: the new spec replaces the active sheet's.
// A key repeated back to back (e.g. dragging the opacity slider) replaces, not stacks.
function commit(state: State, spec: ViewSpec, key: string | null = null) {
  const sheets = state.sheets.map((sheet) =>
    sheet.id === state.activeSheetId ? { ...sheet, spec } : sheet
  );
  const last = state.past[state.past.length - 1];
  if (key && key === state.lastEdit && last) {
    // Same continuous edit: stretch the last undo step to the new end state
    const stretched: HistoryEntry = {
      before: last.before,
      after: { sheets, activeSheetId: state.activeSheetId },
    };
    return { sheets, past: [...state.past.slice(0, -1), stretched], future: [], lastEdit: key };
  }
  return { ...commitSheets(state, sheets, state.activeSheetId), lastEdit: key };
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

const firstSheet = newSheet("Sheet 1");

export const useWorkspace = create<State>((set, get) => ({
  dataset: null,
  sheets: [firstSheet],
  activeSheetId: firstSheet.id,
  past: [],
  future: [],
  openFilter: null,
  showMeOpen: true,
  status: null,
  lastEdit: null,

  // A new data source starts a fresh workbook with one empty sheet
  setDataset: (dataset) => {
    const sheet = newSheet("Sheet 1");
    set({
      dataset,
      sheets: [sheet],
      activeSheetId: sheet.id,
      past: [],
      future: [],
      openFilter: null,
      status: null,
      lastEdit: null,
    });
  },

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

      // Every sheet uses this field the same way, so fix its pills and filters on all of them
      const dropFilter = role !== "dimension" || type !== current.type;
      const sheets = state.sheets.map((sheet) => {
        const spec = mapPills(sheet.spec, (p) => (p.field === name ? fitPill(p, updated) : p));
        // Filters are for dimensions only, and a new type changes the values
        if (dropFilter) spec.filters = spec.filters.filter((f) => f.field !== name);
        return { ...sheet, spec };
      });

      return {
        dataset: {
          ...dataset,
          rows,
          fields: dataset.fields.map((f) => (f.name === name ? updated : f)),
        },
        sheets,
        past: [],
        future: [],
      };
    }),

  addPill: (shelf, field) =>
    set((state) => {
      const spec = selectSpec(state);
      const pill = newPill(field);
      // Color holds one field only; rows and columns can hold many
      if (shelf === "color") return commit(state, { ...spec, color: pill });

      const current = spec[shelf];
      if (current.some((p) => p.field === field.name)) return state;
      return commit(state, { ...spec, [shelf]: [...current, pill] });
    }),

  removePill: (shelf, name) =>
    set((state) => {
      const spec = selectSpec(state);
      if (shelf === "color") return commit(state, { ...spec, color: null });
      return commit(state, {
        ...spec,
        [shelf]: spec[shelf].filter((p) => p.field !== name),
      });
    }),

  updatePill: (shelf, name, patch) =>
    set((state) => {
      const spec = selectSpec(state);
      const apply = (p: Pill) => (p.field === name ? { ...p, ...patch } : p);
      if (shelf === "color") {
        return commit(state, { ...spec, color: spec.color && apply(spec.color) });
      }
      return commit(state, { ...spec, [shelf]: spec[shelf].map(apply) });
    }),

  // A new filter starts with every value included, and opens its checklist
  addFilter: (field, allValues) =>
    set((state) => {
      const spec = selectSpec(state);
      if (spec.filters.some((f) => f.field === field)) {
        return { openFilter: field };
      }
      return {
        ...commit(state, {
          ...spec,
          filters: [...spec.filters, { field, include: allValues }],
        }),
        openFilter: field,
      };
    }),

  setFilter: (field, include) =>
    set((state) => {
      const spec = selectSpec(state);
      return commit(state, {
        ...spec,
        filters: spec.filters.map((f) => (f.field === field ? { field, include } : f)),
      });
    }),

  removeFilter: (field) =>
    set((state) => {
      const spec = selectSpec(state);
      return {
        ...commit(state, { ...spec, filters: spec.filters.filter((f) => f.field !== field) }),
        openFilter: state.openFilter === field ? null : state.openFilter,
      };
    }),

  setOpenFilter: (field) => set({ openFilter: field }),

  setSpec: (spec) => set((state) => commit(state, spec)),

  setMark: (mark) => set((state) => commit(state, { ...selectSpec(state), mark })),

  setMarkStyle: (patch, key) =>
    set((state) => commit(state, { ...selectSpec(state), ...patch }, key ?? null)),

  swapShelves: () =>
    set((state) => {
      const spec = selectSpec(state);
      return commit(state, { ...spec, columns: spec.rows, rows: spec.columns });
    }),

  clearSheet: () => set((state) => ({ ...commit(state, emptySpec()), openFilter: null })),

  undo: () =>
    set((state) => {
      const entry = state.past[state.past.length - 1];
      if (!entry) return state;
      return {
        sheets: entry.before.sheets,
        activeSheetId: entry.before.activeSheetId,
        past: state.past.slice(0, -1),
        future: [entry, ...state.future],
        openFilter: null,
        lastEdit: null,
        status: null,
      };
    }),

  redo: () =>
    set((state) => {
      const [entry, ...rest] = state.future;
      if (!entry) return state;
      return {
        sheets: entry.after.sheets,
        activeSheetId: entry.after.activeSheetId,
        past: [...state.past, entry],
        future: rest,
        openFilter: null,
        lastEdit: null,
        status: null,
      };
    }),

  toggleShowMe: () => set((state) => ({ showMeOpen: !state.showMeOpen })),

  setStatus: (status) => set({ status }),

  // "Sheet N" with the lowest unused N, added at the end and opened
  addSheet: () =>
    set((state) => {
      const taken = new Set(state.sheets.map((sheet) => sheet.name));
      let n = 1;
      while (taken.has(`Sheet ${n}`)) n += 1;
      const sheet = newSheet(`Sheet ${n}`);
      return { ...commitSheets(state, [...state.sheets, sheet], sheet.id), openFilter: null };
    }),

  // A copy right after the original, named "<name> (2)", "(3)"… and opened
  duplicateSheet: (id) =>
    set((state) => {
      const index = state.sheets.findIndex((sheet) => sheet.id === id);
      if (index === -1) return state;
      const original = state.sheets[index];

      const base = original.name.replace(/ \(\d+\)$/, "");
      const taken = new Set(state.sheets.map((sheet) => sheet.name));
      let n = 2;
      while (taken.has(`${base} (${n})`)) n += 1;
      const copy = { ...newSheet(`${base} (${n})`), spec: original.spec };

      const sheets = [...state.sheets];
      sheets.splice(index + 1, 0, copy);
      return { ...commitSheets(state, sheets, copy.id), openFilter: null };
    }),

  renameSheet: (id, name) => {
    const state = get();
    const trimmed = name.trim();
    const sheet = state.sheets.find((s) => s.id === id);
    if (!sheet || trimmed === "") return false;
    if (trimmed === sheet.name) return true;

    // Names are unique, ignoring case, so "sales" and "Sales" can't sit side by side
    const clash = state.sheets.some(
      (s) => s.id !== id && s.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (clash) return false;

    const sheets = state.sheets.map((s) => (s.id === id ? { ...s, name: trimmed } : s));
    set(commitSheets(state, sheets, state.activeSheetId));
    return true;
  },

  // The last sheet stays. Deleting the open sheet opens its left neighbour (or the new first).
  deleteSheet: (id) =>
    set((state) => {
      const index = state.sheets.findIndex((sheet) => sheet.id === id);
      if (index === -1 || state.sheets.length === 1) return state;

      const sheets = state.sheets.filter((sheet) => sheet.id !== id);
      let activeSheetId = state.activeSheetId;
      if (id === state.activeSheetId) activeSheetId = sheets[Math.max(0, index - 1)].id;
      return { ...commitSheets(state, sheets, activeSheetId), openFilter: null, status: null };
    }),

  // Moving between sheets isn't an undo step, as in Tableau
  setActiveSheet: (id) =>
    set((state) => {
      if (id === state.activeSheetId) return state;
      if (!state.sheets.some((sheet) => sheet.id === id)) return state;
      return { activeSheetId: id, openFilter: null, lastEdit: null, status: null };
    }),
}));
