# Data source: rename, field formats, several tables

The Phase 2 brief's "Data source and data model" gaps, minus what was already built (every Excel sheet listed, see `components/workbook/data-source/ExcelSheetList.tsx`). Renaming a column and per-field number/date formats are built now; several tables per data source is planned here only, because the brief puts its shape on the agenda of the spec v2 meeting. Built in 3 steps; stop after every step for review, do not batch steps.

## Agreed decisions (do not relitigate)

- Order: rename, then formats, then a written design for several tables. No multi-table code before the spec v2 meeting agrees the `DataSource` / `Table` / `Relationship` shape.
- Server connections stay "Soon": they need the backend.
- Rename is a real rename: the DuckDB column is renamed (`ALTER TABLE data RENAME COLUMN`), and every pill, filter and Top N `by` on every sheet follows it. Not an alias: an alias would put a caption lookup in every chart label in the chart builder's code.
- Rename clears undo history, like a type change (`updateField`, store/useWorkspace.ts): undo can't un-rename the column, and a snapshot pointing at the old name would break every query.
- Formats: decimal places, units (K, M), currency (dalasi first), percentage, negative style for numbers; a short list of date formats. Stored per field name next to the dataset, matching the brief's `DataSource.fieldFormats`. Applied through the shared formatters, never per chart.
- The other session owns lib/query/*, lib/spec.ts, lib/charts/*, components/charts/*. Message it before editing any of those, and before every build.

## Conventions for this module

- Data source UI lives in `components/workbook/data-source/`, one pane per file, ≤150 lines.
- Store: dataset actions sit next to `setDataset` / `updateField` in store/useWorkspace.ts; pill actions belong to the other session. Small targeted edits; re-read the file first.
- DuckDB statements go in lib/duckdb (load.ts / schema.ts), identifiers through `quoteIdent`.
- Errors surface as a sonner toast from the component that started the action.
- Format with `npx prettier --no-config --print-width 100` on touched files only.

## Non-negotiables (check on every step)

- The chart layer keeps reading one table named `data` and `dataset.fields`. No change to `Dataset` or `Field` without telling the other session first.
- Single-table views compile and total exactly as now: `npx vitest run` (lib/query/compile.test.ts) and `npx playwright test` pass after each step.
- Every name comparison follows DuckDB: column names are case-insensitive, so "Sales" and "sales" clash.
- `dataset.version` goes up whenever the table changes, so cached query results expire.

## Step 1 — Rename a column

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** lib/duckdb/load.ts · store/useWorkspace.ts · components/workbook/data-source/FieldName.tsx (new) · FieldsTable.tsx · DataGrid.tsx · e2e/load.spec.ts

- `renameField(from, to)` in lib/duckdb/load.ts: `ALTER TABLE data RENAME COLUMN`, returns the new table version.
- `renameField(name, next)` store action beside `updateField`: trims; refuses empty and clashing names (case-insensitive) with an Error; after DuckDB succeeds, renames the field in `dataset.fields`, every pill on every shelf of every sheet, every filter's `field`, every Top N `by`, and `openFilter`; clears undo history.
- UI: double-click a field name in the Fields table or a column header in the data grid to edit it in place. Enter or blur saves, Escape cancels.

**Review checkpoint:**
- Rename Region → Area with Region on Columns, Color and a Top N filter by Region on two sheets: every one shows Area, numbers unchanged.
- A Top N filter on Sub-Category ranked by Sales; rename Sales → Revenue: the filter still ranks by Revenue.
- Renaming to "region" while "Region" exists (other field), or to blank: refused with a toast, nothing changes.
- Renaming a field to its own name with different case ("Region" → "REGION") works.
- After a rename, Undo is disabled (history cleared), and the Data Source preview shows the new header.

## Step 2 — Field formats

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

Touches the other session's formatters: message it before starting and agree the signature change.

**Files:** lib/types.ts (new `FieldFormat` type only) · store/useWorkspace.ts · lib/charts/format.ts · lib/data/dates.ts · lib/charts/filterWords.ts · lib/data/format.ts · components/workbook/data-source/FormatMenu.tsx (new)

```ts
type FieldFormat =
  | { kind: "number"; decimals: number; units: "none" | "K" | "M"; prefix: string; suffix: string; negative: "minus" | "parens" }
  | { kind: "percent"; decimals: number }
  | { kind: "date"; pattern: "dd/MM/yyyy" | "MM/dd/yyyy" | "yyyy-MM-dd" | "d MMM yyyy" | "MMM yyyy" };
```

- Store: `fieldFormats: Record<string, FieldFormat>` beside `dataset`, reset by `setDataset`, renamed by step 1's rename, set by `setFieldFormat(name, format | null)` (undoable is not needed: it changes no data, but it is a workbook change, so it goes through `commitWorkbook` once agreed).
- The shared formatters take the field's format when one is set and fall back to today's output when not, so a workbook with no formats renders identically.
- UI: a "Format…" entry in the field menu on the Data Source page.

**Review checkpoint:**
- A workbook with no formats: every chart, tooltip, card and filter text is byte-for-byte what it was (screenshot diff of the chart suite).
- Sales as dalasi with 0 decimals and K units: axis ticks, tooltips, labels, card and the status bar total all read "D 1,234K".
- Profit with negatives in parentheses: a loss shows (1,234).
- Rename a formatted field: the format follows it.

## Step 3 — Several tables (design only)

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** docs/MULTI_TABLE_PLAN.md (new). No code.

- Write the design for the spec v2 meeting: the `DataSource` / `Table` / `Relationship` shapes from the brief mapped onto DuckDB (one table per file or Excel sheet), how `dataset.fields` becomes per-table fields, the join planner (each table totalled to the view's dimensions in its own subquery, then joined on relationship fields, so nothing counts twice), and how single-table views keep compiling unchanged.
- List the open questions for the lead: field names that clash across tables, what "add a file" does with no relationship yet, and whether worksheets pick a data source.

**Review checkpoint:** the lead and the other session agree the shapes before any code.

## Out of scope (deliberately)

Server connections, joins and unions inside a table (the brief sends them to the data preparation editor), dragging tables onto the canvas, field aliases (captions), calculated fields.
