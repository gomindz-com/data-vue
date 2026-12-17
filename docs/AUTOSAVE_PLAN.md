# Autosave to the browser

A refresh, a closed tab or a crash currently loses the whole workbook. The tables live in DuckDB's memory, and the sheets, dashboards and canvas live in the Zustand store. Autosave writes all of it to the browser's IndexedDB as the user works. Opening /workbook again, or clicking "Continue" on the start page, brings it back where it was left.

No backend is involved. Saving to an account, opening on another device and sharing come with sign-in (brief, weeks 10 to 12). The saved workbook shape defined here is the one that backend will store later.

Built in 4 steps. Stop after every step for review, and do not batch steps.

## Agreed decisions (do not relitigate)

- **One saved workbook per browser.** Opening a new file or sample replaces it. There is no "recent workbooks" list.
- **Refreshing /workbook restores it automatically**, with the start page's progress bar. The start page shows a "Continue <name>" card with a Discard button whenever a save exists.
- **Undo history is not saved.** A restored workbook starts with an empty undo stack, as Tableau does on reopen.
- **The original files in Sources are saved too**, so their unused sheets can still be dragged onto the canvas after a refresh. This costs storage equal to the files' size.
- **Tables are saved as Parquet**, exported from DuckDB, not by replaying the original files. A table rewritten by a rename or type change is saved as it is now.
- **IndexedDB, not OPFS.** It stores Blobs in every browser we support, Safari included. A DuckDB OPFS database file holds an exclusive lock, so a second tab would fail.
- **No new package.** The IndexedDB wrapper is about 40 lines in lib/persist/.
- **The app asks the browser to keep the data** (`navigator.storage.persist()`) on the first save. Safari otherwise evicts script storage after 7 days without a visit.
- **Last change wins across tabs.** Each opened workbook gets an id. Its tables are keyed by that id, and the workbook record is written last. A save is therefore always complete, even if two tabs take turns writing.
- **The saved shape has a version number.** A save with another version is discarded with a toast, not migrated. Until an upgrade function exists, any change to the shape of `Sheet`, `ViewSpec`, `Dashboard`, `DataSource` or `FieldFormat` bumps `SAVE_VERSION`. The chart-builder session is told this.

## Conventions for this module

- New folder `lib/persist/`: `idb.ts` (IndexedDB get/put/delete), `saved.ts` (types, `SAVE_VERSION`), `autosave.ts` (what changed, then write), `restore.ts`.
- DuckDB export and restore live in `lib/duckdb/load.ts`, which owns the tables and the module's `source`, `tableCount` and `tableVersion`. lib/persist never runs SQL itself.
- Connection files: the `keptFiles` and `openWorkbooks` registries in `lib/loaders/`. They gain a restore entry that keeps the saved name (no "(1)" numbering).
- React: `useAutosave()` is mounted once, in `WorkbookShell`. The restore flow reuses `useImportFile`'s stages so the progress bar is shared.
- Components stay at or under 150 lines.

## Non-negotiables (check on every step)

- **Never block the UI on a save.** Writes are debounced at 600 ms and run one at a time. A table is exported only when its fields (names and types) or its row count changed, never on a pill move.
- **A save is complete or absent.** Write the table and file blobs first and the workbook record last. Delete orphaned blobs only after the record that drops them is written.
- **Fail loudly, once.** A quota or IndexedDB error shows one toast ("Couldn't save to this browser: …") and the app keeps working. A restore error discards the save and returns to the start page with a toast, never a blank workbook.
- **Nothing user-typed reaches SQL.** Parquet buffers are registered under our own names (`restore_<tableId>.parquet`), as `load.ts` already does for uploads.
- **Typed throughout.** IndexedDB values are read as `unknown` and checked before use.

## Saved shape

```ts
// lib/persist/saved.ts
export const SAVE_VERSION = 1;

type SavedWorkbook = {
  version: typeof SAVE_VERSION;
  id: string;            // one per opened workbook; table and file blobs are keyed by it
  savedAt: number;
  dataSource: DataSource;
  fieldFormats: Record<string, FieldFormat>;
  sheets: Sheet[];
  dashboards: Dashboard[];
  activeSheetId: string;
  activeDashboardId: string | null;
  connections: string[];  // file names in Sources, in order
  tables: Record<string, string>; // tableId → signature of the export on disk
};
// IndexedDB keys: "workbook" → SavedWorkbook, "table:<id>:<tableId>" → Blob (Parquet),
// "file:<id>:<fileName>" → Blob (the original file)
```

## Steps

## Step 1 — IndexedDB storage and the saved shape

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/persist/idb.ts`, `lib/persist/saved.ts`, `lib/persist/saved.test.ts`

- `idb.ts`: `getItem(key): Promise<unknown>`, `putItem(key, value)`, `deleteItem(key)`, `keysWithPrefix(prefix)`. One database `datavue`, one object store `items`. The connection opens lazily and is cached.
- `saved.ts`: the types above, plus `readSaved(value: unknown): SavedWorkbook | null`. It returns null on a wrong version or a missing required key, so restore never trusts an unchecked shape.
- Unit tests cover `readSaved` only: a good record, a wrong version, missing keys, and something that isn't an object.

**Review checkpoint:** `readSaved` rejects version 0 and 2 and accepts 1; no `any`; the IndexedDB code has one open and no retry loop.

## Step 2 — Export and restore tables in load.ts

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/duckdb/load.ts`, `lib/duckdb/load.test.ts`, `lib/loaders/index.ts`, `lib/loaders/excel.ts`

- `exportTable(tableId): Promise<Uint8Array>`: `COPY <id> TO 'export_<id>.parquet' (FORMAT parquet)`, `copyFileToBuffer`, `dropFile`. It runs through `oneAtATime`, so it never reads a table halfway through a rename.
- `restoreSource(source, tables: Map<tableId, Uint8Array>): Promise<Opened>`: drops the current tables, registers each buffer, `CREATE TABLE <id> AS SELECT * FROM read_parquet(...)`, and checks each row count against `SourceTable.rowCount`. A mismatch throws. It sets `tableCount` past the highest restored id and bumps `tableVersion`.
- `restoreConnection(file)` in lib/loaders: registers the file under its saved name, with no numbering. Excel files are parsed again with `openExcelWorkbook`.
- Tests: export then restore a table into a fresh source, checking types (DATE, DOUBLE, VARCHAR, BOOLEAN), rows and fields. A row-count mismatch throws. A table added after a restore gets a new id (`t_<max+1>`).

**Review checkpoint:** a renamed column comes back under its new name; a date column comes back as DATE, not text; restoring twice in a row leaves no stray tables (`information_schema` lists only the source's ids).

## Step 3 — Autosave

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/persist/autosave.ts`, `components/workbook/useAutosave.ts`, `components/workbook/WorkbookShell.tsx`, `store/useWorkspace.ts` (a `workbookId` set by `openDataSource`)

- `useAutosave` subscribes to the store. It waits 600 ms after the last change to `dataSource`, `fieldFormats`, `sheets`, `dashboards` or the active ids, then calls `saveWorkbook(snapshot)`. Saves queue; they never overlap.
- `saveWorkbook`:
  1. For each table whose signature (field names and types, plus row count) differs from the one on disk, export it and put the blob.
  2. Put any connection file not yet saved.
  3. Put the workbook record.
  4. Delete blobs that no longer belong to the record, including every blob of an older workbook id.
- It calls `navigator.storage.persist()` once per page load.
- Errors give one toast per page load, and the app keeps going.

**Review checkpoint:** moving a pill writes only the record (check the IndexedDB keys' timestamps in DevTools); renaming a field of a 1M-row table writes that one table; opening a new file deletes the old workbook's blobs after its first save; a full quota shows one toast, not one per change.

## Step 4 — Restore and the start page

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/persist/restore.ts`, `lib/useImportFile.ts`, `components/workbook/WorkbookShell.tsx`, `components/home/ContinueCard.tsx`, `components/home/StartScreen.tsx`, `store/useWorkspace.ts` (`restoreWorkbook` action), `e2e/autosave.spec.ts`

- `restoreWorkbook()`:
  1. Read and check the record.
  2. Load the blobs, then `restoreSource`, then restore each connection.
  3. Set the store: dataSource, dataset, formats, sheets, dashboards and active ids, with empty `past` and `future`.
- `WorkbookShell`: with no dataset, it tries a restore before redirecting to "/", showing the progress view and not a blank page.
- Start page: `ContinueCard` shows the saved name, "saved 3 min ago", Continue and Discard. Discard deletes every `datavue` key after a confirm.
- A record with another version, or any restore error, deletes the save, toasts "Your last workbook couldn't be restored" and shows the start page.
- e2e:
  - Open a sample, relate a table, put pills on Sheet 1 and add Sheet 2, then reload: the canvas, both sheets and the chart come back, and the Data Source grid pages.
  - Discard, then reload: the start page has no Continue card.

**Review checkpoint:** reload on /workbook lands on the same sheet; a sheet tab hidden before the reload stays hidden; Sources still lists the original file's unused sheets and one can be dragged in; a hand-edited record with `version: 2` is discarded with the toast.

## Out of scope (deliberately)

Saving to a server or an account, several saved workbooks, saving undo history, migrating old saved versions, and sharing.
