# Several tables in one data source: phase 1 implementation

A data source can hold several tables (files, or Excel sheets), and lookup tables are related to one main table on matching fields. Charts keep reading one relation named `data`, which becomes a DuckDB view that LEFT JOINs the lookups onto the main table. The view can't double count: a relationship is saved only when the lookup has at most one row per key. Phase 1 of `docs/MULTI_TABLE_PLAN.md`. Approved by the user before the spec v2 meeting, so the lead reviews it after it's built. Built in 6 steps; stop after every step for review, do not batch steps.

Test case: the MOH Training Dataset (Staff, Facilities, Establishment, Movements, Cadres). Phase 1 covers Staff → Facilities on `Facility_ID` and Staff → Cadres on `Cadre` = `Cadre_Name`. Establishment (vacancies) is two fact tables at different levels of detail and waits for phase 2.

## Agreed decisions (do not relitigate)

- The user said go ahead before spec v2. The lead reviews the built result.
- ~~Star only~~ Replaced by step 7 (user, 2026-12-17, from a Tableau screenshot): a table can relate to any table already in the tree, not just the main one. Many-to-many still waits for phase 2.
- **The main table is the first table added.** It can't be removed while other tables are there. Changing the main table is out of scope.
- **Keys:** one or more field pairs. Names that match are suggested; the user confirms or picks other fields (`Cadre` ↔ `Cadre_Name`).
- **Duplicate keys refuse the relationship**, with up to 3 repeating keys and their counts named ("Staff has 2 rows for PS0026"). There's no "remove duplicates" option in phase 1. Null keys are ignored in the check, because they never match in a join.
- **Exact matching, like Tableau.** Values are not trimmed and case isn't ignored. The relate dialog reports how many main-table rows find no match ("4 Staff rows have no matching Cadre"), so the user can see dirty data instead of it being hidden.
- **Keys of different types** (number vs text) are refused with the reason. No silent casts.
- **View columns:** all main-table columns, then each lookup's columns except its keys. A lookup column whose name clashes (case-insensitively) with one already in the view is exposed as `<name> (<table>)`.
- **Lookup number fields default to dimension** (a repeated lookup value summed is wrong). The user can still change the role.
- **Unrelated tables** are listed in the Connections pane and in the Data pane, but their fields aren't in the view. The Data pane shows them greyed with "Relate this table to use its fields".
- **Adding a table never starts a fresh workbook.** Opening a file from the start page still does (`setDataset`).
- **Undo:** changing tables or relationships isn't undoable. Adding a table or a relationship keeps history (no existing field changes name). Removing either clears history, because snapshots may refer to fields that are gone.
- **Excel:** the sheet list gets "Add as table" next to "Replace". The in-memory workbook stays the most recently opened file (`lib/loaders/excel.ts`).
- The data source isn't saved anywhere yet: save/load is the backend's work.

## Conventions for this module

- DuckDB statements live in `lib/duckdb/` (load.ts mine; schema.ts shared, agreed per step). Identifiers always go through `quoteIdent`. Table names are generated (`t_<n>`), never user-typed.
- The data source model lives in a new `lib/dataSource.ts`: types plus pure functions (view SQL, clash naming). It has unit tests next to it (`lib/dataSource.test.ts`), the same pattern as `lib/data/fieldFormat.test.ts`.
- Store actions sit next to `setDataset` / `updateField` / `renameField` in `store/useWorkspace.ts`. Small, targeted edits; re-read the file first, because it's shared.
- UI lives in `components/workbook/data-source/`, one pane or dialog per file, ≤150 lines. Errors show as a sonner toast from the component that started the action.
- Format touched files with `npx prettier --no-config --print-width 100`.
- The other session owns lib/query/*, lib/spec.ts, lib/charts/*, components/builder/*, components/charts/*. Message it before editing shared files, and before every build or Playwright run.

## Non-negotiables (check on every step)

- Charts read `data` and `dataset.fields` only. **A single-table source is a view listing t_1's columns by name** (never `*`, so a rebuilt view can't keep columns bound from before): `npx vitest run` and the full `npx playwright test` pass unchanged.
- The view's row count always equals the main table's row count. A LEFT JOIN onto a unique key can't add rows; assert it after every rebuild and fail loudly if it doesn't hold.
- `dataset.version` goes up on every table, relationship or column change, so cached query results expire.
- Uniqueness and unmatched counts are computed in DuckDB (`GROUP BY … HAVING count(*) > 1 LIMIT 3`, `count(*) … WHERE lookup key IS NULL`), never by pulling rows into JS.
- **The view is rebuilt in the same action as any rename or type change on a `t_*` table, before any DESCRIBE or query, and before the version goes up.** DuckDB binds a view's columns when it's created, so a stale view breaks or silently serves the old columns.
- Field names stay unique across the view: the compiler finds columns only through `quoteIdent(field.name)`. Lookup key columns stay out of the view, and other clashes get `<name> (<table>)`.
- No user-typed text reaches SQL except through `quoteIdent` or as a bound or escaped literal.

## Steps

## Step 1 — Tables in DuckDB, `data` becomes a view

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/dataSource.ts` (new), `lib/dataSource.test.ts` (new), `lib/types.ts`, `lib/duckdb/load.ts`, `lib/duckdb/schema.ts` (shared, agreed first), `lib/loaders/index.ts`.

- Types in `lib/dataSource.ts`:
  ```ts
  type SourceTable = { id: string; name: string; fields: Field[]; rowCount: number };
  type Relationship = { tableId: string; keys: { main: string; lookup: string }[] };
  type DataSource = { name: string; tables: SourceTable[]; relationships: Relationship[] };
  ```
  The main table is `tables[0]`. `SourceTable.id` is also the DuckDB table name (`t_1`, `t_2`, …).
- `Field` gains `table?: string` (the display name). It's only set when the source has more than one table.
- `buildViewSql(source)` is pure and unit-tested. It builds the SELECT list with clash names, plus one `LEFT JOIN t_n ON main.k = t_n.k AND …` per relationship. It also returns the view field → (table id, column) mapping that later steps use for rename and type change.
- `load.ts`: `createTable` writes `CREATE OR REPLACE TABLE t_<n>` instead of `data`, runs `convertGroupedNumbers` on `t_<n>` (it ALTERs in place, so never on the view), and returns a `SourceTable`. A new `rebuildView(source)` runs the view SQL, checks that the view's count equals the main table's count, reads the view's fields, and returns a `Dataset`.
- `schema.ts`: `readFields`, `convertGroupedNumbers` and `changeColumnType` take a relation name instead of `TABLE`. The SQL doesn't change.
- `renameColumn` and `retypeField` look up the owning table and column through the mapping, alter that table, then rebuild the view.
- `loadFile` / `loadExcelSheet` still return a `Dataset` for a one-table source, so callers don't change yet. The table counter is a module variable next to `tableVersion`.

**Review checkpoint:**
- Open sales.csv: the charts, rename, type change and formats all behave exactly as before. The full vitest and Playwright suites pass with no test edits.
- In DuckDB, `data` is a view (`SELECT table_type FROM information_schema.tables WHERE table_name = 'data'` returns `VIEW`).
- Unit tests: star with 2 lookups, a composite key, a clash name `Region (Facilities)`, and a single table giving exactly its own columns.
- Opening a second file from the start page drops the old `t_*` tables (no leak across workbooks).

## Step 2 — Data source in the store

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `store/useWorkspace.ts`, `lib/loaders/index.ts`, `lib/duckdb/load.ts`.

- The store holds `dataSource: DataSource | null` beside `dataset`. `dataset` stays what the charts receive, and is always the result of the last `rebuildView`.
- `setDataset` (start page) becomes "open a source with one table". It drops other `t_*` tables and starts a fresh workbook, as today.
- `addTable(table)`: appends a table that isn't related yet, rebuilds the view (fields unchanged), keeps history.
- `removeTable(id)`: refused for the main table while others exist. Otherwise it drops the relationship and the DuckDB table, rebuilds the view, removes pills, filters and Top N `by` on fields that are gone (same walk as `renameField`, via `mapPills`), drops their `fieldFormats`, and clears history.
- `renameField` / `updateField` keep their signatures; only the DuckDB call underneath changes (Step 1).

**Review checkpoint:**
- Remove a lookup whose field is on Rows: the pill disappears from every sheet, the chart redraws, and Ctrl+Z does nothing.
- Add a table: the existing sheets are untouched, and undo still steps back through the earlier pill moves.
- Two quick adds in a row: both tables end up listed, and the second rebuild doesn't lose the first (rebuild from the latest state, as `updateField` already does).

## Step 3 — Tableau-style canvas: add and remove tables

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** new `components/workbook/data-source/ModelCanvas.tsx`, `TableCard.tsx`, `ConnectionsPane.tsx`, `ExcelSheetList.tsx`, `DataSourceTab.tsx`.

Works like Tableau's Data Source page (user, 2026-12-16): tables are dragged onto a canvas, not picked from a list.

- **The canvas** sits above the grid. Empty, it says "Drag tables here". The first table is the main table, at the left. Every other table is a card to its right, joined to it by a line ("noodle") when related, or floating with a dashed outline when not.
- **The left pane** lists the open Excel file's sheets, plus "Add a file" (CSV, JSON, Excel). A sheet already on the canvas shows a check mark. Dragging a sheet or file onto the canvas adds it as a table. Double-clicking a sheet does the same, which is the keyboard and accessibility path.
- Dropping a table opens the relate dialog (step 4) straight away, as Tableau does. Until step 4 ships, it lands unrelated.
- **A card's menu:** "Remove" (confirmation; lookups only, and the main table only once it's alone) and "Edit relationship" (step 4). Clicking a card selects it.
- The grid and the fields table below show the selected card's own columns (`SELECT * FROM t_n LIMIT …`), as Tableau's lower half does.
- The start page and the "Replace data source" sheet action still open a new source with a fresh workbook.

**Review checkpoint:**
- MOH file: Staff is on the canvas. Drag Facilities and Cadres on: two floating cards, the sheet list marks all three, and the workbook's sheets stay intact.
- Selecting a card switches the grid to that table's rows.
- Remove Cadres: it goes. Staff has no Remove while Facilities is there.
- Keyboard: double-clicking a sheet adds it.

## Step 4 — Relate a table

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** new `components/workbook/data-source/RelateDialog.tsx`, `lib/duckdb/load.ts` (`checkRelationship`), `store/useWorkspace.ts` (`relateTable`, `unrelateTable`).

- Opens when a table is dropped on the canvas, or when a noodle is clicked (Tableau's "Edit relationship"). The dialog pairs a main-table field with a lookup field. It suggests pairs with equal names (case-insensitive), and "Add a key" handles composite keys.
- `checkRelationship(source, rel)` runs in DuckDB and returns, in order: a key type mismatch, then up to 3 duplicate lookup keys with counts, then the number of main rows without a match. A mismatch or duplicates block saving; unmatched rows are shown as a warning and the user can still save.
- On save the view is rebuilt: the lookup's fields appear (numbers as dimensions), and the row count is unchanged (asserted).
- Every source change (relate, unrelate, add, remove) builds the next `DataSource` in a local, rebuilds the view from it, and assigns the module `source` only after the rebuild succeeds. On failure it rebuilds the view from the old source, because `CREATE OR REPLACE` has already swapped it.
- A rename can change other view names: renaming main `Region` to `Zone` turns `Region (Facilities)` back into `Region`. The rename returns every old → new view name, and the store applies that map to every pill, filter, Top N `by` and `fieldFormats` key in one pass (`map.get(name) ?? name`), never as a series of single renames. A unit test pins the swap: `Region` → `Zone` together with `Region (Facilities)` → `Region`.
- Unrelate: removes the relationship. The fields that are gone get the same cleanup as `removeTable`, and history clears.

**Review checkpoint:**
- MOH: Staff → Facilities on `Facility_ID` saves; "Staff count by Region" adds up to 181.
- Staff → Cadres on `Cadre` = `Cadre_Name` saves with "4 Staff rows have no matching Cadre" (" nurse ", NURSE, Mid wife, Medical doctor).
- Movements as main table → Staff on `Staff_ID` is refused: "Staff has 2 rows for PS0026".
- A number key paired with a text key is refused before any query runs on the join.
- `Region` in both main and lookup shows as `Region (Facilities)`.

## Step 5 — Data pane grouped by table

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `components/data/FieldList.tsx` (agreed with the other session first), maybe a new `components/data/TableGroup.tsx` to stay ≤150 lines.

- One table: the list looks exactly as today.
- Keep the drag payload (`{ field }` with the Field object) and each field button's accessible name exactly as they are: e2e/helpers.ts finds fields by name, so a heading or note inside the button breaks every chart spec. Headings and notes go outside the buttons.
- Several: Dimensions and Measures, each grouped under table headings (main first). Unrelated tables appear greyed, not draggable, with "Relate this table to use its fields".
- Lookup measures show a small note: "Repeats per Staff row: use MIN, MAX or COUNTD".

**Review checkpoint:**
- sales.csv looks pixel-identical to before (charts.spec passes).
- The MOH Region field is under Facilities, and dragging it to Columns works.
- An unrelated Movements table can't be dragged.

## Step 6 — End-to-end coverage

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** new `e2e/fixtures/moh-small.xlsx` (built by a script, with fake names, not the user's file), new `e2e/relationships.spec.ts`.

- One journey: open Staff, add Facilities and Cadres, relate both, build Staff count by Region, rename `Region` and see the pill follow, remove Cadres and see its pills go.
- Refusal cases: a duplicate key, and a type mismatch.
- Scale check with the other session's generated data (`scripts/gen-related.mjs` → `e2e/.tmp/related/`: 1M orders → customers, products, regions). Relating all three keeps the rows at 1M, and `Sales Target` (a repeated lookup measure) defaults to a dimension.

**Review checkpoint:**
- The full vitest and Playwright suites pass, including the other session's charts.spec.
- The run is announced to the other session before and after.

## Step 7 — A tree of relationships, drawn like Tableau

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/dataSource.ts` (+ test), `lib/duckdb/load.ts` (+ test), `components/workbook/data-source/ModelCanvas.tsx`, `TableCard.tsx`, `RelationshipPanel.tsx`, `RelationshipKeys.tsx`, new `components/workbook/data-source/canvasLayout.ts`.

- `Relationship` gains `parentId`: the table it hangs from (the main table or any related table). `keys.main` is renamed `keys.parent`. Every table has at most one parent, so the relationships form a tree rooted at the main table.
- The view joins down the tree, parent before child: `LEFT JOIN t_child ON t_parent.k = t_child.k`. The rule that keeps totals right stays the same at every level: a child has at most one row per key. So Staff → Facilities → Regions works; Facilities → Establishment (many rows per facility) is refused until phase 2.
- Removing or unrelating a table takes its whole subtree out of the view, and the warning names the sheets that use any field in it. The main table can still not be removed.
- The relate dialog gets a "Relate to" choice: any table already in the tree. Dropping a table onto a card on the canvas preselects that card as the parent.
- **The canvas is drawn as a tree, like Tableau:** each level is a column, and children are stacked to the right of their parent. Curved lines run from parent to child. A table that isn't related hangs from the main table on a dashed blue line, with a red "!" ("Relate this table to use its fields"). The layout is computed in `canvasLayout.ts` (pure, unit-tested) and drawn with one SVG behind absolutely placed cards; there's no free dragging of cards.
- The Data pane lists tables in tree order (parents before children).

**Review checkpoint:**
- MOH: Staff → Facilities, Staff → Cadres, and Facilities → a facility-level table relate. The canvas matches the shape of the Tableau screenshot.
- Facilities → Establishment is refused with "Establishment has more than one row for PF001 …", which phase 2 lifts.
- Unrelating Facilities takes its children's fields out too, after a warning that names the sheets.
- Renaming a key field in the middle of the chain keeps every join working.

## Out of scope (deliberately)

Phase 2 (full relationships, many-to-many, Establishment vacancies), chains of lookups, changing the main table, fuzzy key matching, removing duplicate rows, free placement of cards on the canvas, several data sources per workbook, and saving the data source.
