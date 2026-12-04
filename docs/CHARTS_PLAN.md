# More chart types: area, text table, pie, treemap, heatmap

Asked for before the demo: about 10 chart types instead of 7. Following Tableau, most new charts are **mark types** on the same shelves (Marks dropdown) with a Show Me thumbnail as the shortcut. Five are added: area, text table, pie (donut), treemap, heatmap (highlight table), for 12 in total.

Built in 3 steps. Stop after every step for review; do not batch steps. The demo script in [PROTOTYPE_PLAN.md](PROTOTYPE_PLAN.md) must pass after every step.

**Status (4 December): all 3 steps done.** Heatmap: the ramp ends are the reference blue's steps 100 and 700, mixed in OKLab per cell, reversed in dark mode; cell text flips ink at 65% of the ramp in light mode and 35% in dark. Earlier: Added at the user's request with Step 2: the Marks card **Label** encoding, Tableau's way to build a card. A measure on Label with Columns and Rows empty is a card; with only a dimension on Columns or Rows it is a text table; next to a chart it is ignored with a note (mark labels come later). Show Me Card now puts the measure on Label. Treemap, like pie, is SUM/COUNT only: folding the smallest into "Other" adds values, which is wrong for averages.

## Agreed decisions (do not relitigate)

- **The 5 charts above, built now, before the demo.** Histogram, box plot, map, dual axis and side-by-side bars are out.
- **Every step ships whole charts.** A mark type is added to the dropdown and Show Me in the same step as its renderer, so no step leaves a menu option that draws the wrong chart.
- **Each new chart is a mark type** (`area`, `text`, `pie`, `treemap`, `heatmap`), chosen in the Marks dropdown or by Show Me. Automatic never picks one; it keeps choosing bar / line / circle / scatter / card as today.
- **Which marks fit which view** (`marksFor`):
  - Dimension on Columns, measure on Rows: bar, line, area, circle, text; plus pie and treemap when Color is empty and the dimension is not a date; plus heatmap when Color holds a dimension.
  - Dimension on Rows, measure on Columns: bar, text; plus pie / treemap / heatmap under the same conditions.
  - Scatter: circle. Card: none.
  - A chosen mark that stops fitting (e.g. Color added to a pie) falls back to Automatic with a note naming the mark.
- **Area:** a filled line; with Color, one translucent area per value under its 2px line (not stacked).
- **Text table:** the dimension's values down the rows, one column per Color value (or the measure alone), an HTML table that scrolls; a total row when the aggregation is SUM or COUNT.
- **Pie (donut):** one slice per dimension value, colored by value from the full data. Past 8 values the rest fold into "Other". Offered for SUM and COUNT only (a pie of averages has no whole). Negative values are left out with a note.
- **Treemap:** one rectangle per value, area by the measure, one hue, labels inside when they fit. Negative values left out with a note.
- **Heatmap (highlight table):** the dimension across, the Color dimension down, each cell shaded on one sequential hue by the measure, value printed in the cell. The Color shelf keeps meaning "split by this dimension", as it does for stacked bars. The legend is a light-to-dark ramp of the measure.

## Conventions for this module

- Chart components live in `components/charts/<Name>Chart.tsx`, custom SVG, sized by `ChartFrame` like the existing ones; text table is HTML.
- Mark names shown to users come from one `MARK_NAME` map in [pickChart.ts](../lib/charts/pickChart.ts); the dropdown and notes read it.
- [ChartRenderer.tsx](../components/charts/ChartRenderer.tsx) is already 390 lines: the dimension-by-measure charts move to a new `GroupedChart.tsx` in Step 1, and new charts are added there.
- Colors: categorical `--series-1..8` and `--chart-other`; heatmap gets a sequential ramp (`--seq-1..5`, light and dark mode each validated against its surface).

## Non-negotiables (check on every step)

- The demo script passes, click for click; Automatic chooses exactly what it chose before.
- Every new chart has a hover tooltip (value and label) and `data-mark` on its marks so opacity applies.
- Colors follow the value, never its rank: filtering a pie never repaints the slices that remain.
- Works in a dashboard tile (fills it) and in dark mode. 50k rows stay responsive.

## Step 1 — Mark plumbing, area and text table

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Review with extra care: this changes the chart picker the demo uses.**

**Files:** [lib/spec.ts](../lib/spec.ts), [pickChart.ts](../lib/charts/pickChart.ts), [showMe.ts](../lib/charts/showMe.ts), [MarkTypeMenu.tsx](../components/builder/MarkTypeMenu.tsx), [ShowMe.tsx](../components/builder/ShowMe.tsx), [ChartRenderer.tsx](../components/charts/ChartRenderer.tsx), [LineChart.tsx](../components/charts/LineChart.tsx), new `GroupedChart.tsx`, `TextTable.tsx`.

- `MarkType` gains `area`, `text`; `MARK_NAME`; `marksFor` as above (for these two); fallback note.
- Area = `LineChart` with `shape: "area"`.
- Show Me: Area (1 date, 1+ measures) and Text table (1+ dimensions, 1+ measures); layouts set the mark.

**Review checkpoint:** demo 9/9, dryrun 8/8; Region × Sales → Area and Text from the dropdown; Show Me Text table on Order Date × Sales × Segment gives a crosstab whose SUM total equals the status bar; adding Color to an area keeps it an area; a text table in a dashboard tile scrolls.

## Step 2 — Pie and treemap

**Rules (check before reporting):** (as Step 1)

**Files:** `PieChart.tsx`, `TreemapChart.tsx`, [aggregate.ts](../lib/data/aggregate.ts) (labels fold into "Other" for the pie), the Step 1 files.

**Review checkpoint:** Category × Sales pie: 3 slices summing to the bar chart's total; Sub-Category pie: 7 slices + Other; a filter removes slices without repainting the rest; AVG hides the pie option; treemap of Sub-Category, labels fit, hover works.

## Step 3 — Heatmap

**Rules (check before reporting):** (as Step 1)

**Files:** `HeatmapChart.tsx`, `globals.css` (sequential ramp, validated), the Step 1 files.

**Review checkpoint:** Region × Segment heatmap: 16 cells, darkest = largest, values readable on dark cells; legend ramp; dark mode; dashboard tile.

## Out of scope (deliberately)

Histogram, box plot, map, dual axis, side-by-side bars, stacked area, size/label shelves.
