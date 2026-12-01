# Datavue prototype plan: demo on Friday 4 December 2026

Written 30 November 2026. This plan covers the four days left before the demo. The full product plan lives in the brief (`../BI Tool Project - Tableau Teardown and Developer Brief.html`).

## What the demo has to prove

A user drops in a CSV, drags fields onto shelves, and gets the right chart in under a minute, all in the browser with no server.

## Decisions already made

- **Charts:** we keep our own SVG charts (`components/charts/`). We are not adopting Vega-Lite, now or later.
- **Queries:** aggregation stays in TypeScript (`lib/data/aggregate.ts`) for the demo. DuckDB-WASM comes in after the demo (see "After the demo" below).
- **The view spec is the contract.** Shelves produce one small JSON object, and everything downstream reads only that object. When DuckDB arrives, it turns the same object into SQL and the UI doesn't change.

## Status (1 December, evening)

**Everything in the demo scope is built and passing.** Tasks 1 to 6 and the P2 polish are done, and the five reference charts plus the demo script below pass in an automated run against the production build.

Added since the plan was written, at the request of the boss's Tableau reference screenshots:

- Tableau Desktop layout: Connect sidebar, Data Source page (connections, canvas, fields grid, data grid), sheet with Data pane, Filters and Marks cards, shelves, Show Me, sheet tabs and a status bar.
- Marks card: mark type menu (Automatic, Bar, Line, Circle) and a Color popover (one mark color, opacity).
- Show Me with five chart types, undo and redo, swap Rows and Columns, clear sheet.
- Resizable panes, dark mode, thin scrollbars.
- File loading hardened: empty files show an error, ragged CSV rows keep every column, and numbers written as "1,200.50" load as numbers.
- Multiple worksheets (see [WORKSHEETS_PLAN.md](../WORKSHEETS_PLAN.md)): add, rename, duplicate and delete sheets from their tabs, one undo history for the whole workbook.

## The view spec

Every task below builds on this shape. As built (1 Dec), in `lib/spec.ts`:

```ts
export type AggFn = "sum" | "avg" | "count";
export type DateGrain = "year" | "month" | "day";
export type MarkType = "auto" | "bar" | "line" | "circle";

export type Pill = {
  field: string;        // field name in the dataset
  agg?: AggFn;          // measures only; defaults to "sum"
  grain?: DateGrain;    // date dimensions only; defaults to "month"
};

export type ViewSpec = {
  columns: Pill[];
  rows: Pill[];
  color: Pill | null;
  filters: { field: string; include: string[] }[]; // dimension filters only
  mark: MarkType;           // Marks card type; "auto" lets the chart rules pick
  markColor: string | null; // one color for all marks when Color is empty
  opacity: number;          // 0 to 100
};
```

`mark`, `markColor` and `opacity` are presentation only; `specToSql` will ignore them.

The pipeline reads the spec from left to right, and each step is a pure function:

```
ViewSpec + Dataset
  → applyFilters      (lib/data/filter.ts, new)
  → pickChart         (lib/charts/pickChart.ts, reads ViewSpec)
  → aggregateSeries   (lib/data/aggregate.ts, per-pill agg and date grain)
  → SVG chart         (components/charts/*)
```

After the demo, `applyFilters` and `aggregateSeries` are replaced by a single `specToSql(spec)` run in DuckDB, which returns the same `Grouped` shape.

## Tasks

The order is priority order. The cut rule from the brief applies: if the week slips, the filter and colour are cut first, never the core loop.

### P0: core loop (must ship)

**1. Move the store to the view spec**
- Add `lib/spec.ts` with the types above.
- `store/useWorkspace.ts` holds a `ViewSpec` instead of `shelves: Record<ShelfId, Field[]>` and the global `agg`.
- Actions: `addPill(shelf, field)`, `removePill(shelf, field)`, `updatePill(shelf, field, patch)`, `setFilter(field, include)`, `removeFilter(field)`.
- When a field's type or role changes (`updateField`), drop the `agg` or `grain` from its pills if they no longer apply.
- Done when: the existing bar, line and scatter charts still render from the new store.

**2. Aggregation on each pill**
- Clicking a measure pill opens a menu: SUM, AVG, COUNT.
- The pill label reads `SUM(Revenue)`, and the axis title uses the same text.
- Delete `components/builder/AggregationPicker.tsx`.
- Done when: SUM(Revenue) and AVG(Profit) can be on the view at the same time with the right numbers.

**3. Group dates by year, month or day**
- A date pill defaults to **month**. Its menu offers Year, Month and Day.
- Bucket keys are `2026`, `2026-01` and `2026-01-05`, sorted in time order. Axis labels are formatted as `2026`, `Jan 2026` and `5 Jan 2026` (`lib/data/format.ts`).
- Done when: Order Date on Columns with SUM(Sales) on Rows draws one line point per month.

**4. Make `pickChart` follow the spec, and explain empty views**
- The rules don't change: dimension + measure → bar, date + measure → line, measure + measure → scatter.
- Also support the swapped layout: a dimension on Rows with a measure on Columns gives a horizontal bar chart. If that's too much for this week, show a hint telling the user to swap the shelves.
- Any combination we don't support yet shows a sentence saying what to drop where, never a blank area.
- The Color shelf accepts dimensions only. Dropping a measure there shows a toast.
- Done when: every combination of one or two fields on Columns and Rows gives either a chart or a clear hint.

### P1: demo scope (cut first if time runs out)

**5. Filters shelf**
- Add a fourth drop zone, **Filters**, which accepts dimensions only.
- Dropping a field opens a checklist of its distinct values, all ticked, with "Select all" and "None". Clicking the pill later reopens the list.
- Filters apply to the rows before aggregation, and to scatter points as well.
- If a filter removes every row, the view says "No data matches the filter" instead of drawing empty axes.
- Done when: reference chart 5 below works.

**6. Demo dataset**
- Add `public/samples/superstore-gm.csv`: our own dataset with the same columns as Superstore (Order Date, Region, Segment, Category, Sub-Category, Sales, Profit, Quantity), with Gambian regions and about 1,000 rows spread over 24 months. Generate it with a script and don't copy Tableau's file.
- Swap the duplicate `sales.xlsx` card for this dataset in `lib/samples.ts`. That gives three different datasets: Superstore-style, Sales and Orders (nested JSON).
- Done when: all five reference charts can be built from it.

### P2: polish (only if P0 and P1 are finished)

- Remove the duplicate "no dataset" redirect in `components/builder/Workspace.tsx`. `WorkbookShell` already handles it.
- Format numbers on axes and in the legend with thousands separators and short forms such as 1.2K and 3.4M.
- Test speed with a 50,000-row CSV. If dragging feels slow, wrap the pipeline in `useMemo` keyed on the spec and look at `aggregateSeries`.
  - **Done 1 Dec (Chrome, production build):** open file 0.7 s; bar, color and line charts under 0.1 s each; scatter first draw 1.3 s (50,000 SVG circles); scatter hover about 35 ms per move. Good enough for the demo. After the demo: draw large scatters on a canvas, or keep the hover layer in its own SVG.

## Remaining days

| Day | Work |
|---|---|
| Wed 2 Dec | No new features. Fix only what the human run-through finds. |
| Thu 3 Dec | Human dry run of the demo script below, timed. **Code freeze at the end of the day.** |
| Fri 4 Dec | Demo-day checklist (below), one morning run-through, then the demo. |

## Acceptance tests: the five reference charts

Build these with `superstore-gm.csv`, starting from the start page each time. Each one must take under a minute.

| # | Chart | Steps | Expected result |
|---|---|---|---|
| 1 | Sales by category | Category → Columns, Sales → Rows | Bar chart, one bar per category, Y axis titled `SUM(Sales)` |
| 2 | Sales by month | Order Date → Columns, Sales → Rows | Line chart, one point per month in time order |
| 3 | Sales against profit | Sales → Columns, Profit → Rows | Scatter, one point per row |
| 4 | Sales by region coloured by segment | Region → Columns, Sales → Rows, Segment → Color | Grouped bars per region, one colour per segment, with a legend |
| 5 | Chart 4 filtered to one segment | Chart 4, then Segment → Filters, untick all but Consumer | Only the Consumer bars are left; the totals match a manual check |

Also check:
- Changing Sales to AVG updates both the bars and the axis title.
- Removing every pill returns the view to its empty-state hint.
- Loading a new file clears all shelves and filters.

**Dry run 1 Dec (automated, production build): all 5 charts and all 3 checks pass.** Totals match the CSV: all sales 10,485,494.85; Consumer only 5,455,449.56. The one-minute target still needs a human run-through; the script builds each chart in 2 to 5 seconds, including page load.

## Demo script

About 5 and a half minutes. Before you start: open the app in a fresh tab, light theme, browser zoom 100%. Have `superstore-gm.csv` on the desktop as a backup for step 1.

**1. Open the data (30 s)**
- Start page: drag `superstore-gm.csv` from the desktop onto the drop zone, or click **Sample - Superstore (Gambia)** in the Connect pane.
- Say: "The file never leaves the browser. There's no server and nothing is uploaded."

**2. Data Source page (30 s)**
- Point at the Fields grid: Datavue has sorted the columns into dimensions (blue) and measures (green) by itself.
- Point at the status bar: 9 fields, 1,000 rows.
- Click **Go to worksheet**.

**3. Chart 1: Sales by category (30 s)**
- Drag **Category** to Columns, then **Sales** to Rows. A bar chart appears.
- Hover a bar to show the tooltip. Point at the status bar total.

**4. Chart 2: Sales by month (30 s)**
- Click **Clear sheet** (eraser icon). Drag **Order Date** to Columns, then **Sales** to Rows.
- Say: "It recognised a date, so it drew a line, one point per month."
- Open the **MONTH(Order Date)** pill menu and switch to **Year**, then back to **Month**.

**5. Chart 3: Sales against profit (30 s)**
- Click **Clear sheet**. Drag **Sales** to Columns, then **Profit** to Rows.
- Say: "Two measures make a scatter plot." Point out the losses below zero.

**6. Charts 4 and 5: by region, colored, then filtered (1 min)**
- Click **Clear sheet**. Drag **Region** to Columns, **Sales** to Rows, then **Segment** onto the **Marks** card.
- Drag **Segment** onto **Filters**. Untick Corporate and Home Office, then click **Done**.
- Say: "The colors don't change when we filter. Consumer stays blue."

**7. Show Me, aggregation, undo (1 min)**
- In **Show Me**, click the horizontal bars thumbnail; the shelves swap. Click **Undo** to go back.
- Open the **SUM(Sales)** pill menu and pick **Average**. The bars and the axis title change.

**7c. A second worksheet (30 s)**
- Right-click the **Sheet 1** tab, then **Duplicate**. "Sheet 1 (2)" opens with the same chart.
- In **Show Me**, click **Horizontal bars**.
- Double-click the new tab, type **Sales by region**, press Enter.
- Click **Sheet 1**: the original is untouched.
- Say: "Each sheet is its own view of the same data. Dashboards will put sheets side by side."

**8. Wrap up (30 s)**
- Next: DuckDB for much bigger files, then dashboards (weeks 4 to 6), then database connectors.

**If something goes wrong**
- A drag misses the shelf: drag again. Nothing breaks.
- Wrong field on a shelf: click its ×, or use **Undo**.
- Anything stranger: click the home icon and reopen the sample. Every chart takes under a minute to rebuild.
- **Don't refresh the browser on the workbook.** The data lives only in the open tab, so a refresh goes back to the start page. If it happens, reopen the sample.

## Demo-day checklist

- [ ] Pull `main` and run the production build, not the dev server. In the `frontend` folder, run `npm ci`, then `npm run build`, then `npm start`, and open http://localhost:3000.
- [ ] Chrome, a fresh window, zoom 100%, light theme (press `D` to toggle), screen resolution set for the projector.
- [ ] `superstore-gm.csv` copied to the desktop as the drag-in file.
- [ ] Close other tabs and notifications.
- [ ] One full run of the demo script on the demo machine, start to finish.
- [ ] Laptop on power; a second browser window ready on the start page as a fallback.


## Not in the demo

Dashboards, saving, sign-in, sharing, database connectors, calculated fields, Size/Label/Detail/Tooltip on the Marks card, editing each value's color, range, date and top-N filters, reordering sheet tabs, maps, and DuckDB-WASM.

## After the demo

1. **DuckDB-WASM (weeks 2 to 3).** Load the CSV into DuckDB, write `specToSql(spec: ViewSpec)` that produces `SELECT … GROUP BY …` with `WHERE` filters and `date_trunc` for date grains, and return the existing `Grouped` shape so the charts don't change. Keep the TypeScript engine until the DuckDB results match it on the five reference charts.
2. Blue (discrete) and green (continuous) pills, more Show Me types, and the rest of the Marks card (Size, Label, Detail, Tooltip, per-value colors), as the brief sets out.
3. Keep the workbook across a browser refresh (store the dataset in IndexedDB), until saving to the backend arrives.
4. Line and Circle marks for horizontal charts; draw very large scatters on a canvas.
5. Split the files over 150 lines (`ChartRenderer.tsx`, `DataSourceTab.tsx`, `BarChart.tsx` and a few more) into smaller components.

## Open questions

- Should a scatter plot aggregate like Tableau does (SUM per mark, split by a dimension on Detail) or stay one point per row? This plan keeps one point per row for the demo. **Decided 1 Dec:** one point per row, and the pills on a scatter show the plain field name (`Sales`, not `SUM(Sales)`) with no aggregation menu. Revisit when Detail arrives on the Marks card.
