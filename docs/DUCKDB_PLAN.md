# DuckDB-WASM query layer

Replace the hand-written JS aggregation with DuckDB running in the browser. An uploaded file becomes a DuckDB table, and every chart, filter list and preview becomes a SQL query compiled from the sheet's spec. This ends the pre-demo exception to "aggregate at the DB, never in JS". It also gives the Phase 2 brief's features (COUNTD, Median, HAVING ranges, Top N, date parts) a SQL home instead of more grouping code. It is browser-only, with no server.

Built in 5 steps. Stop after every step for review, and do not batch steps.

**Status:** Step 1 done, pinned to 1.32.0.
- WASM size: 34 MB raw, 7.7 MB gzipped.
- Startup: about 3 s on a first visit; 1.3 s with the browser cache warm.
- Loading 1M rows: 1.8 s.
- Queries on 1M rows: 75 ms for a one-level GROUP BY; 250–290 ms for a three-level GROUP BY.

**Step 2 done, with these deviations from the step as written:**
- `Dataset.rows` stays, as a temporary JS copy read back from DuckDB, so the charts keep working until Step 4 rewires them. As a result, a 1M-row load still freezes the page for about 8 s while that copy is built. The freeze ends when Step 4 removes the copy.
- JSON is parsed and flattened in JS, then handed to DuckDB. DuckDB's own `read_json` would turn nested objects into STRUCT columns instead of `customer.name` columns.
- Papa Parse, `buildDataset` and `inferTypes` are deleted now rather than in Step 5, because nothing calls them anymore.
- A CSV row with extra cells now adds a `columnN` field. Papa Parse used to drop those cells silently.

**Step 3 done.** `npx tsx scripts/parity.mts` runs 10,955 checks on 7 datasets.
- The only differences are deliberate: SQL skips a missing measure value, while the old JS counted it as 0 (`Number(null)` is 0), which inflated COUNT and dragged AVG down.
- Past 1,000 distinct values, the first 12 panes and the first 7 colours are chosen from the first 1,000 in SQL string order, not from a natural sort of every value.

**Step 4 done.** Charts, pies, the filter checklist, the filter drop and the Data Source preview all read from DuckDB through TanStack Query.
- One chart query returns a whole `ChartView` (row count, colours, series, panes, filter totals), and the chart draws `view.plan`. A dimmed previous view can then never mix with a new plan.
- A field with more than 1,000 values can't be added as a filter yet; a toast says why. Before, its checklist would have listed every value.
- The preview pages 20, 50 or 100 rows at a time; "All" is gone.

**Step 5 done; the plan is complete.** The JS aggregation, the JS copy of the rows and the parity script are deleted.
- A 1M-row CSV loads in about 3.7 s, and the page never blocks (the longest gap between frames was 18 ms).
- A shelf change on 1M rows repaints in about 0.4–0.5 s.

## Agreed decisions (do not relitigate)

- DuckDB-WASM in the browser. Server-side DuckDB comes later, with saved workbooks and live connections.
- Target: a 1M-row file stays smooth. Load shows progress; no query blocks the main thread.
- No persistence: the table lives in memory, and a reload means re-uploading (same as today). OPFS comes later.
- Self-host the WASM bundle from `/public/duckdb/`; no jsDelivr.
- Custom SVG charts stay. Only the data source behind them changes; chart components keep receiving the same `Grouped` / `PaneData` / points / card-number shapes.
- Query results go through TanStack Query, keyed by the compiled SQL and its parameters. UI state stays in Zustand.
- One path: once SQL matches today's output, the JS aggregation is deleted, not kept as a fallback.
- Step 1 is a spike with a go/no-go checkpoint. If size or speed is unacceptable we stop there, and only `lib/duckdb/` and the package are reverted.
- Brief features (COUNTD, Median, ranges, Top N, date parts, nested-pane labels) are **not** in this plan. They are built on top of it next.

## Conventions for this module

- New code goes in `lib/duckdb/` (engine: init, load, run) and `lib/query/` (spec → SQL compiler, result shaping, the chart-data hook). This matches the repo's existing `lib/data/`, `lib/loaders/` and `lib/charts/` layout, not the global `features/<resource>/` rule; the repo has no `features/` folder.
- Hooks live beside their domain in `lib/`, like [useImportFile.ts](../lib/useImportFile.ts). Types go in a `types.ts` in the same folder.
- The compiler is pure TypeScript functions with no DuckDB import, so it can be run and checked from a script.
- Components stay at 150 lines or fewer. ChartRenderer is already about 390 lines and must not grow: new loading and query wiring goes into the hook.
- DuckDB is imported only inside an async init function in a `"use client"` module, never at module scope, so it stays out of the server bundle.

## Non-negotiables (check on every step)

- **SQL injection.**
  - Every column name comes from a user's file header. Quote it with one function, `quoteIdent` (wrap in `"`, double any inner `"`). No query string interpolates a raw field name.
  - Every filter value goes in as a prepared-statement parameter, never spliced into SQL text.
  - Test with a CSV whose header is `x"; DROP TABLE data; --` and whose values contain `'`.
- **Aggregate in SQL.** `SUM/AVG/COUNT/GROUP BY`, the "Other" fold, pane selection and distinct values all run in DuckDB. JS only sorts and shapes results that are already small (labels, at most a few thousand).
- **Every row-returning query has a LIMIT:**
  - Data Source preview: paginated, 100 per page.
  - Scatter: 5,000 points, with a note when capped.
  - Filter checklist distinct values: 1,000, with a note.
  - Today all three are unbounded and fine only because Superstore is small.
- **No N+1.** Panes are one grouped query (`GROUP BY pane, dimension, color`), not one query per pane.
- **Stale results never paint over newer ones.** TanStack Query keys include the full compiled SQL plus params. Use `placeholderData: (prev) => prev`, so a shelf change shows the old chart dimmed instead of flashing empty.
- **Match today's output.** Same totals, labels and order as the JS path, checked by the parity script, until JS is deleted in Step 5.

## Parity traps (verified in the current code)

- **Labels are text.** [filter.ts](../lib/data/filter.ts) and [aggregate.ts](../lib/data/aggregate.ts) compare and group on `toLabel()`. That means `String(value)`; a JS `Date` becomes ISO `YYYY-MM-DD`; null becomes `"(empty)"`.
  - DuckDB's `CAST(x AS VARCHAR)` differs for doubles: `1.0` becomes `'1.0'`, but JS writes `"1"`.
  - Integral DOUBLE columns used as dimensions must cast through BIGINT. The compiler gets one `labelExpr(field)` that reproduces `toLabel`.
- **Null handling differs by type.** Null dates are skipped (`bucketKey` returns null). Null text becomes `"(empty)"`. Null or non-numeric measures are left out of SUM/AVG/COUNT. SQL aggregate functions already ignore NULL, so that part matches.
- **Date buckets are strings.** Today they are `"2026"`, `"2026-01"`, `"2026-01-05"` ([dates.ts](../lib/data/dates.ts)), so `formatBucket` and every chart axis read them. SQL emits the same strings with `strftime`.
- **Sort order.** Labels sort with `localeCompare(…, { numeric: true })` (natural sort: "Item 2" before "Item 10"). SQL `ORDER BY` does not. Keep that sort in JS, on the result.
- **Grouped numbers.** [inferTypes.ts](../lib/data/inferTypes.ts) reads `"1,200.50"` as a number. DuckDB's CSV sniffer reads it as VARCHAR. Detection and conversion must be ported (Step 2) or those columns become dimensions.
- **Type changes.** `updateField` rewrites every row in JS ([useWorkspace.ts](../store/useWorkspace.ts), around line 273). In DuckDB this becomes an `ALTER TABLE … ALTER COLUMN … TYPE … USING TRY_CAST(…)`.

## Steps

## Step 1 — Spike: DuckDB loads and answers, measured

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `package.json`, `scripts/copy-duckdb.mjs`, `.gitignore`, `lib/duckdb/db.ts`, a scratch test page or script (not committed).

- Install `@duckdb/duckdb-wasm` at an **exact** version.
  - npm's `latest` tag currently points at a dev build (`1.33.1-dev57.0`). Pick the newest stable release from the project's GitHub releases and pin it without `^`.
- Self-host the bundle. A `postinstall` script copies only the EH bundle (`duckdb-eh.wasm` plus its browser worker) from `node_modules` into `public/duckdb/`, and `public/duckdb/` is gitignored (about 30 MB of binaries stay out of git). The EH build needs no SharedArrayBuffer, so no COOP/COEP headers.
- `lib/duckdb/db.ts` exports one `getDb(): Promise<AsyncDuckDB>`. It creates the worker and instantiates on first call, then returns the same promise every time after.
- Spike task: register `superstore-gm.csv` and run `SUM(Sales) GROUP BY Region`. Also generate a 1M-row CSV (Superstore repeated) and time load and the same query on it.

**Review checkpoint (go/no-go):**
- Report the downloaded WASM size (transferred and uncompressed), the cold start time, the 1M-row load time, and the 1M-row GROUP BY time.
- `next build` passes, and the server bundle does not contain duckdb.
- A page that never opens a file never downloads the WASM.
- Thresholds to discuss: cold start under 2 s, GROUP BY on 1M rows under 300 ms. If either fails badly, stop here.

## Step 2 — Loading files into a table

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/duckdb/load.ts`, `lib/duckdb/types.ts`, [loaders/](../lib/loaders/), [buildDataset.ts](../lib/data/buildDataset.ts), [inferTypes.ts](../lib/data/inferTypes.ts), [types.ts](../lib/types.ts), [useWorkspace.ts](../store/useWorkspace.ts), [useImportFile.ts](../lib/useImportFile.ts).

**Loading by file type:**
- CSV and JSON: DuckDB reads the file itself (`registerFileHandle` + `read_csv` / `read_json` into table `data`). Papa Parse is no longer used for CSV.
- Excel: SheetJS parses to rows as today, then rows are inserted through an Arrow table. There is no Excel reader we can rely on in WASM.

**Field types:**
- Field types come from `DESCRIBE data`, mapped to `FieldType`: numeric types become number; DATE/TIMESTAMP become date; BOOLEAN becomes boolean; everything else is text.
- Grouped-number fix: for each VARCHAR column, one SQL check (`bool_and(regexp_full_match(…))` over non-null values, using the same pattern as `GROUPED_NUMBER`). Matching columns are rewritten with `CAST(replace(col, ',', '') AS DOUBLE)`.
- Date strings that DuckDB doesn't sniff (`d/m/yyyy`) stay text for now. Today `inferTypes` catches them, so this is a regression: list it in the reply, and decide in review whether to port that check too.

**Dataset shape and store changes:**
- `Dataset` becomes `{ name, fields, rowCount }`, with no `rows`. The table name is fixed (`data`) because there is one data source.
- `setDataset` drops the previous table before creating the next.
- `updateField` with a type change runs `ALTER COLUMN … USING TRY_CAST`. That makes the store action async: the store calls the engine, then sets state after it resolves. No DuckDB calls from components.
- Loading shows progress (the existing import status), and errors surface through the existing toast path.
- **Background start:** the home page, where files are picked, calls `getDb()` once the browser is idle. A cold start (about 3 s) then overlaps with the user choosing a file. If they're faster, the import just waits on the same promise.
- **Deploy note (not code):**
  - nginx must add `application/wasm` to `gzip_types` (7.7 MB instead of 34 MB) and pass through the `/duckdb/<version>/` immutable cache header.
  - Brotli would bring it to 5.2 MB, but it needs the ngx_brotli module, and compressing at maximum quality takes 133 s per install. Skipped until deployment shows it's needed.

**Review checkpoint:**
- Superstore loads with the same field list, types and roles as today.
- A CSV with `"1,200.50"` values gives a number field.
- The injection-header CSV loads and its column appears with its exact name.
- Re-uploading a second file replaces the first table.
- Loading a 1M-row CSV keeps the page responsive: the spinner animates and the UI stays clickable.

## Step 3 — Spec → SQL compiler, with a parity script

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/query/compile.ts`, `lib/query/sql.ts` (`quoteIdent`, `labelExpr`, `bucketExpr`), `lib/query/types.ts`, a scratch parity script.

**What the compiler produces.** Input: a `ChartPlan` plus filters. Output: `{ sql, params }` for each query kind:
- series: dimension × measure, optionally × color;
- panes: one query, with pane selection done inside the SQL;
- total: the card number;
- scatter points: LIMIT 5,000;
- distinct values: LIMIT 1,000;
- preview page: LIMIT/OFFSET.

**Rules carried over from today's JS:**
- **Color "Other" fold:** the 8 kept values are passed as parameters. `CASE WHEN label IN (…) THEN label ELSE 'Other' END`.
- **Panes:** the first 12 pane values in sorted order come from a subquery. A separate `COUNT(DISTINCT pane)` gives the "N of M" note.
- **Filters:** `labelExpr(field) IN (?, ?, …)` per filter, ANDed together, same as `applyFilters`.

**Parity check:**
- A scratch script runs every view from the existing test suites through both the JS path and the SQL path on Superstore, and diffs the output.
- It also covers the dataset with grouped numbers and null dates.

**Review checkpoint:**
- The parity diff is empty for all views.
- Every generated SQL string contains no raw field name: grep the compiler for template-string interpolation of `field.name`.
- A filter value containing `'` returns the right rows.

## Step 4 — Charts, filters and preview read from DuckDB

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `package.json` (`@tanstack/react-query`), [layout.tsx](../app/layout.tsx) or a client providers file, `lib/query/useChartData.ts`, `lib/query/useDistinctValues.ts`, [ChartRenderer.tsx](../components/charts/ChartRenderer.tsx), [PieChart.tsx](../components/charts/PieChart.tsx), [FilterShelf.tsx](../components/builder/FilterShelf.tsx), [Workspace.tsx](../components/builder/Workspace.tsx), [DataSourceTab.tsx](../components/workbook/DataSourceTab.tsx).

- Add the QueryClient provider (`retry: 0`, because a SQL error won't fix itself on retry).
- Replace every current reader of `dataset.rows` (verified list):
  - ChartRenderer: filters, colour scale, series, panes, scatter, card, filter description.
  - PieChart: full-data colour ranking.
  - FilterShelf: checklist values.
  - Workspace: a new filter's initial include list.
  - DataSourceTab: preview, which becomes paginated.
- Loading states:
  - First load: the chart area shows a skeleton.
  - Shelf changes: the previous chart stays, dimmed, until the new result arrives.
  - A query error shows in the chart area with the message, not a blank chart.
- Dashboard tiles run their own queries. Same keys mean shared cache, so a sheet and its tile don't query twice.

**Review checkpoint:**
- The full existing suite passes on the production build: demo 9/9, dryrun, card, dash2, charts1–3, panes, panes2, tabs, toolbar, marks.
- Rapidly dragging pills on and off never shows a stale chart at the end.
- A 1M-row file: a shelf change repaints in under 1 s, and the filter checklist on Order ID shows 1,000 values with a note.

## Step 5 — Delete the JS path

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** [aggregate.ts](../lib/data/aggregate.ts), [filter.ts](../lib/data/filter.ts), [buildDataset.ts](../lib/data/buildDataset.ts), [csv.ts](../lib/loaders/csv.ts), `package.json` (drop `papaparse` and `@types/papaparse`), the parity script.

- Delete `aggregateSeries`, `aggregatePanes`, `aggregateTotal`, `applyFilters` and `distinctValues`.
- Keep only what still has a caller: `toLabel`, `formatBucket`, and the types.
- Remove Papa Parse.

**Review checkpoint:**
- `grep -r "dataset.rows"` returns nothing.
- The full suite passes again.
- The bundle no longer contains papaparse.

## Out of scope (deliberately)

Server-side DuckDB, OPFS persistence, multiple data sources and joins, Parquet upload, and every Phase 2 brief feature (COUNTD, Median, range filters, Top N, date parts, nested-pane labels, Size/Detail/Tooltip). Those come after this, on top of the compiler.
