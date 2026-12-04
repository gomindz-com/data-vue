# Dashboards v2: rows, any number of tiles, resizing, KPI cards

Asked for by the team's Tableau user: real dashboards hold many sheets of different sizes (a row of KPI numbers over rows of charts). v1 ([DASHBOARD_PLAN.md](DASHBOARD_PLAN.md)) allowed 4 sheets in a fixed automatic grid. v2 lays a dashboard out as rows of tiles that can be resized and rearranged, and adds a "card" chart (one big number) for KPIs.

Built in 3 steps. Stop after every step for review; do not batch steps. The demo script in [PROTOTYPE_PLAN.md](PROTOTYPE_PLAN.md) must pass after every step.

**Status (4 December): all 3 steps done.** Store checks (20), card checks (9), rows-canvas checks (18, including an 8-sheet dashboard of 3 cards over 3 charts over 2), the demo script, reference charts, tab and dashboard-tab checks all pass against the production build. Deviations:
- Tiles move by a grip in the tile header (shown on hover), not by the whole title: the title belongs to the chart renderer, and a grip can't be confused with hovering the chart.
- Added at the user's request: a corner grip on each tile resizes its width and its row's height in one drag. `resizeTiles` and `resizeRow` became one `resizeRow(dashboardId, rowId, height, widths)`, so every resize is one undo step.

## Agreed decisions (do not relitigate)

- **A dashboard is a list of rows; a row holds any number of tiles side by side.** No limit on tiles. A sheet appears at most once per dashboard. This is how Tableau's tiled layout behaves in practice, without nested containers.
- **Dropping a sheet:** on the left or right half of a tile → beside it in that row; on the gap between rows → a new row there; on the empty space below the last row → a new row at the end. A line marks the exact spot while dragging.
- **Adding without dragging** (double-click or +) appends a new row at the end.
- **Moving a tile:** drag it by its title to any drop spot.
- **Resizing:** drag the divider between two tiles to share their width; drag a row's bottom edge to change its height. One drag is one undo step. Widths are shares of the row (add up to 1); heights are pixels.
- **New rows:** 140px for a card, 380px for a chart. A new tile in a row takes an equal share (1/n); the others shrink in proportion.
- **The canvas scrolls down** when the rows are taller than the window.
- **Card:** a single measure with no dimension (on Columns or Rows) becomes a card: the value in a large compact format (613, 96.9K, 10.5M) with `SUM(Sales)` as its caption, filters applied. In Tableau this takes a Text mark plus manual formatting for every KPI; ours is automatic. Show Me gets a Card thumbnail.
- **Out of scope for now:** a second line on cards ("18.8% of workforce"), floating tiles, nested containers.

## Conventions for this module

As [DASHBOARD_PLAN.md](DASHBOARD_PLAN.md). Store changes go through `commitWorkbook()`; resizing commits once on release. Live resizing writes styles to the DOM, as the panes do ([ResizeHandle.tsx](../components/app/ResizeHandle.tsx)), and uses `body[data-resizing]` + `RESIZE_END_EVENT` so charts redraw once on release.

## Non-negotiables (check on every step)

- The demo script passes, click for click.
- No dashboard ever holds an empty row, a missing sheet id or a sheet twice. A row's widths add up to 1 after every action, undo and redo.
- Deleting a sheet removes its tile, drops the row if it empties, and is one undo step.
- Resizing is smooth: no store writes and no chart redraws while the pointer moves.

## State model

```
Dashboard  { id, name, rows: Row[] }
Row        { id, height: number, tiles: Tile[] }      height in px
Tile       { sheetId, width: number }                 share of the row; widths sum to 1

DropTarget = { kind: "beside", rowId, index }        insert at index in that row
           | { kind: "newRow", index }               insert a new row at index
```

## Step 1 — Rows in the store

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** [lib/spec.ts](../lib/spec.ts), [store/useWorkspace.ts](../store/useWorkspace.ts), and every reader of `sheetIds` / `DASHBOARD_LIMIT` (the dashboard components, kept compiling with a flat list until Step 3).

- `Dashboard.sheetIds` → `rows`; `DASHBOARD_LIMIT` removed.
- `addToDashboard(dashboardId, sheetId, target, newRowHeight)`, `moveTile(dashboardId, sheetId, target)`, `removeFromDashboard`, `resizeTiles(dashboardId, rowId, widths)`, `resizeRow(dashboardId, rowId, height)`.
- One top-level function puts a tile into rows at a target (used by add and move); one takes a tile out and drops an emptied row (used by remove, move and `deleteSheet`). Both rescale widths.

**Review checkpoint:** store test — add 6 sheets into 3 rows; widths sum to 1 in every row; move a tile between rows; remove the last tile of a row → row gone; delete a sheet → tile and empty row gone, undo restores both; resize is one undo step.

## Step 2 — The card chart

**Review with extra care: this changes the chart picker the demo uses.**

**Rules (check before reporting):** (as Step 1)

**Files:** [pickChart.ts](../lib/charts/pickChart.ts), [showMe.ts](../lib/charts/showMe.ts), [ShowMe.tsx](../components/builder/ShowMe.tsx), [ChartRenderer.tsx](../components/charts/ChartRenderer.tsx), new `components/charts/CardChart.tsx`.

- `ChartPlan` gains `{ type: "card", measure, agg }`, chosen only when the shelves hold measures and no dimension, with one measure in total (two measures stay a scatter).
- `CardChart`: the value from the filtered rows, compact format, caption `SUM(Sales)`; fills a tile; centred in the sheet view. Status bar: 1 mark.
- Show Me: Card thumbnail, available when a measure exists; its layout puts the measure on Rows.

**Review checkpoint:** demo 9/9 and dryrun 8/8 unchanged; Sales alone on Rows shows a card whose number equals the status-bar SUM in the bar chart; a filter changes the card.

## Step 3 — The rows canvas

**Rules (check before reporting):** (as Step 1)

**Files:** `components/dashboard/*`.

- Rows render with their pixel height; tiles share the width by `width`. Canvas scrolls.
- Drop targets appear only while dragging: left/right half of each tile, the gap above each row, the space after the last row. The hovered target shows a brand-coloured line where the sheet will land.
- Tiles drag by their title (move); Sheets-pane rows drag as before (add). Double-click and + append a new row.
- Dividers between tiles and a handle under each row resize live on the DOM and commit on release.
- Sheets pane: "Holds 4" goes away.

**Review checkpoint:** build the screenshot's shape — a row of 4 cards over a row of 3 charts over a row of 2; resize a divider and a row; move a chart into the card row and back; undo each; 50k rows stays responsive; light and dark screenshots; no page errors.

## Out of scope (deliberately)

Floating tiles, nested containers, card comparison lines, dashboard-level filters, more chart types.
