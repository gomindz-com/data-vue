# Several tables in one data source: phase 2 query planner

Charts over related tables where a table can have several rows per key, as in Tableau's relationships: Staff → Movements (several movements per staff member) or Facilities → Establishment, with no double counting. Each measure is totalled over the rows of its own table. The other tables a chart needs are joined to it along the relationship tree, and when a join repeats the measure's rows, each row is counted once per mark. Phase 2 of `docs/MULTI_TABLE_PLAN.md`. Phase 1 (`docs/MULTI_TABLE_IMPL_PLAN.md`, steps 1–7) built the data source model and relationships UI. This plan is the query side, in `lib/query`. Built in 6 steps; stop after every step for review, do not batch steps.

Test cases: the MOH workbook (`scripts/gen-moh-small.mjs`, `e2e/fixtures/moh-small.xlsx`: Staff, Facilities, Cadres, Movements) and the 1M related files (`scripts/gen-related.mjs` → `e2e/.tmp/related/`).

## Agreed decisions (do not relitigate)

- **One chart can mix measures from different tables** (user, 2026-12-17). Example: SUM(Monthly_Salary) from Staff as bars, with COUNT of Movements on Label. Each table's measures come from a query over that table, and the results are joined on the marks.
- **Every table gets an automatic `<Table> (Count)` measure** (user, 2026-12-17): the number of that table's rows per mark. The query side is this plan. The Data pane field is the Data Source session's (step 5).
- **A measure is totalled once per row of its own table, per mark.** When a join repeats those rows, the query keeps one copy per row and mark before aggregating. So SUM, AVG, MEDIAN, MIN, MAX, COUNT and COUNTD are all correct, not just the ones that re-aggregate.
- **Overlapping groups are expected, as in Tableau.** A staff member with two movement types counts in both Movement Type groups, so the groups can add up to more than the total. The grand total comes from its own query (step 5). A pie, a stacked total or a treemap by such a field gets a note, not a block.
- **Unmatched rows stay.** A measure row with no match in a dimension's table counts under "(empty)": the measure's table LEFT JOINs outward. There's no "all records match" setting.
- **The primary measure decides which marks exist.** Other measures' results LEFT JOIN onto it. A mark where only the Label measure has data isn't drawn.
- **Filter value lists come from the field's own table**, so a facility with no staff is still listed. A dimension filter keeps the measure rows that reach a kept value through the joins, so filtering Movement_Type = Exit keeps staff who have an Exit movement.
- **Only the tables a chart needs are joined:** the measure's table, the tables of its dimensions and filters, and any tables in between on the tree. A chart on one table reads that table directly (`FROM "t_1"`), never the `data` view.
- **A one-table chart gives exactly the results it gives today.** The existing `lib/query` unit tests and `e2e/charts.spec.ts` run unchanged against a one-table model.
- **A row-level scatter plot (Aggregate Measures off) across a join that repeats rows is refused**, with a note. One point per row has no single meaning there.
- **Ownership:** `lib/query/*` and the chart side are this session's. `lib/dataSource.ts`, `lib/duckdb/load.ts` and the Data Source UI belong to the Data Source session. That session keeps `data` as a preview view for all-unique trees; nothing in `lib/query` reads it once step 3 lands.

## Conventions for this module

- Matches the existing query code (`lib/query/compile.ts`, `lib/query/sql.ts`): one exported function per kind of query, returning `Query = { sql, params }`. Identifiers only through `quoteIdent`, values only as `?` parameters. Table names come from the model (`t_<n>`), never from user text.
- New pure modules sit next to them: `lib/query/model.ts` (the model and join paths) and `lib/query/grouped.ts` (the grouped query builder), each with a `.test.ts` that runs against DuckDB through `test/duckdb.ts`, like `compile.test.ts`.
- The model is built from the store's `dataSource` (`lib/dataSource.ts` types: `DataSource`, `Relationship` with `parentUnique` and `childUnique`, `viewColumns`, `treeOrder`). `lib/query` imports those types and must not change them; any change is asked for by message.
- Every relation the planner builds exposes columns under their view names (`"t_3"."Region" AS "Region (Facilities)"`), so the existing helpers in `sql.ts` (`groupExpr`, `aggExpr`, `filterExpr`, `labelExpr`) keep working unchanged.
- Query keys don't change shape: `version` already goes up on every table, relationship or column change (`load.ts` `replaceSource`).
- Format touched files with `npx prettier --no-config --print-width 100`.

## Non-negotiables (check on every step)

- **No double counting.** Whenever the joins for a measure can repeat its table's rows, the inner select is `DISTINCT` over the table's `rowid` plus the mark's grouping expressions (after date bucketing), never over raw columns. A raw date would let two movements in the same month count a staff row twice.
- **Aggregate in DuckDB.** No JS sums over rows. The status-bar total in a repeating view is its own SQL query.
- **Join only what's needed**, so the 1M related check stays near the one-table time.
- **One-table output is unchanged.** Every existing `compile.test.ts` case passes with no edits other than the model argument.
- **Parameter order.** A query built from several subqueries concatenates params in SQL order. Each step has a test with a Color "Other" fold and a filter in more than one subquery.
- **No new caches.** The chart cache stays in TanStack Query, keyed as now.

## How a query is built

```
measure table T ──LEFT JOIN──▶ tables of dims / filters, along the tree path
        │
        ▼
inner:  SELECT [DISTINCT] T.rowid AS __row, <group exprs> AS label/series/pane/dN,
               <T's measure columns>
        FROM <joined tables> WHERE <dimension filters>           (DISTINCT only if a join repeats T's rows)
        │
        ▼
per table: SELECT <group cols>, <aggregates of T's measures> FROM inner GROUP BY ALL
        │
        ▼
marks:  primary table's result LEFT JOIN each other table's result
        ON group cols IS NOT DISTINCT FROM; measure filters become WHERE here
```

- **A join repeats T's rows** when the path from T goes from parent to child across a relationship with `childUnique: false`, or from child to parent across one with `parentUnique: false`.
- **Dimension-only columns** (Tooltip dimensions with their "*" rule) come from a subquery over the primary relation plus their own table. That subquery is never deduplicated: it only uses COUNT(DISTINCT) and MIN, which repeats can't change.

## Step 1 — The model and join paths

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/query/model.ts` (new), `lib/query/model.test.ts` (new), `test/duckdb.ts` (a helper that loads several CSVs as `t_1`, `t_2`, … and returns a `DataSource`).

- `type Model = { source: DataSource; columns: ViewColumn[] }`. `modelOf(source)` builds it once, and `oneTableModel(fields, table = "data")` serves tests and the single-table case.
- `relationFor(model, { base: tableId | null, fields: Field[] }): { sql: string; repeats: boolean }`. It finds every table the fields live in, takes the union of their tree paths from `base`, and LEFT JOINs outward from `base` in path order. It projects `base.rowid AS __row` and each field under its view name. `base: null` (dimension-only use) roots the join at the tables' lowest common ancestor.
- `repeats` is true when any edge on the path repeats rows, per "How a query is built".
- Paths use only `treeOrder(source)`, the relationships reachable from the main table, never `source.relationships` directly. A relationship left behind by unrelating a parent stays saved but isn't reachable, so it isn't joined. `SourceTable.parentId` is the canvas layout and isn't read here.
- `tableOf(model, field)` gives a field's table id, and fails loudly for a field not in the model or in a table that isn't reachable.
- Tests on MOH-shaped tables:
  - Staff + Facilities joins those two only.
  - Staff + Cadres + Movements joins three, with `repeats` true.
  - A column renamed in the view (`Region (Facilities)`) projects under its view name.
  - A one-table model gives `FROM "t_1"` with no join.

**Review checkpoint:**
- A Facilities measure with a Staff dimension: the path walks child to parent, and `repeats` follows `parentUnique`.
- The same relation built twice gives the same SQL string, because the cache key relies on it.
- No `data` in any generated SQL for a model with two or more tables.

## Step 2 — The grouped query builder

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/query/grouped.ts` (new), `lib/query/grouped.test.ts` (new).

- Signature:

  ```ts
  groupedQuery(model, {
    groups: { alias: string; expr: (f) => string; field: Field }[],
    measures: { alias: string; field: Field; agg: AggFn }[],
    filters,
    fields,
    having?: MeasureFilter[],
    dateChecks?: string[],
  }): Query
  ```

  It returns one row per group combination, with one column per measure alias.
- Measures are grouped by table. Each table's part follows "How a query is built": inner select, aggregate per group, then LEFT JOIN onto the primary (first measure's) table. Measure filters (`having`) become measures with aliases `mf0, mf1, …` and are tested in the outer WHERE, so a filter on another table's measure works.
- Group expressions are evaluated in the inner select (after bucketing) and carried as plain columns, so `GROUP BY` and `DISTINCT` see the bucket, not the raw value.
- Tests (MOH):
  - SUM(Monthly_Salary) by Movement_Type equals a hand-written per-staff-distinct query, and is lower than the naive join's.
  - AVG, MEDIAN and COUNTD by Movement_Type match the hand-written values.
  - Two movements in one month for one staff member count that staff member once in that month.
  - SUM(Salary) with COUNT(Movement_ID) on the same marks: each matches its own single-table query.
  - A measure filter on Movements' count drops marks.
  - A one-table model gives the same rows as today's `compileSeries` for the same input.

**Review checkpoint:**
- Run the "naive join vs grouped" test and see the gap.
- Params come out in SQL order: test with a Color fold (`?` in each table's subquery) plus a values filter.
- A group with no primary-measure rows doesn't appear, even when the Label measure has data there.

## Step 3 — The chart queries on the builder

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Review with extra care:** this replaces the SQL behind every chart.

**Files:**
- `lib/query/compile.ts`
- `lib/query/queries.ts`
- `lib/query/compile.test.ts`: the model argument only.
- `components/charts/ChartRenderer.tsx`, `components/charts/PieChart.tsx`, `components/builder/FilterShelf.tsx`, `components/builder/useAddFilter.ts`, `components/builder/DateLevelSelect.tsx`: pass `model`.

- `Source` (`compile.ts` line 29) gains `model: Model`.
- `compileSeries`, `compilePanes`, `compileTotal` and the aggregated branch of `compileScatter` become calls to `groupedQuery`, with their current output columns (`label`, `series`, `value`, `shade`, `mark_label`, `pane`, `x`, `y`, `size`, `dN`, `total`) unchanged. `shape.ts` doesn't change.
- `compileRowCount` counts the primary measure table's rows that pass the filters: `count(DISTINCT __row)` over its relation.
- `compileDistinct(model, field, grain)` and `compilePaneNames` read the field's own table only.
- `chartOptions`, `distinctOptions` and `pieRankingOptions` take `model`. Their query keys are unchanged, since `version` covers it.
- Callers build the model once with `useMemo(() => modelOf(dataSource), [dataSource])` from the store.
- Tooltip measures go through `groupedQuery` like any measure. Tooltip dimensions keep the current `tooltipColumns` SQL over the primary relation for now; step 5 moves them.

**Review checkpoint:**
- `npx vitest run`: every existing `compile.test.ts` case passes with only the model argument added.
- `e2e/charts.spec.ts` 29/29 on a one-table file.
- MOH: Salary by Region (Facilities) matches a hand check. Salary by Movement_Type doesn't double count.
- 1M related: SUM(Sales) by Division takes about the one-table time (step 6 of phase 1 measured 2.5 s), not 6.5 s.

## Step 4 — Filters across tables

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/query/sql.ts` (`filterWhere` line 92 onward), `lib/query/grouped.ts`, tests.

- Values, dates and exclude filters on another table's field: that table joins the inner relation of every measure table, and the condition sits in the inner WHERE, before DISTINCT.
- Top N (`sql.ts` line 120 onward): today it ranks with a subquery over `TABLE`. It becomes a `groupedQuery` with one group (the filter field) and one measure (`by`), so `by` can come from another table and is deduplicated the same way. The "ranks inside every values filter above" rule stays.
- `compileDistinct` stays unfiltered (the full list), as today.
- Tests:
  - Movement_Type = Exit keeps exactly the staff with an Exit movement, once each.
  - Top 2 facilities by SUM(Salary) when Facility_Name is in Facilities and Salary is in Staff.
  - An exclude filter on a Movements field.
  - A date range on a Movements date.

**Review checkpoint:**
- A filter on a table that isn't otherwise on the shelves adds that table, and only that table, to the joins.
- The Top N ties-by-label rule still gives the same N values on every run.

## Step 5 — Tooltip dimensions, Count measures, totals and notes

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:**
- `lib/query/grouped.ts`, `lib/query/model.ts`
- `lib/query/queries.ts`, `lib/query/types.ts` (`ChartView`)
- `components/charts/useChartStatus.ts`, `components/charts/chartNotes.ts`
- Data Source session, by message: `lib/dataSource.ts` `viewColumns` adds one virtual column per table.

- **Tooltip dimensions** become their own subquery: the primary relation plus the dimension's table, grouped by the marks, with the "*" rule. It is LEFT JOINed on like a measure.
- **Count measures.** `viewColumns` gains `{ name: "<Table> (Count)", tableId, column: null, field: { type: "number", role: "measure" } }` per table. The Data Source session adds it and chooses where it shows in the Data pane. `relationFor` projects a `null` column as `1`, and its default aggregation is SUM. The test is Movements (Count) by Region (Facilities) against a hand count.
- **Totals in a repeating view.** When the primary relation repeats rows and the aggregation adds up, `ChartView` gains `total: number | null`, from `compileTotal` with the same filters. `useChartStatus` shows it instead of adding up the marks. One-table views keep adding the marks, as today.
- **Notes.** `ChartView` gains `notes: string[]` from the planner:
  - A pie, a stacked total or a treemap whose Color or dimension repeats rows: "<field> repeats <table> rows: slices can overlap."
  - A row-level scatter across a repeating join is refused: "Turn Aggregate Measures on: <x> and <y> are in tables that don't match row for row."

  `chartNotes.ts` adds them.

**Review checkpoint:**
- The status-bar total for Salary by Movement_Type equals the plain Salary total, not the sum of the marks.
- A Count measure renames and drops correctly through `viewChanges` (Data Source session's test).
- A one-table view shows no new notes and no total query.

## Step 6 — End to end and scale

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `e2e/relationships.spec.ts` (chart cases, coordinated with the Data Source session) or a new `e2e/multitable.spec.ts`; `e2e/helpers.ts` if needed.

- MOH in the browser:
  - Relate Staff → Movements (repeating).
  - Salary by Movement_Type shows the deduplicated values.
  - Movements (Count) by Facility_Name, then a Movement_Type filter.
  - Salary bars with Movements (Count) on Label.
- 1M related (`e2e/.tmp/related`, behind `npm run test:e2e:big`): time three charts with one, two and three tables related, and record the numbers in this file.
- Retire `TABLE` from `lib/query` where it remains (tests use `oneTableModel`). Tell the Data Source session that `data` is preview-only.

**Review checkpoint:**
- Every browser suite passes.
- The 1M numbers show a one-table chart unchanged and an unused lookup costing nothing.
- `grep -n '\bdata\b' lib/query/*.ts` finds no table reference.

**Results (2026-12-17, `e2e/big-related.spec.ts`, local 4-core machine, two runs):** time from dropping Sales on Rows to the repainted status bar, after an untimed warm-up chart.
- One table, nothing related: 287 ms, 373 ms.
- One table, three lookups related but unused: 546 ms, 345 ms (no join is built; the gap is run-to-run noise).
- Two tables (orders, products): 350 ms, 408 ms.
- Three tables (orders, products, customers): 479 ms, 501 ms.

## Out of scope (deliberately)

Unions, physical joins and the join editor; "all records match" and other relationship performance options; LOD expressions and calculated fields across tables; changing which table is the main one; saving the model (the backend's job).
