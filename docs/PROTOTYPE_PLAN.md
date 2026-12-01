# Datavue prototype plan: demo on Friday 4 December 2026

Written 30 November 2026. This plan covers the four days left before the demo. The full product plan lives in the brief (`../BI Tool Project - Tableau Teardown and Developer Brief.html`).

## What the demo has to prove

A user drops in a CSV, drags fields onto shelves, and gets the right chart in under a minute, all in the browser with no server.

## Decisions already made

- **Charts:** we keep our own SVG charts (`components/charts/`). We are not adopting Vega-Lite, now or later.
- **Queries:** aggregation stays in TypeScript (`lib/data/aggregate.ts`) for the demo. DuckDB-WASM comes in after the demo (see "After the demo" below).
- **The view spec is the contract.** Shelves produce one small JSON object, and everything downstream reads only that object. When DuckDB arrives, it turns the same object into SQL and the UI doesn't change.

## Where we are today

| Demo requirement | Status | Notes |
|---|---|---|
| CSV upload and preview | Done | Excel and JSON also work |
| Fields split into dimensions and measures | Done | The user can change a field's type or role |
| Drag onto Columns and Rows | Done | `components/builder/Shelf.tsx` |
| SUM, AVG, COUNT | Partly done | One setting for the whole view (`store/useWorkspace.ts`). It needs to be per pill |
| Automatic bar, line or scatter | Partly done | `lib/charts/pickChart.ts` uses only the first dimension and first measure. Other combinations show nothing and don't say why |
| Colour by a field | Done | The Color shelf accepts measures, but they are silently ignored |
| One filter on a dimension | Missing | There's no Filters shelf |
| Dates grouped by month | Missing | Dates group by exact day, so "Sales by month" isn't possible |
| Three sample datasets | Partly done | Two of the three are the same 20 rows, and none has a Segment column, which the reference charts need |

## The view spec

Agree this shape first. Every task below builds on it.

```ts
// lib/spec.ts
export type AggFn = "sum" | "avg" | "count";
export type DateGrain = "year" | "month" | "day";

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
};
```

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

## Day by day

| Day | Work | End-of-day check |
|---|---|---|
| Mon 30 Nov | Agree on this plan and the view spec. Tasks 1 and 6 (dataset script) | Charts render from the new store |
| Tue 1 Dec | Tasks 2 and 3 | Reference charts 1 to 3 work |
| Wed 2 Dec | Tasks 4 and 5 | Reference charts 4 and 5 work. **If the filter isn't working by the end of Wednesday, cut it** |
| Thu 3 Dec | Run through the five reference charts, fix bugs, P2 polish | Each chart built in under a minute, from a fresh page load |
| Fri 4 Dec | Morning dry run, last fixes, demo | — |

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

About 5 minutes. Before you start: open the app in a fresh tab, light theme, browser zoom 100%. Have `superstore-gm.csv` on the desktop as a backup for step 1.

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

**8. Wrap up (30 s)**
- Next: DuckDB for much bigger files, then dashboards (weeks 4 to 6), then database connectors.

**If something goes wrong**
- A drag misses the shelf: drag again. Nothing breaks.
- Wrong field on a shelf: click its ×, or use **Undo**.
- Anything stranger: click the home icon and reopen the sample. Every chart takes under a minute to rebuild.

## Not in the demo

Dashboards, saving, sign-in, sharing, database connectors, calculated fields, Show Me, size/label/tooltip on the Marks card, range, date and top-N filters, more than one sheet, maps, and DuckDB-WASM.

## After the demo

1. **DuckDB-WASM (weeks 2 to 3).** Load the CSV into DuckDB, write `specToSql(spec: ViewSpec)` that produces `SELECT … GROUP BY …` with `WHERE` filters and `date_trunc` for date grains, and return the existing `Grouped` shape so the charts don't change. Keep the TypeScript engine until the DuckDB results match it on the five reference charts.
2. Blue (discrete) and green (continuous) pills, Show Me, and the rest of the Marks card, as the brief sets out.

## Open questions

- Who owns each task? The brief gives data work to Sanna, but with DuckDB deferred, tasks 1, 3 and 5 are TypeScript on the frontend. Settle this at the check-in today.
- Should a scatter plot aggregate like Tableau does (SUM per mark, split by a dimension on Detail) or stay one point per row? This plan keeps one point per row for the demo.
