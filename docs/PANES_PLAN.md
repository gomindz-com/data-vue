# Panes: a second dimension on Columns or Rows

Today a second dimension on Columns or Rows is ignored with "Not shown yet: Segment". Tableau splits the view into **panes** instead, and a Tableau user will try both layouts:

- **Nested (same shelf):** Columns: Region, Segment; Rows: Sales → a pane per Region across the view, one bar per Segment inside each, Region as the header on top.
- **Small multiples (other shelf):** Columns: Region; Rows: Segment, Sales → a pane per Segment down the view, Region bars in each, Segment as the header on the left.

**Status (4 December): both steps done.** Deviation in Step 2: heatmaps are not offered in panes (each pane would need its own colour scale, which misleads); pies and treemaps are. Earlier, Step 1: Panes across drop the inner axis title (the headers say it) and let rotated labels run past the pane edge instead of clipping.

Both are one mechanism: a **pane dimension** whose values each get a copy of the chart, all on one shared value axis. Built in 2 steps. Stop after every step for review; do not batch steps. The demo script must pass after every step.

## Agreed decisions (do not relitigate)

- Both layouts (user's choice, 4 December).
- The pane dimension is the first dimension of a shelf holding two (outer, as Tableau's first pill), or the dimension on the opposite shelf from the chart's dimension. One pane dimension per view; a third dimension is still "Not shown yet".
- Panes share one value axis (drawn once: on the first pane across, on every pane down) and the same category list, so bars line up between panes.
- At most 12 panes; past that a note says "Showing the first 12 of N Region values" and suggests a filter.
- Pie, treemap and heatmap are not offered with panes in Step 1 (they come in Step 2 as one mini chart per pane).
- Text table with panes: one table, the pane value as a merged first column (nested row headers).

## Non-negotiables (check on every step)

- Views with one dimension draw exactly as before (the demo path).
- Totals in the status bar equal the same view without panes.
- Colors follow the Color value across all panes.

## Step 1 — Vertical panes, both directions, and the nested text table

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Review with extra care: this changes the chart picker the demo uses.**

**Files:** [pickChart.ts](../lib/charts/pickChart.ts), [aggregate.ts](../lib/data/aggregate.ts), [ChartRenderer.tsx](../components/charts/ChartRenderer.tsx), [GroupedChart.tsx](../components/charts/GroupedChart.tsx), [BarChart.tsx](../components/charts/BarChart.tsx), [LineChart.tsx](../components/charts/LineChart.tsx), [TextTable.tsx](../components/charts/TextTable.tsx), new `PaneGrid.tsx`.

- `SeriesPlan.pane?: { field, grain, direction: "across" | "down" }` for dimension-on-Columns views.
- `aggregatePanes()` buckets rows by pane value once, then aggregates each pane with the shared category list.
- Bar and line charts take an optional shared `domain`, and can hide their value axis (panes after the first) or category labels (panes above the last).

**Review checkpoint:** Region, Segment on Columns + Sales → 7 panes × 3 bars, totals equal the plain Region chart; Region on Columns + Segment, Sales on Rows → 3 panes down, same y-axis; line by month with Segment on Rows; text table nested; demo 9/9.

## Step 2 — Horizontal panes and the other marks

**Rules (check before reporting):** (as Step 1)

Horizontal bars in panes (dimension on Rows), pie / treemap / heatmap as one mini chart per pane, panes in dashboard tiles.

## Out of scope (deliberately)

Panes in both directions at once (a full trellis), three or more dimensions, measure names / multiple measures on one shelf.
