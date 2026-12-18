import { create } from "zustand";
import type { Dataset, Field, FieldFormat } from "@/lib/types";
import { defaultRole } from "@/lib/data/convert";
import type { SavedWorkbook } from "@/lib/persist/saved";
import {
  type DataSource,
  type FieldRef,
  type RelationshipDraft,
  viewChanges,
  viewNameOf,
} from "@/lib/dataSource";
import {
  changeField,
  type Opened,
  relateTable,
  removeTable,
  renameColumn,
  placeTable,
  unrelateTable,
} from "@/lib/duckdb/load";
import {
  emptySpec,
  grainOf,
  isDateDimension,
  newDashboard,
  newRowId,
  continueIdsAfter,
  newSheet,
  pillsOn,
  sheetIdsOf,
  type Dashboard,
  type DashboardRow,
  type DateGrain,
  type Filter,
  type DropTarget,
  type MarkType,
  type Pill,
  type Sheet,
  type ShelfId,
  type ViewSpec,
} from "@/lib/spec";

export type { ShelfId } from "@/lib/spec";

export type PillPatch = Partial<Pick<Pill, "agg" | "grain" | "sort" | "continuous">>;
export type PillSpot = { shelf: ShelfId; index: number };

// What the status bar shows about the current view
export type ViewStatus = { marks: number; detail: string; total: string };

const HISTORY_LIMIT = 50;

// The whole workbook at one moment: every sheet and dashboard, and what was on screen
type Snapshot = {
  sheets: Sheet[];
  dashboards: Dashboard[];
  activeSheetId: string;
  activeDashboardId: string | null; // null: the active sheet is on screen
};

// One undo step. Undo restores `before`, redo restores `after`, so each lands on the
// sheet that was open at that moment (a change made on Sheet 2 undoes on Sheet 2).
type HistoryEntry = { before: Snapshot; after: Snapshot };

type State = {
  // One per opened workbook: autosave keys its saved tables and files by it
  workbookId: string;
  // What lib/duckdb/load.ts last returned: the tables, and the view the charts read
  dataSource: DataSource | null;
  dataset: Dataset | null;
  // Display formats set on the Data Source page, by field name; a field without one shows as before
  fieldFormats: Record<string, FieldFormat>;
  sheets: Sheet[]; // in tab order
  dashboards: Dashboard[]; // in tab order, after the sheets
  activeSheetId: string; // the last sheet opened
  activeDashboardId: string | null; // the dashboard on screen; null when a sheet is
  past: HistoryEntry[]; // undo stack, whole workbook
  future: HistoryEntry[]; // redo stack
  openFilter: string | null; // field whose filter checklist is open
  showMeOpen: boolean;
  status: ViewStatus | null;
  lastEdit: string | null; // key of the last coalescing edit

  // A file opened from the start page (or another Excel sheet) starts a fresh workbook
  openDataSource: (opened: Opened) => void;
  // A table added to the data source; no field changes, so sheets and undo stay as they are
  // The autosaved workbook, back as it was; undo starts empty
  restoreWorkbook: (saved: SavedWorkbook, opened: Opened) => void;
  addTable: (opened: Opened) => void;
  // Its fields leave every sheet. Throws for the main table while other tables remain.
  removeTable: (id: string) => Promise<void>;
  // Relating adds the table's fields; changing or removing a relationship can rename or drop them
  relateTable: (relationship: RelationshipDraft) => Promise<void>;
  unrelateTable: (tableId: string) => Promise<void>;
  placeTable: (tableId: string, parentId: string) => Promise<void>;
  setFieldFormat: (name: string, format: FieldFormat | null) => void;
  // Fields are edited as their own table names them (the Data Source page shows one table at a time)
  updateField: (ref: FieldRef, patch: Partial<Pick<Field, "type" | "role">>) => Promise<void>;
  // Renames the column and every use of it on every sheet; throws on an empty or taken name
  renameField: (ref: FieldRef, next: string) => Promise<void>;
  addPill: (shelf: ShelfId, field: Field) => void;
  // Pills on Rows and Columns are found by position: a date can sit there twice (YEAR, QUARTER)
  removePill: (shelf: ShelfId, index: number) => void;
  updatePill: (shelf: ShelfId, index: number, patch: PillPatch) => void;
  // Drag a pill to another place: its settings travel with it. `to.index` counts the pills
  // before the drop point, read while the pill was still in place.
  movePill: (from: PillSpot, to: PillSpot) => void;
  // A field has one filter. Adding one that exists just opens its card.
  addFilter: (filter: Filter) => void;
  // key: repeated edits with the same key (typing a number) make one undo step
  replaceFilter: (filter: Filter, key?: string) => void;
  removeFilter: (field: string) => void;
  setOpenFilter: (field: string | null) => void;
  setSpec: (spec: ViewSpec) => void; // replace the whole view (Show Me)
  setMark: (mark: MarkType) => void;
  setAggregate: (aggregate: boolean) => void; // Aggregate Measures on or off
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
  moveSheet: (id: string, toIndex: number) => void;
  // Only sheets on a dashboard can be hidden: they stay reachable through it
  setSheetsHidden: (ids: string[], hidden: boolean) => void;
  setActiveSheet: (id: string) => void;

  // Dashboards. All but setActiveDashboard are undoable.
  addDashboard: () => void;
  renameDashboard: (id: string, name: string) => boolean; // false: blank or taken
  deleteDashboard: (id: string) => void;
  moveDashboard: (id: string, toIndex: number) => void;
  setActiveDashboard: (id: string) => void;
  // newRowHeight: used when the target makes a new row (short for a card, tall for a chart)
  addToDashboard: (
    dashboardId: string,
    sheetId: string,
    target: DropTarget,
    newRowHeight: number,
  ) => void;
  moveTile: (dashboardId: string, sheetId: string, target: DropTarget) => void;
  removeFromDashboard: (dashboardId: string, sheetId: string) => void;
  resizeRow: (dashboardId: string, rowId: string, height: number, widths: number[]) => void;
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

function snapshotOf(state: Snapshot): Snapshot {
  return {
    sheets: state.sheets,
    dashboards: state.dashboards,
    activeSheetId: state.activeSheetId,
    activeDashboardId: state.activeDashboardId,
  };
}

// Every workbook change goes through here so it can be undone. `changes` names only what changed.
function commitWorkbook(state: State, changes: Partial<Snapshot>) {
  const before = snapshotOf(state);
  const after: Snapshot = { ...before, ...changes };
  const entry: HistoryEntry = { before, after };
  return {
    ...after,
    past: [...state.past, entry].slice(-HISTORY_LIMIT),
    future: [],
    lastEdit: null,
  };
}

// Sheet and dashboard names share one namespace, ignoring case, as in Tableau
function nameTaken(state: State, name: string, exceptId: string) {
  const lower = name.toLowerCase();
  const sheetClash = state.sheets.some((s) => s.id !== exceptId && s.name.toLowerCase() === lower);
  const dashboardClash = state.dashboards.some(
    (d) => d.id !== exceptId && d.name.toLowerCase() === lower,
  );
  return sheetClash || dashboardClash;
}

const MIN_ROW_HEIGHT = 100; // a card's number and caption still fit

// A hidden sheet that is on no dashboard any more would be unreachable: unhide it, as Tableau does
function unhideStranded(sheets: Sheet[], dashboards: Dashboard[]): Sheet[] {
  const onDashboards = new Set(dashboards.flatMap((d) => sheetIdsOf(d)));
  return sheets.map((sheet) => {
    if (!sheet.hidden || onDashboards.has(sheet.id)) return sheet;
    return { ...sheet, hidden: false };
  });
}

// Takes a sheet's tile out of the rows. Its row-mates widen in proportion; an emptied row goes.
function withoutTile(rows: DashboardRow[], sheetId: string): DashboardRow[] {
  const result: DashboardRow[] = [];
  for (const row of rows) {
    const kept = row.tiles.filter((t) => t.sheetId !== sheetId);
    if (kept.length === row.tiles.length) {
      result.push(row);
      continue;
    }
    if (kept.length === 0) continue;
    const total = kept.reduce((sum, t) => sum + t.width, 0);
    result.push({ ...row, tiles: kept.map((t) => ({ ...t, width: t.width / total })) });
  }
  return result;
}

// Puts a sheet's tile in at the target. Beside: it takes 1/n of the row, the others shrink in
// proportion. Returns null when the target row doesn't exist.
function withTile(
  rows: DashboardRow[],
  sheetId: string,
  target: DropTarget,
  newRowHeight: number,
): DashboardRow[] | null {
  if (target.kind === "newRow") {
    const row: DashboardRow = {
      id: newRowId(),
      height: newRowHeight,
      tiles: [{ sheetId, width: 1 }],
    };
    const index = Math.min(Math.max(target.index, 0), rows.length);
    return [...rows.slice(0, index), row, ...rows.slice(index)];
  }

  const row = rows.find((r) => r.id === target.rowId);
  if (!row) return null;
  const share = 1 / (row.tiles.length + 1);
  const tiles = row.tiles.map((t) => ({ ...t, width: t.width * (1 - share) }));
  const index = Math.min(Math.max(target.index, 0), tiles.length);
  tiles.splice(index, 0, { sheetId, width: share });
  return rows.map((r) => (r.id === row.id ? { ...r, tiles } : r));
}

// "<prefix> N" with the lowest N not used by any sheet or dashboard
function nextName(state: State, prefix: string) {
  let n = 1;
  while (nameTaken(state, `${prefix} ${n}`, "")) n += 1;
  return `${prefix} ${n}`;
}

// A view change: the new spec replaces the active sheet's.
// A key repeated back to back (e.g. dragging the opacity slider) replaces, not stacks.
function commit(state: State, spec: ViewSpec, key: string | null = null) {
  const sheets = state.sheets.map((sheet) =>
    sheet.id === state.activeSheetId ? { ...sheet, spec } : sheet,
  );
  const last = state.past[state.past.length - 1];
  if (key && key === state.lastEdit && last) {
    // Same continuous edit: stretch the last undo step to the new end state
    const stretched: HistoryEntry = {
      before: last.before,
      after: { ...snapshotOf(state), sheets },
    };
    return { sheets, past: [...state.past.slice(0, -1), stretched], future: [], lastEdit: key };
  }
  return { ...commitWorkbook(state, { sheets }), lastEdit: key };
}

// Apply fn to every pill on every shelf
function mapPills(spec: ViewSpec, fn: (p: Pill) => Pill): ViewSpec {
  return {
    ...spec,
    columns: spec.columns.map(fn),
    rows: spec.rows.map(fn),
    color: spec.color && fn(spec.color),
    label: spec.label && fn(spec.label),
    size: spec.size && fn(spec.size),
    detail: spec.detail.map(fn),
    tooltip: spec.tooltip.map(fn),
  };
}

// Follows renamed fields onto every shelf, filter and Top N ranking, and takes gone ones off.
// One pass with nameOf, so a swap (Region → Zone, "Region (Facilities)" → Region) can't collide.
function withFieldChanges(
  spec: ViewSpec,
  nameOf: (name: string) => string,
  gone: Set<string>,
): ViewSpec {
  const fix = (pill: Pill): Pill => ({ ...pill, field: nameOf(pill.field) });
  const fixAll = (pills: Pill[]) => pills.filter((p) => !gone.has(p.field)).map(fix);
  const fixOne = (pill: Pill | null) => {
    if (!pill || gone.has(pill.field)) return null;
    return fix(pill);
  };

  const filters: Filter[] = [];
  for (const filter of spec.filters) {
    if (gone.has(filter.field)) continue;
    const next = { ...filter, field: nameOf(filter.field) };
    if (next.kind === "values" && next.top) {
      if (gone.has(next.top.by)) delete next.top;
      else next.top = { ...next.top, by: nameOf(next.top.by) };
    }
    filters.push(next);
  }

  return {
    ...spec,
    columns: fixAll(spec.columns),
    rows: fixAll(spec.rows),
    color: fixOne(spec.color),
    label: fixOne(spec.label),
    size: fixOne(spec.size),
    detail: fixAll(spec.detail),
    tooltip: fixAll(spec.tooltip),
    filters,
  };
}

// Names of the sheets that use any of these fields, to warn before they're taken away
export function sheetsUsingFields(sheets: Sheet[], fields: Set<string>): string[] {
  const names: string[] = [];
  for (const sheet of sheets) {
    const spec = sheet.spec;
    const pills = [...spec.columns, ...spec.rows, ...spec.detail, ...spec.tooltip];
    for (const pill of [spec.color, spec.label, spec.size]) if (pill) pills.push(pill);
    const usesPill = pills.some((p) => fields.has(p.field));
    const usesFilter = spec.filters.some((f) => {
      if (fields.has(f.field)) return true;
      return f.kind === "values" && f.top !== undefined && fields.has(f.top.by);
    });
    if (usesPill || usesFilter) names.push(sheet.name);
  }
  return names;
}

// A data source change may rename or drop view fields; sheets, formats and the open filter follow.
// Undo snapshots would still name the old fields, so history resets when any field moved.
function applySourceChange(state: State, opened: Opened): Partial<State> {
  const base = { dataSource: opened.source, dataset: opened.dataset };
  if (!state.dataSource) return base;
  const { renamed, gone } = viewChanges(state.dataSource, opened.source);
  if (renamed.size === 0 && gone.size === 0) return base;

  const nameOf = (name: string) => renamed.get(name) ?? name;
  const sheets = state.sheets.map((sheet) => ({
    ...sheet,
    spec: withFieldChanges(sheet.spec, nameOf, gone),
  }));
  const fieldFormats: Record<string, FieldFormat> = {};
  for (const [name, format] of Object.entries(state.fieldFormats)) {
    if (!gone.has(name)) fieldFormats[nameOf(name)] = format;
  }
  let openFilter = state.openFilter;
  if (openFilter && gone.has(openFilter)) openFilter = null;
  if (openFilter) openFilter = nameOf(openFilter);

  return { ...base, sheets, fieldFormats, openFilter, past: [], future: [] };
}

function withoutPill(spec: ViewSpec, shelf: ShelfId, index: number): ViewSpec {
  if (shelf === "color") return { ...spec, color: null };
  if (shelf === "label") return { ...spec, label: null };
  if (shelf === "size") return { ...spec, size: null };
  return { ...spec, [shelf]: spec[shelf].filter((_, i) => i !== index) };
}

// Drop pill settings that no longer fit the field's type and role
function fitPill(pill: Pill, field: Field): Pill {
  const next = { ...pill };
  if (field.role !== "measure") delete next.agg;
  if (!isDateDimension(field)) delete next.grain;
  if (field.role !== "dimension") delete next.sort;
  return next;
}

// The level a second copy of a date drills to; null when there's nothing finer
const FINER_GRAIN: Record<DateGrain, DateGrain | null> = {
  year: "quarter-part",
  "quarter-part": "month-part",
  "month-part": "day-part",
  "day-part": null,
  "week-part": "weekday-part",
  "weekday-part": null,
  quarter: "month",
  month: "day",
  week: "day",
  day: null,
};

export function newPill(field: Field): Pill {
  const pill: Pill = { field: field.name };
  if (field.role === "measure") pill.agg = "sum";
  if (isDateDimension(field)) pill.grain = "month";
  return pill;
}

const firstSheet = newSheet("Sheet 1");

export const useWorkspace = create<State>((set, get) => ({
  workbookId: "",
  dataSource: null,
  dataset: null,
  fieldFormats: {},
  sheets: [firstSheet],
  dashboards: [],
  activeSheetId: firstSheet.id,
  activeDashboardId: null,
  past: [],
  future: [],
  openFilter: null,
  showMeOpen: true,
  status: null,
  lastEdit: null,

  // A new data source starts a fresh workbook with one empty sheet
  openDataSource: (opened) => {
    const sheet = newSheet("Sheet 1");
    set({
      // Not crypto.randomUUID: missing on plain-http LAN addresses. Only needs to differ per open.
      workbookId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
      dataSource: opened.source,
      dataset: opened.dataset,
      fieldFormats: {},
      sheets: [sheet],
      dashboards: [],
      activeSheetId: sheet.id,
      activeDashboardId: null,
      past: [],
      future: [],
      openFilter: null,
      status: null,
      lastEdit: null,
    });
  },

  restoreWorkbook: (saved, opened) => {
    continueIdsAfter(saved.sheets, saved.dashboards);
    set({
      workbookId: saved.id,
      dataSource: opened.source,
      dataset: opened.dataset,
      fieldFormats: saved.fieldFormats,
      sheets: saved.sheets,
      dashboards: saved.dashboards,
      activeSheetId: saved.activeSheetId,
      activeDashboardId: saved.activeDashboardId,
      past: [],
      future: [],
      openFilter: null,
      status: null,
      lastEdit: null,
    });
  },

  addTable: (opened) => set({ dataSource: opened.source, dataset: opened.dataset }),

  removeTable: async (id) => {
    const opened = await removeTable(id);
    set((state) => applySourceChange(state, opened));
  },

  relateTable: async (relationship) => {
    const opened = await relateTable(relationship);
    set((state) => applySourceChange(state, opened));
  },

  unrelateTable: async (tableId) => {
    const opened = await unrelateTable(tableId);
    set((state) => applySourceChange(state, opened));
  },

  // Only where the card sits: no field changes, so nothing else to update
  placeTable: async (tableId, parentId) => {
    const opened = await placeTable(tableId, parentId);
    set({ dataSource: opened.source });
  },

  // Changing a field's type or role isn't undoable (it rewrites the data); history resets
  // A type change rewrites the column in DuckDB first; the store changes only once that worked
  updateField: async (ref, patch) => {
    const source = get().dataSource;
    const table = source?.tables.find((t) => t.id === ref.tableId);
    const current = table?.fields.find((f) => f.name === ref.column);
    if (!source || !current) return;
    // Sheets, formats and filters know the field by its chart name; a field charts can't use has none
    const name = viewNameOf(source, ref);

    const type = patch.type ?? current.type;
    const role = patch.role ?? (patch.type ? defaultRole(patch.type) : current.role);
    // Changes in load.ts run one at a time, so what it returns already includes earlier ones
    const opened = await changeField(ref, { type, role });
    if (name === null) {
      set({ dataSource: opened.source, dataset: opened.dataset });
      return;
    }
    const updated = opened.dataset.fields.find((f) => f.name === name);
    if (!updated) return;

    set((state) => {
      // A number format means nothing on text, nor a date format on a number: a new type drops it
      const fieldFormats = { ...state.fieldFormats };
      if (type !== current.type) delete fieldFormats[name];

      // Every sheet uses this field the same way, so fix its pills and filters on all of them
      const dropFilter = role !== current.role || type !== current.type;
      const sheets = state.sheets.map((sheet) => {
        const spec = mapPills(sheet.spec, (p) => (p.field === name ? fitPill(p, updated) : p));
        // A new role changes the kind of filter, and a new type changes the values
        if (dropFilter) spec.filters = spec.filters.filter((f) => f.field !== name);
        return { ...sheet, spec };
      });

      return {
        dataSource: opened.source,
        dataset: opened.dataset,
        sheets,
        fieldFormats,
        past: [],
        future: [],
      };
    });
  },

  // Like a type change, a rename rewrites the table, so undo can't reverse it: history resets
  renameField: async (ref, next) => {
    const to = next.trim();
    if (!get().dataSource || to === ref.column) return;
    if (to === "") throw new Error("A field needs a name.");

    // load.ts refuses a name the table already has. Other tables may have it: the chart name
    // becomes "<name> (<table>)", and freeing "Region" turns "Region (Facilities)" back into it.
    const opened = await renameColumn(ref, to);
    set((state) => applySourceChange(state, opened));
  },

  // Changes no data and no sheet, so it isn't an undo step
  setFieldFormat: (name, format) =>
    set((state) => {
      const fieldFormats = { ...state.fieldFormats };
      if (format) fieldFormats[name] = format;
      else delete fieldFormats[name];
      return { fieldFormats };
    }),

  addPill: (shelf, field) =>
    set((state) => {
      const spec = selectSpec(state);
      const pill = newPill(field);
      // Color, Label and Size hold one field only; rows, columns and Detail can hold many
      if (shelf === "color") return commit(state, { ...spec, color: pill });
      if (shelf === "label") return commit(state, { ...spec, label: pill });
      if (shelf === "size") return commit(state, { ...spec, size: pill });

      // A field goes on a shelf once, except a date: its second copy drills one level finer
      const current = spec[shelf];
      const copies = current.filter((p) => p.field === field.name);
      if (copies.length === 0) return commit(state, { ...spec, [shelf]: [...current, pill] });
      if (!isDateDimension(field)) return state;
      const finer = FINER_GRAIN[grainOf(copies[copies.length - 1])];
      if (!finer) return state;
      return commit(state, { ...spec, [shelf]: [...current, { ...pill, grain: finer }] });
    }),

  removePill: (shelf, index) =>
    set((state) => commit(state, withoutPill(selectSpec(state), shelf, index))),

  movePill: (from, to) =>
    set((state) => {
      const spec = selectSpec(state);
      const pill = pillsOn(spec, from.shelf)[from.index];
      if (!pill) return state;
      const next = withoutPill(spec, from.shelf, from.index);
      if (to.shelf === "color") return commit(state, { ...next, color: pill });
      if (to.shelf === "label") return commit(state, { ...next, label: pill });
      if (to.shelf === "size") return commit(state, { ...next, size: pill });

      let index = to.index;
      if (to.shelf === from.shelf) {
        if (index === from.index || index === from.index + 1) return state; // dropped where it was
        if (index > from.index) index -= 1;
      }
      const list = next[to.shelf];
      // A field sits on a shelf once; only a date may be there twice (YEAR, QUARTER)
      const isCopy = list.some((p) => p.field === pill.field);
      if (isCopy && to.shelf !== from.shelf && pill.grain === undefined) return state;
      const pills = [...list.slice(0, index), pill, ...list.slice(index)];
      return commit(state, { ...next, [to.shelf]: pills });
    }),

  updatePill: (shelf, index, patch) =>
    set((state) => {
      const spec = selectSpec(state);
      if (shelf === "color") {
        return commit(state, { ...spec, color: spec.color && { ...spec.color, ...patch } });
      }
      if (shelf === "label") {
        return commit(state, { ...spec, label: spec.label && { ...spec.label, ...patch } });
      }
      if (shelf === "size") {
        return commit(state, { ...spec, size: spec.size && { ...spec.size, ...patch } });
      }
      const pills = spec[shelf].map((p, i) => (i === index ? { ...p, ...patch } : p));
      return commit(state, { ...spec, [shelf]: pills });
    }),

  addFilter: (filter) =>
    set((state) => {
      const spec = selectSpec(state);
      if (spec.filters.some((f) => f.field === filter.field)) {
        return { openFilter: filter.field };
      }
      return {
        ...commit(state, { ...spec, filters: [...spec.filters, filter] }),
        openFilter: filter.field,
      };
    }),

  replaceFilter: (filter, key) =>
    set((state) => {
      const spec = selectSpec(state);
      const filters = spec.filters.map((f) => (f.field === filter.field ? filter : f));
      return commit(state, { ...spec, filters }, key ?? null);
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

  setAggregate: (aggregate) => set((state) => commit(state, { ...selectSpec(state), aggregate })),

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
        ...entry.before,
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
        ...entry.after,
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
      const sheet = newSheet(nextName(state, "Sheet"));
      return {
        ...commitWorkbook(state, {
          sheets: [...state.sheets, sheet],
          activeSheetId: sheet.id,
          activeDashboardId: null,
        }),
        openFilter: null,
      };
    }),

  // A copy right after the original, named "<name> (2)", "(3)"… and opened
  duplicateSheet: (id) =>
    set((state) => {
      const index = state.sheets.findIndex((sheet) => sheet.id === id);
      if (index === -1) return state;
      const original = state.sheets[index];

      const base = original.name.replace(/ \(\d+\)$/, "");
      let n = 2;
      while (nameTaken(state, `${base} (${n})`, "")) n += 1;
      const copy = { ...newSheet(`${base} (${n})`), spec: original.spec };

      const sheets = [...state.sheets];
      sheets.splice(index + 1, 0, copy);
      return {
        ...commitWorkbook(state, { sheets, activeSheetId: copy.id, activeDashboardId: null }),
        openFilter: null,
      };
    }),

  renameSheet: (id, name) => {
    const state = get();
    const trimmed = name.trim();
    const sheet = state.sheets.find((s) => s.id === id);
    if (!sheet || trimmed === "") return false;
    if (trimmed === sheet.name) return true;

    if (nameTaken(state, trimmed, id)) return false;

    const sheets = state.sheets.map((s) => (s.id === id ? { ...s, name: trimmed } : s));
    set(commitWorkbook(state, { sheets }));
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
      // A deleted sheet leaves every dashboard in the same undo step
      const dashboards = state.dashboards.map((d) => ({ ...d, rows: withoutTile(d.rows, id) }));
      return {
        ...commitWorkbook(state, { sheets, dashboards, activeSheetId }),
        openFilter: null,
        status: null,
      };
    }),

  moveSheet: (id, toIndex) =>
    set((state) => {
      const from = state.sheets.findIndex((sheet) => sheet.id === id);
      if (from === -1 || from === toIndex) return state;
      const sheets = [...state.sheets];
      const [moved] = sheets.splice(from, 1);
      sheets.splice(toIndex, 0, moved);
      return commitWorkbook(state, { sheets });
    }),

  setSheetsHidden: (ids, hidden) =>
    set((state) => {
      const onDashboards = new Set(state.dashboards.flatMap((d) => sheetIdsOf(d)));
      const targets = ids.filter((id) => !hidden || onDashboards.has(id));
      if (targets.length === 0) return state;
      const sheets = state.sheets.map((s) => (targets.includes(s.id) ? { ...s, hidden } : s));

      // Hiding the sheet on screen opens a dashboard that shows it, so a tab stays selected
      let activeDashboardId = state.activeDashboardId;
      const hidesOpenSheet =
        hidden && activeDashboardId === null && targets.includes(state.activeSheetId);
      if (hidesOpenSheet) {
        const showing = state.dashboards.find((d) => sheetIdsOf(d).includes(state.activeSheetId));
        if (showing) activeDashboardId = showing.id;
      }
      return commitWorkbook(state, { sheets, activeDashboardId });
    }),

  // Moving between sheets isn't an undo step, as in Tableau. Opening a sheet leaves any dashboard.
  setActiveSheet: (id) =>
    set((state) => {
      if (id === state.activeSheetId && state.activeDashboardId === null) return state;
      if (!state.sheets.some((sheet) => sheet.id === id)) return state;
      return {
        activeSheetId: id,
        activeDashboardId: null,
        openFilter: null,
        lastEdit: null,
        status: null,
      };
    }),

  addDashboard: () =>
    set((state) => {
      const dashboard = newDashboard(nextName(state, "Dashboard"));
      return {
        ...commitWorkbook(state, {
          dashboards: [...state.dashboards, dashboard],
          activeDashboardId: dashboard.id,
        }),
        openFilter: null,
        status: null,
      };
    }),

  renameDashboard: (id, name) => {
    const state = get();
    const trimmed = name.trim();
    const dashboard = state.dashboards.find((d) => d.id === id);
    if (!dashboard || trimmed === "") return false;
    if (trimmed === dashboard.name) return true;
    if (nameTaken(state, trimmed, id)) return false;

    const dashboards = state.dashboards.map((d) => (d.id === id ? { ...d, name: trimmed } : d));
    set(commitWorkbook(state, { dashboards }));
    return true;
  },

  // Deleting the open dashboard shows the last sheet opened
  deleteDashboard: (id) =>
    set((state) => {
      if (!state.dashboards.some((d) => d.id === id)) return state;
      const dashboards = state.dashboards.filter((d) => d.id !== id);
      const sheets = unhideStranded(state.sheets, dashboards);
      let activeDashboardId = state.activeDashboardId;
      if (id === activeDashboardId) activeDashboardId = null;
      return commitWorkbook(state, { sheets, dashboards, activeDashboardId });
    }),

  moveDashboard: (id, toIndex) =>
    set((state) => {
      const from = state.dashboards.findIndex((d) => d.id === id);
      if (from === -1 || from === toIndex) return state;
      const dashboards = [...state.dashboards];
      const [moved] = dashboards.splice(from, 1);
      dashboards.splice(toIndex, 0, moved);
      return commitWorkbook(state, { dashboards });
    }),

  setActiveDashboard: (id) =>
    set((state) => {
      if (id === state.activeDashboardId) return state;
      if (!state.dashboards.some((d) => d.id === id)) return state;
      return { activeDashboardId: id, openFilter: null, lastEdit: null, status: null };
    }),

  // Refused for a missing sheet or a sheet already on this dashboard
  addToDashboard: (dashboardId, sheetId, target, newRowHeight) =>
    set((state) => {
      const dashboard = state.dashboards.find((d) => d.id === dashboardId);
      if (!dashboard) return state;
      if (!state.sheets.some((sheet) => sheet.id === sheetId)) return state;
      if (sheetIdsOf(dashboard).includes(sheetId)) return state;

      const rows = withTile(dashboard.rows, sheetId, target, newRowHeight);
      if (!rows) return state;
      const dashboards = state.dashboards.map((d) => (d.id === dashboardId ? { ...d, rows } : d));
      return commitWorkbook(state, { dashboards, activeDashboardId: dashboardId });
    }),

  moveTile: (dashboardId, sheetId, target) =>
    set((state) => {
      const dashboard = state.dashboards.find((d) => d.id === dashboardId);
      if (!dashboard) return state;
      const fromRow = dashboard.rows.find((row) => row.tiles.some((t) => t.sheetId === sheetId));
      if (!fromRow) return state;

      // Indexes in the target were read before the tile left; moving right within a row shifts by one
      let adjusted = target;
      if (target.kind === "beside" && target.rowId === fromRow.id) {
        const from = fromRow.tiles.findIndex((t) => t.sheetId === sheetId);
        if (target.index === from || target.index === from + 1) return state; // dropped where it is
        if (target.index > from) adjusted = { ...target, index: target.index - 1 };
      }
      if (target.kind === "newRow" && fromRow.tiles.length === 1) {
        const from = dashboard.rows.findIndex((row) => row.id === fromRow.id);
        if (target.index === from || target.index === from + 1) return state;
        if (target.index > from) adjusted = { ...target, index: target.index - 1 };
      }

      const rows = withTile(
        withoutTile(dashboard.rows, sheetId),
        sheetId,
        adjusted,
        fromRow.height,
      );
      if (!rows) return state;
      const dashboards = state.dashboards.map((d) => (d.id === dashboardId ? { ...d, rows } : d));
      return commitWorkbook(state, { dashboards, activeDashboardId: dashboardId });
    }),

  removeFromDashboard: (dashboardId, sheetId) =>
    set((state) => {
      const dashboard = state.dashboards.find((d) => d.id === dashboardId);
      if (!dashboard || !sheetIdsOf(dashboard).includes(sheetId)) return state;

      const rows = withoutTile(dashboard.rows, sheetId);
      const dashboards = state.dashboards.map((d) => (d.id === dashboardId ? { ...d, rows } : d));
      const sheets = unhideStranded(state.sheets, dashboards);
      return commitWorkbook(state, { sheets, dashboards, activeDashboardId: dashboardId });
    }),

  // Height and widths together, one call per finished drag, so any resize is one undo step
  // (a divider changes widths, the row handle the height, a tile's corner both)
  resizeRow: (dashboardId, rowId, height, widths) =>
    set((state) => {
      const dashboard = state.dashboards.find((d) => d.id === dashboardId);
      const row = dashboard?.rows.find((r) => r.id === rowId);
      if (!dashboard || !row || widths.length !== row.tiles.length) return state;
      if (widths.some((w) => !(w > 0))) return state;

      const total = widths.reduce((sum, w) => sum + w, 0);
      const tiles = row.tiles.map((t, i) => ({ ...t, width: widths[i] / total }));
      const clamped = Math.round(Math.max(height, MIN_ROW_HEIGHT));
      const rows = dashboard.rows.map((r) =>
        r.id === rowId ? { ...r, height: clamped, tiles } : r,
      );
      const dashboards = state.dashboards.map((d) => (d.id === dashboardId ? { ...d, rows } : d));
      return commitWorkbook(state, { dashboards, activeDashboardId: dashboardId });
    }),
}));
