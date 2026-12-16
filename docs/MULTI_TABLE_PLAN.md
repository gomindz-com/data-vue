# Several tables in one data source: design for the spec v2 meeting

Today a data source is one table: adding a file replaces it. The brief asks that adding a file adds a table, every Excel sheet can become a table, and tables are related on matching fields without double counting. This document proposes the shapes and a two-phase path for the lead and the chart-builder owner to agree. **No code until it is agreed.** Step 3 of `DATA_SOURCE_PLAN.md`.

## How the app works today (verified)

- DuckDB holds one table, `data` (`TABLE` in lib/query/sql.ts:10). Every compiler in lib/query/compile.ts reads `FROM ${TABLE}` (9 places) and names columns only through `quoteIdent(field.name)`.
- The workbook knows one `Dataset { name, fields, rowCount, version }` (lib/types.ts). Pills, filters and Top N refer to fields by bare name (lib/spec.ts `Pill.field`).
- Loading a file calls `setDataset`, which starts a fresh workbook (store/useWorkspace.ts).
- Excel: every sheet is listed; one loads at a time as `data` (lib/loaders/excel.ts keeps the workbook in memory).

## Proposal in one line

Keep `data` as the name the charts read, and make it a DuckDB **view** over the data source's tables. Phase 1 joins lookup tables onto one main table row by row, which can never double count by construction. Phase 2 adds the brief's full relationships (each table totalled at its own level before joining) inside the compiler.

```
 orders.csv ─┐                       phase 1:  CREATE VIEW data AS
             ├─ relationship ─┐        SELECT o.*, r.Manager, r.Target_GMD
 regions.xlsx┘  (Region)      │        FROM t_orders o
  sheet "Regions"             │        LEFT JOIN t_regions r ON o.Region = r.Region
                              ▼
                     charts read "data", unchanged
```

## Shapes (from the brief's Workbook model, trimmed to what phase 1 uses)

```ts
interface DataSource {
  id: string;
  name: string;
  tables: Table[];
  mainTableId: string;               // phase 1: the table whose rows the view keeps
  relationships: Relationship[];
}
interface Table {
  id: string;                        // also the DuckDB table name: t_<id>
  name: string;                      // "orders" or "Regions" (Excel sheet)
  source: { file: string; sheet?: string };
  fields: Field[];
}
interface Relationship { left: string; right: string; on: { left: string; right: string }[] }
```

- `Dataset` stays what the charts receive: `fields` becomes the view's fields, `rowCount` the view's rows, `version` bumps when any table or relationship changes. So lib/query/* and components/charts/* need no change in phase 1.
- `Field` gains one optional property, `table?: string` (the table it came from), so the Data pane can group fields by table. This is the only change to a shared type and needs the chart-builder owner's agreement.

## Phase 1 — lookup tables (target: brief's 29 Jan)

- **Add a file** adds a table to the data source instead of replacing it; the Connections pane lists every table; a table can be removed on its own. Excel sheets are added one by one from the sheet list.
- **Main table**: the first table added. Its rows are the view's rows.
- **Relate** a table to the main table on one or more field pairs; the app suggests pairs with matching names, the user confirms. Phase 1 allows only relationships to the main table (a star), not chains.
- **No double counting, checked before it is saved**: the related table must have at most one row per key (`SELECT count(*) = count(DISTINCT key) FROM t_x`). If not, the relationship is refused with the reason ("Regions has 3 rows for West Coast"), because a row-level join would repeat main-table rows and inflate every sum. Many-to-many waits for phase 2.
- **The view**: `CREATE OR REPLACE VIEW data AS SELECT main.*, <lookup columns except the keys> FROM main LEFT JOIN ...`. A lookup column whose name clashes with a main-table column is exposed as `"<name> (<table>)"`.
- **Unrelated tables** are listed but not in the view, so their fields are greyed in the Data pane with "Relate this table to use its fields".
- **Lookup measures** (a regional target): a LEFT JOIN repeats them per main-table row, so SUM would be wrong. Phase 1 marks lookup-table number fields as dimensions by default and the Data pane explains why. Only MIN, MAX and COUNTD of them stay correct (repeated rows don't change a distinct count): AVG weights each lookup row by how many main rows match it (a region with 900 orders counts 900 times), and COUNT counts main rows.
- Existing flows keep working: formats (step 2) act on view fields. Rename and type change both write to a table, and DuckDB can't `ALTER` a view: each must alter the owning table (main or lookup) and then rebuild the view. Today they run `ALTER TABLE data RENAME COLUMN` (lib/duckdb/load.ts) and `ALTER TABLE data ALTER ... TYPE` (lib/duckdb/schema.ts); both move when phase 1 lands.

## Phase 2 — full relationships (the brief's model)

- Relationships between any tables, any cardinality.
- The compiler stops reading a flat `data` for related views. Each measure's own table is aggregated straight to the view's dimensions, with dimensions from other tables brought in row-level along many-to-one paths, so a measure is totalled once per row of its own table, never per joined row.
- Why not "total per table, then join and total again": only SUM, COUNT, MIN and MAX re-aggregate correctly from partials. AVG would need sum and count carried separately, and MEDIAN and COUNTD can't be rebuilt from partials at all.
- What the planner must place, beyond the measures: dimension filters on another table's field, measure filters (HAVING), Top N subqueries, and the Tooltip "*" rule (a dimension with several values per mark).
- Views that use one table keep compiling exactly as now: the planner only changes SQL when the shelves draw on two or more tables. The lib/query unit tests and the browser suites are the guard.
- This lives in lib/query, owned by the chart builder; it needs its own plan.

## Impact on other workstreams

- Chart builder: none in phase 1 beyond the optional `Field.table`; phase 2 is mostly theirs.
- Data preparation editor (12 Mar): prep steps apply per table before the view is built, which matches the brief's `Table.prepSteps`.
- Save/load (backend): the `DataSource` shape above is what gets saved; files are re-opened by the user or uploaded to R2 later.
- Calculated fields: a formula may reference fields of related tables only once phase 2 exists.

## Open questions for the lead

1. Is "main table + lookups" (phase 1) acceptable as the 29 Jan deliverable, with full relationships after? Or is many-to-many needed for the demo data?
2. When two tables share a field name that isn't a key, is `"Region (Regions)"` the naming we want, or should the user pick?
3. Does a workbook ever need two separate data sources (Tableau allows several, with blending)? This design assumes one data source per workbook.
4. Adding a second file: should it ask "Add to this data source" vs "Start a new workbook", or always add?
5. Where do relationships get edited: a model canvas (brief) or a simple "Relate to…" dialog first? The dialog is cheaper for phase 1.

## Review checkpoint

- The lead and the chart-builder owner agree the shapes, the `Field.table` addition, and the phase split, then this becomes an implementation plan with steps.
