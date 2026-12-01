# Dashboards

Turns on the "New dashboard" button in the tab bar. A dashboard is a tab that places up to four existing worksheets side by side on one canvas, so a set of charts can be read together. It follows how Tableau Desktop builds dashboards (a Sheets list on the left, drag a sheet onto the canvas), improved where Tableau is awkward (listed under Agreed decisions). It builds on [WORKSHEETS_PLAN.md](WORKSHEETS_PLAN.md): a dashboard holds sheet ids, never copies of sheets.

Built in 4 steps. Stop after every step for review; do not batch steps. The Friday 4 December demo script in [PROTOTYPE_PLAN.md](PROTOTYPE_PLAN.md) must still pass after every step. Dashboards are not part of the demo script.

**Status (1 December): all 4 steps done.** Store checks (19 new, 24 existing), dashboard tab checks (12), dashboard canvas checks (19, on the 1,000-row and 50,000-row files), the demo script, the reference charts and the tab checks all pass against the production build. Deviations:
- Step 4: the reason a sheet can't be added ("On dashboard", "No chart yet", "Holds 4") is written in its row, not in a tooltip; it is always visible.
- Step 4: the tile buttons sit in the chart header after the legend (`actions` on `ChartRenderer`), so they never cover it.
- Speed on 50,000 rows: bar, line and horizontal-bar tiles open in about 0.2s together. A scatter tile adds about 1.2s, the same cost as the scatter sheet itself; it falls with DuckDB-WASM after the demo.

## Agreed decisions (do not relitigate)

- **Tiled automatic grid, at most 4 sheets.** 1 sheet fills the canvas; 2 sit side by side; 3 are two on top and one across the bottom; 4 are a 2×2 grid. No floating tiles, no manual resizing, no reordering.
- **A dashboard stores sheet ids in the order they were added.** A tile always shows the sheet's current chart; editing the sheet updates the tile.
- **A sheet can be on a dashboard once.** It can be on several dashboards.
- **Three ways to add a sheet:** drag it from the Sheets list onto the canvas (as Tableau), double-click it (as Tableau), or click the + that shows on hover (Tableau has no visible button; double-click is hidden).
- **Improvements over Tableau:**
  - The canvas fills the window. Tableau defaults to a fixed 1000×800 size that leaves empty space or scrollbars.
  - While dragging, the canvas shows the exact grid slot the sheet will take, with its name, instead of Tableau's grey half-region.
  - The Sheets list shows each sheet's chart type icon. Sheets already placed show a tick and can't be added again. Empty sheets (no chart yet) can't be added and say why; Tableau lets you place a blank tile.
  - When the dashboard holds 4 sheets, the list says so instead of failing on drop.
  - Each tile shows "Go to sheet" and "Remove" on hover. Tableau shows them only after the tile is selected.
- **Tiles are read-only charts** with the sheet name as their title and the legend in the tile header. No filter actions between tiles.
- **Charts in tiles fit the tile height.** Charts get a `height` input; the worksheet view keeps today's 380px.
- **Names are unique across sheets and dashboards, ignoring case**, as in Tableau. New dashboards are "Dashboard N" with the lowest unused N.
- **Dashboard tab actions:** right-click for Rename and Delete; double-click to rename. Any dashboard can be deleted (sheets keep the workbook non-empty). No Duplicate.
- **Deleting a sheet removes it from every dashboard** in the same undo step. Tableau blocks the delete instead; ours is one Ctrl+Z from being reversed.
- **One undo history covers dashboards too.** Adding, removing, renaming and deleting are undoable; opening a dashboard is not.
- **On a dashboard:** sheet-only toolbar buttons (Duplicate, Clear, Swap, Show Me) are disabled; Undo, Redo, New Worksheet work. The status bar shows the number of sheets on it.
- **Nothing is persisted.** A refresh returns to the start page, as today.

## Conventions for this module

- State stays in [store/useWorkspace.ts](../store/useWorkspace.ts). Every dashboard change goes through `commitWorkbook()` so it lands in the undo history.
- Types and id helpers in [lib/spec.ts](../lib/spec.ts), next to `Sheet` and `newSheet`. Ids use a counter (`dash-N`), not `crypto.randomUUID` (missing on plain-http LAN).
- Dashboard UI in a new folder `components/dashboard/`. Tab-bar pieces stay in `components/workbook/`.
- Drag and drop with `@dnd-kit/core`, as in [Workspace.tsx](../components/builder/Workspace.tsx) (PointerSensor, distance 4). Resizable Sheets pane with `usePaneSize` / `ResizeHandle` from [ResizeHandle.tsx](../components/app/ResizeHandle.tsx), key `dash-sheets`.
- shadcn components, tabler icons. Tableau's behaviour is the reference; never its icons or artwork.
- New component files stay under 150 lines. Files Prettier-formatted without semicolons (SheetTabs, NewSheetButton) keep that style.

## Non-negotiables (check on every step)

- The demo script passes, click for click.
- A dashboard never holds a sheet id that doesn't exist, a sheet twice, or more than 4 sheets. Every action that removes a sheet prunes dashboards in the same commit.
- `activeDashboardId` is `null` or the id of an existing dashboard, after every action, undo and redo.
- One source of truth: tiles read the sheet from `sheets` by id; no copy of a spec is stored on a dashboard.
- The undo history stays capped at 50 entries.
- The worksheet view looks and behaves exactly as before Step 2 (title, subtitle, status bar, 380px charts).

## State model

```
State
  sheets              [{ id, name, spec }]          unchanged
  dashboards          [{ id, name, sheetIds[] }]    in tab order, after the sheets
  activeSheetId       last sheet opened              unchanged
  activeDashboardId   dashboard on screen, or null   null = the sheet is on screen
  past / future       [{ before, after }]  snapshot { sheets, dashboards, activeSheetId, activeDashboardId }

setActiveSheet(id)      activeDashboardId = null           not undoable
setActiveDashboard(id)  activeDashboardId = id             not undoable
addDashboard            new "Dashboard N", opened          undoable
addToDashboard(d, s)    append s if absent, < 4, not empty  undoable
removeFromDashboard     drop s from d                       undoable
renameDashboard         unique across sheets + dashboards   undoable
deleteDashboard         if open, open the active sheet      undoable
deleteSheet             also prunes s from every dashboard  undoable
```

- The Data Source page still covers whichever of the two is open (local state in [WorkbookShell.tsx](../components/workbook/WorkbookShell.tsx)).
- Undo/redo restore `activeDashboardId` with the rest, so undoing "add to dashboard" lands on that dashboard.
- "Empty sheet" means `pickChart` returns no plan for its spec.

## Step 1 — Dashboards in the store

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** [lib/spec.ts](../lib/spec.ts), [store/useWorkspace.ts](../store/useWorkspace.ts).

- `Dashboard = { id: string; name: string; sheetIds: string[] }`, `newDashboard(name)`, and `DASHBOARD_LIMIT = 4` in `lib/spec.ts`.
- Store fields `dashboards` and `activeDashboardId`; both go into `Snapshot`, the commit function, `commit`'s stretched entry, `undo`, `redo`. `setDataset` resets both.
- `commitSheets` becomes `commitWorkbook(state, changes)`: callers name only what they change, the rest of the snapshot is carried over.
- Name uniqueness becomes one top-level function used by `renameSheet` and `renameDashboard`; it checks sheets and dashboards. `addSheet`'s "Sheet N" and `addDashboard`'s "Dashboard N" skip names taken in either list.
- `addToDashboard` refuses (returns state unchanged) a missing sheet, a duplicate, or a full dashboard. The empty-sheet rule is enforced in the UI, since it needs `pickChart` and the dataset.
- `deleteSheet` filters the id out of every dashboard's `sheetIds`.
- `setActiveSheet` sets `activeDashboardId` to `null`, including when the sheet is already the active one (opening a sheet from a dashboard).

**Review checkpoint:**
- Store test: add 2 dashboards → "Dashboard 1", "Dashboard 2"; rename one to "sheet 1" → rejected (case-insensitive clash with a sheet).
- Add a sheet twice → one entry. Add a 5th sheet → refused.
- Delete a sheet that sits on two dashboards → gone from both; undo → back on both, in the same slot.
- Delete the open dashboard → `activeDashboardId` null, the active sheet shows; undo → the dashboard is back and open.
- Undo "add to dashboard" while on a sheet → the dashboard opens with the sheet removed.
- All 24 existing store checks still pass.

## Step 2 — Charts render any sheet, at any height

**Review with extra care: this changes the chart path the demo uses.**

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** [ChartRenderer.tsx](../components/charts/ChartRenderer.tsx), [parts.tsx](../components/charts/parts.tsx), [BarChart.tsx](../components/charts/BarChart.tsx), [LineChart.tsx](../components/charts/LineChart.tsx), [ScatterChart.tsx](../components/charts/ScatterChart.tsx), [HBarChart.tsx](../components/charts/HBarChart.tsx), [Workspace.tsx](../components/builder/Workspace.tsx).

- `ChartRenderer` takes `sheet: Sheet` and `variant: "sheet" | "tile"` instead of reading the active sheet at [ChartRenderer.tsx:74](../components/charts/ChartRenderer.tsx#L74) and [:91](../components/charts/ChartRenderer.tsx#L91). Workspace passes the active sheet and `"sheet"`.
- The status effect at [ChartRenderer.tsx:143-168](../components/charts/ChartRenderer.tsx#L143-L168) runs only for `"sheet"`; four tiles must not fight over the status bar.
- `ChartFrame` measures height as well as width and passes both. `"sheet"` keeps `CHART_HEIGHT` (380); `"tile"` uses the measured height, floored at 160.
- Bar, Line and Scatter take `height` instead of reading `CHART_HEIGHT`. HBar keeps sizing by row count and scrolls inside the tile.
- `"tile"`: smaller title, no subtitle, no Notes alert, the empty states shrink to one line.

**Review checkpoint:**
- Demo script 9/9 and dryrun 8/8 unchanged; screenshots of the sheet view identical to before.
- Status bar still updates on a sheet and clears when the sheet is emptied.

## Step 3 — Dashboard tabs

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** [WorkbookShell.tsx](../components/workbook/WorkbookShell.tsx), new `components/workbook/DashboardTabs.tsx`, new `components/workbook/NewDashboardButton.tsx`, [Toolbar.tsx](../components/workbook/Toolbar.tsx), [StatusBar.tsx](../components/workbook/StatusBar.tsx), new `components/dashboard/DashboardView.tsx` (empty canvas placeholder for now).

- The "New dashboard" coming-soon button becomes `NewDashboardButton`: `addDashboard`, leave the Data Source page.
- `DashboardTabs` after the sheet tabs, same look with a dashboard icon; right-click Rename / Delete, double-click to rename, the same rejection toasts as sheets. Reuse `RenameInput` from [SheetTabs.tsx](../components/workbook/SheetTabs.tsx) by exporting it with a `rename` callback, not by copying it.
- Tabs value: `"data"`, else `activeDashboardId ?? activeSheetId`. Selecting a dashboard tab calls `setActiveDashboard`.
- Toolbar and StatusBar take `view: "data" | "sheet" | "dashboard"` in place of `onSheet`.

**Review checkpoint:**
- New dashboard from the Data Source page opens "Dashboard 1"; the sheet tabs are untouched.
- Rename a dashboard to an existing sheet's name → toast, old name kept.
- Undo after New dashboard → tab gone, back on the sheet.
- On a dashboard: Duplicate, Clear, Swap, Show Me disabled; Undo works.
- Tab checks 12/12, demo 9/9.

## Step 4 — The dashboard canvas

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `components/dashboard/DashboardView.tsx`, new `components/dashboard/SheetsPane.tsx`, new `components/dashboard/DashboardTile.tsx`, new `components/dashboard/DashboardGrid.tsx`.

- `DashboardView`: DndContext; resizable Sheets pane (`dash-sheets`) on the left; the grid fills the rest.
- `SheetsPane`: every sheet with its chart type icon (from `pickChart`). States: addable (+ on hover, double-click, draggable), on this dashboard (tick, not draggable), empty ("No chart yet"), dashboard full ("Holds 4 sheets"). Disabled rows explain themselves in a tooltip.
- `DashboardGrid`: the drop zone. Empty dashboard shows "Drag sheets here" with the three ways to add. While a sheet is dragged over it, the grid renders with one more slot: a dashed placeholder carrying the sheet's name in the exact position it will land.
- `DashboardTile`: `ChartRenderer` with `variant="tile"`. On hover: "Go to sheet" (`setActiveSheet`) and "Remove" (`removeFromDashboard`).

**Review checkpoint:**
- Drag Sheet 1 then Sheet 2 → side by side; add 2 more → 2×2; a 5th sheet is disabled with "Holds 4 sheets".
- An empty sheet can't be dragged; a placed sheet shows a tick.
- Edit a sheet's chart, return to the dashboard → the tile shows the edit.
- Delete a placed sheet from its tab → the tile disappears; Ctrl+Z → it returns in the same slot.
- 50,000-row file with 4 tiles including a scatter: dashboard opens in under 2s; resizing the Sheets pane stays smooth.
- Light and dark screenshots; no page errors; lint clean.

## Out of scope (deliberately)

Floating tiles, containers, manual tile sizes, reordering tiles, more than 4 sheets, filter/highlight actions between tiles, dashboard title and text/image objects, device layouts, duplicate dashboard, stories.
