# Tableau parity: highlight colours, true totals, Show Me hints, the filter dialog, zone dashboards

Five gaps between Datavue and Tableau Desktop today, closed the way Tableau does it:

- highlight tables that diverge around zero;
- a status-bar total that's right under every filter;
- Show Me hints with the field kinds coloured;
- Tableau's four-tab filter dialog (General, Wildcard, Condition, Top);
- dashboards built from Tableau's zones (containers, tiled and floating items, size modes, a Layout pane), replacing today's rows of tiles.

Built in 12 steps. Stop after every step for review; do not batch steps.

## Agreed decisions (do not relitigate)

- "As Tableau does it today" is the rule for every behaviour below. Where we deviate, the step says so and why.
- Highlight tables use the same colour rule as a measure on Color (`lib/charts/shade.ts`):
  - values crossing zero diverge from a gray midpoint at 0, on one scale both ways;
  - all positive runs light to dark;
  - all negative deepens the further from 0.

  Tableau's current docs name Orange-Blue Diverging as the highlight-table default. We keep our validated `--div-neg`/`--div-pos` tokens: the behaviour matches Tableau, the hues are ours.
- The status bar always shows a correct total. With a measure filter on and marks that share rows, the total is read from the data for the marks that pass, never the sum of overlapping marks. The `{ from: "none" }` case goes away.
- Show Me already shows "For X use: …" on hover. This plan only colours the field-kind words as Tableau does (Dimensions blue, Measures green, Dates in the date colour).
- The filter dialog has Tableau's four tabs, and all four apply together (AND):
  - General: the value list, with the Exclude box we already have;
  - Wildcard: contains / starts with / ends with / exactly matches, case-insensitive;
  - Condition: keep a value when its aggregate of a measure passes a comparison;
  - Top: as today.
- Condition and Top rank inside the other values, date and wildcard filters. That matches how Top already works here. Tableau would need a context filter for it, and the user accepted this deviation for Top earlier.
- Wildcard and Condition are new optional fields on `ValuesFilter`. An optional field needs no `SAVE_VERSION` bump.
- Zone dashboards, first release ("core"):
  - horizontal and vertical containers;
  - worksheet, Text, Image and Blank objects;
  - tiled and floating items (Shift-drag floats, as in Tableau);
  - Fixed / Range / Automatic dashboard size;
  - a Layout pane for the selected item: position, size, title, background, border, padding, corner radius, and "Distribute contents evenly" on containers.
- Left for a later release:
  - Desktop/Tablet/Phone layouts and Device Preview;
  - Web page, Navigation and Download objects;
  - filter cards and legends as dashboard objects (these need quick-filter cards first).
- The saved shape follows the brief's `Dashboard`/`Zone` interface, so device layouts can be added later without another migration. Only the core zone kinds exist now.
- Old dashboards are converted, not discarded: one vertical container, each row a horizontal container, each tile a worksheet zone with the same proportions. The autosave loader runs the conversion and `SAVE_VERSION` goes to 2.

## Conventions for this module

- Chart and query code: `lib/charts/*`, `lib/query/*`, `components/charts/*`, `components/builder/*` (this session's files).
- Dashboard code:
  - the `Dashboard`/`Zone` types and their pure helpers in `lib/spec.ts`, or `lib/dashboard/zones.ts` if `spec.ts` would pass about 250 lines;
  - components stay in `components/dashboard/*`.
- **Ownership (agreed with the Data Source session 2026-12-17).**
  - The store's dashboard actions (`addToDashboard`, `moveTile`, `removeFromDashboard`, `resizeRow` in `store/useWorkspace.ts`) are handed to this session for step 7.
  - The Data Source session does `SAVE_VERSION` 2 in `lib/persist/saved.ts`: version 1 is mapped through `fromRows()`, version 2 is read as-is, anything else is discarded. Message it with `fromRows`' path and signature when step 6 lands.
  - `restoreWorkbook` sets `dashboards` straight from the saved record, so the loader must hand it the current shape.
- Components ≤150 lines; logic with state goes in a sibling hook.
- Tests:
  - Vitest next to the code;
  - browser checks in `e2e/charts.spec.ts` (filters, highlight table) and a new `e2e/dashboard.spec.ts` (zones);
  - one Playwright run on :3123 at a time, announced to the other session before and after.
- Formatting: `npx prettier --no-config --print-width 100 --write <files>`.

## Non-negotiables (check on every step)

- Aggregation stays in DuckDB. A total, a wildcard match or a condition is SQL, never a JS loop over rows.
- User text reaches SQL only as `?` parameters. Wildcard patterns escape `%`, `_` and `\` before they go into `ILIKE … ESCAPE '\'`.
- Field names reach SQL only through `quoteIdent`.
- Measures over related tables keep the phase 2 rules: each measure is totalled over its own table's rows, deduplicated when a join repeats them (`lib/query/grouped.ts`).
- A one-table view produces the same SQL and numbers as before unless the step changes it on purpose.
- Any change to the shape of `Sheet`, `ViewSpec`, `Pill`, `Filter` or `Dashboard` either adds only optional fields, or bumps `SAVE_VERSION` with an upgrade in the loader.
- No layout state in React Query; dashboard layout lives in the Zustand store and is undoable like today's tiles.

## Zones: the model

```
Dashboard
  size: fixed (w×h) | range (min w×h … max w×h) | automatic
  layouts.default: Zone (a vertical container, tiled)
        ├─ horizontal container ─┬─ worksheet zone
        │                        └─ worksheet zone
        ├─ text zone
        └─ floating zones (floating: true, x/y/w/h in px, drawn above the tiled tree)
```

- Tiled zones never overlap. A container splits its own size among its children by weight. A drop beside a zone in the other direction wraps both in a new container, as Tableau does.
- Floating zones are listed after the tiled tree, in z-order (last on top), and keep their pixel position when the dashboard resizes.
- A container left with one child is replaced by that child; an empty container is removed (Tableau keeps empty containers only when the user adds one explicitly: we keep them when `kind` came from the Objects panel).
- Removing a worksheet zone never deletes the sheet. A sheet can appear at most once per dashboard, as today.

## Step 1: Highlight tables diverge around zero

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `components/charts/HeatmapChart.tsx`, `components/charts/HeatmapRamp.tsx`, `lib/charts/shade.ts`, `lib/charts/shade.test.ts`, `e2e/charts.spec.ts`.

- `HeatmapChart` colours cells with `shadeScale(values)`. It no longer uses its own light-to-dark ramp.
- `HeatmapRamp` draws the scale it's given:
  - two-sided (negative end, gray at 0, positive end) with min, 0 and max labels when `diverging`;
  - one-sided otherwise.
- Browser check: Region × Sub-Category with SUM(Profit) as a highlight table shows red and blue cells and a ramp labelled with 0.

**Review checkpoint:**
- A highlight table of Profit (mixed signs) shows losses red and gains blue, with equal amounts equally strong either way.
- A highlight table of Sales (all positive) looks as it does today.
- Bars with Profit on Color are unchanged.

## Step 2: A correct total under measure filters

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/query/grouped.ts`, `lib/query/compile.ts`, `lib/query/queries.ts`, `lib/query/types.ts`, `components/charts/useChartStatus.ts`, `lib/query/grouped.test.ts`.

- New `compileMarkTotal(input)`: the measure's total over the deduplicated rows of its own table that belong to marks passing every measure filter.
  - The passing marks come from the same grouped query the chart runs (its groups plus the `mf` tests).
  - The rows are then matched to those marks on the group aliases (`IS NOT DISTINCT FROM`) before totalling.
- `loadChartView`'s `totalOf` uses `compileTotal` when there's no measure filter (as today) and `compileMarkTotal` when there is. `MeasureTotal` loses `{ from: "none" }`.
- Tests on the MOH fixture:
  - Salary by Movement_Type with COUNT(Days) ≥ 1. Transfer In, Transfer Out and Exit pass; the no-movement mark fails. The total is the salary of the staff who have a movement, each counted once.
  - A one-table view with a measure filter gets the same total as adding up its marks.

**Review checkpoint:**
- Every view that showed a total before shows the same one.
- The case that showed no total now shows a number you can check by hand.
- Only views with marks that share rows run the extra query.

## Step 3: Show Me hints coloured by field kind

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/charts/showMe.ts`, `components/builder/ShowMe.tsx`.

- `SHOW_ME[].needs` becomes structured: a list of `{ count: string; kind: "dimension" | "measure" | "date" }` plus an optional plain note, such as "as SUM or COUNT".
- The hint renders "For **Highlight table** try 2 **Dimensions**, 1 **Measure**", with each kind in its pill colour, as Tableau's Show Me does. The separate Dimension/Measure chips go.

**Review checkpoint:**
- Hovering each of the 15 types reads correctly.
- A disabled type still shows what it needs.

## Step 4: Wildcard and Condition filters in the query layer

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/spec.ts`, `lib/query/sql.ts`, `lib/query/grouped.ts` (`rowFilters`), `lib/query/compile.test.ts`, `lib/query/grouped.test.ts`.

- `ValuesFilter` gains two optional fields:

  ```ts
  wildcard?: { match: "contains" | "starts" | "ends" | "exact"; pattern: string; exclude: boolean };
  condition?: { by: string; agg: AggFn; op: ">=" | ">" | "=" | "<" | "<="; value: number };
  ```
- **Wildcard** is a row condition in `filterWhere`: `labelExpr ILIKE ? ESCAPE '\'`, with `NOT` when `exclude` is set. An empty pattern keeps everything, as Tableau does.
- **Condition** is built in `rowFilters` like Top: `label IN (SELECT g FROM (<grouped ranking>) WHERE m <op> ?)`, over the other values, date and wildcard filters. `by` can come from another table.
- The General list, wildcard, condition and Top all apply, in that order.
- Tests:
  - wildcard "west" matches "West Coast" but not "Banjul";
  - the patterns `%` and `_` match those characters literally;
  - exclude flips the match;
  - Sub-Category with SUM(Profit) < 0 keeps only the loss-making ones, checked against the CSV;
  - a condition by a Movements measure counts each movement once.

**Review checkpoint:**
- No user text appears in the SQL string.
- An old saved filter without these fields behaves as before.

## Step 5: Tableau's filter dialog

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `components/builder/FilterShelf.tsx`, `components/builder/FilterValues.tsx`, a new `components/builder/filter-dialog/` folder (`FilterDialog.tsx`, `GeneralTab.tsx`, `WildcardTab.tsx`, `ConditionTab.tsx`, `TopTab.tsx`), `e2e/charts.spec.ts`.

- A dimension filter opens a modal dialog (about 560 px wide, as Tableau's), titled "Filter [Field]", with four tabs.
  - **General:** the value list with search, All/None and Exclude (today's checklist). Below it, a summary of what each tab is set to, as Tableau's General tab shows.
  - **Wildcard:** a pattern box, four match radios and Exclude.
  - **Condition:** None or "By field": measure, aggregation, comparison and value.
  - **Top:** today's Top controls, moved here.
- OK / Cancel / Apply, as Tableau. Cancel leaves the filter as it was; Apply updates the view without closing.
- Measure and date-range filters keep their current cards.
- Existing e2e filter tests are updated to the dialog. New checks:
  - a "Coast" wildcard;
  - Profit < 0 as a condition;
  - Cancel restoring the old values.

**Review checkpoint:**
- Every filter flow in `charts.spec` still passes through the dialog.
- The filter summary under the chart title describes the wildcard and condition.

## Step 6: Zone types and the conversion of old dashboards

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Review with extra care:** this changes saved workbooks.

**Files:** `lib/spec.ts` (or `lib/dashboard/zones.ts`), `lib/dashboard/zones.test.ts`. The `lib/persist/saved.ts` upgrade is the Data Source session's, wired when `fromRows` lands.

```ts
type DashboardSize =
  | { mode: "fixed"; width: number; height: number }
  | { mode: "range"; min: [number, number]; max: [number, number] }
  | { mode: "automatic" };

type ZoneKind = "horizontal" | "vertical" | "worksheet" | "text" | "image" | "blank";

type Zone = {
  id: string;
  kind: ZoneKind;
  floating: boolean;
  x: number; y: number; width: number; height: number; // px; floating zones only
  weight: number; // tiled: share of the parent container
  padding: { inner: number; outer: number };
  border?: { style: "solid" | "dashed"; width: number; color: string };
  background?: string;
  cornerRadius?: number;
  showTitle: boolean;
  children?: Zone[]; // containers only
  ref?: string; // worksheet: sheet id
  text?: string; // text zones
  image?: { src: string; fit: "fit" | "fill" | "center" }; // image zones
};

type Dashboard = { id: string; name: string; size: DashboardSize; layouts: { default: Zone } };
```

- Deviation from the brief: `weight` is added, because tiled sizes are shares of the parent, so they survive a size change. Tableau stores the pixels it lays out; we store the shares.
- Pure helpers, each with tests:
  - `fromRows(rows)`: the old shape to zones;
  - `sheetIdsOf(dashboard)` on zones;
  - `insertZone(root, zone, target)`, where target is beside, before or after a zone, or into a container;
  - `removeZone`;
  - `moveZone`;
  - `normalize`: a single-child container is unwrapped and weights are re-summed.
- `SAVE_VERSION` 2. The loader upgrades a version-1 save by running `fromRows` on each dashboard (the Data Source session's change).

**Review checkpoint:**
- A dashboard saved before this step restores with the same tiles in the same proportions.
- Removing the last tile of a row leaves no empty container.
- Ids stay unique after many inserts.

## Step 7: Tiled zones on the canvas

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `components/dashboard/*` (`DashboardCanvas`, a new `ZoneView.tsx` replacing `DashboardRow.tsx`, `DashboardTile.tsx`, `DropZone.tsx`), `store/useWorkspace.ts` dashboard actions (handed over or coordinated, see Conventions).

- `ZoneView` draws a zone recursively. A container is a flex row or column, each child sized by its weight; a worksheet zone renders today's `DashboardTile`.
- Store actions become zone actions: `addZone`, `moveZone`, `removeZone` and `resizeZones` (a container's child weights). All of them are undoable.
- Dragging a sheet from the Sheets pane shows Tableau's grey drop highlight: left, right, top or bottom of the zone under the pointer. It drops through `insertZone`.
- A splitter between siblings resizes their weights, replacing today's row and tile resizers.

**Review checkpoint:**
- Every dashboard flow in today's e2e passes on zones: add, move, resize, remove, undo.
- A converted old dashboard looks the same as before.

## Step 8: The Objects panel, floating items and Shift-drag

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `components/dashboard/SheetsPane.tsx` (becomes a Dashboard pane with Sheets and Objects), a new `components/dashboard/ObjectsList.tsx`, `ZoneView.tsx`, a new `FloatingLayer.tsx`.

- Objects: Horizontal, Vertical, Text, Image, Blank, plus Tableau's Tiled/Floating toggle for new items.
- A drop lands tiled, unless the toggle is set to Floating or Shift is held, which reverses the toggle, as in Tableau.
  - A floating zone lands at the pointer with a default size of 400×300 (Text 300×60).
  - It is moved by dragging its title grip and resized from its corners.
  - It is drawn above the tiled tree in z-order.
- A zone's menu (top-right on hover), as Tableau:
  - Floating / Tiled switch;
  - Show title;
  - Remove from dashboard;
  - for containers, "Distribute contents evenly".
- Text: double-click to edit plain text, with size and bold.
- Image: pick a file. It's stored as a data URL capped at 1 MB, with a message above that. A Blob store can come later.

**Review checkpoint:**
- A Shift-dragged sheet floats over the tiled layout.
- Switching it to Tiled puts it back into the grid.
- A floating item keeps its pixel position when the window resizes.

## Step 9: The Layout pane

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** a new `components/dashboard/layout-pane/` folder (`LayoutPane.tsx`, `PositionFields.tsx`, `BoxFields.tsx`), `components/dashboard/DashboardView.tsx`.

- A Layout tab beside Dashboard in the left pane, as in Tableau. With an item selected it shows:
  - **Show title**;
  - **Floating** with x, y, w and h. Floating items edit their position directly. Tiled items show their computed size read-only, as Tableau does.
  - **Inner and outer padding**;
  - **Border:** style, width and colour;
  - **Background colour**;
  - **Corner radius**.
- An item tree ("Item hierarchy"), as Tableau's, selects zones, including ones hard to click.

**Review checkpoint:**
- Every field edits the selected zone and is undoable.
- The tree and the canvas selection stay in step.

## Step 10: Dashboard size

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `components/dashboard/SizeControl.tsx` (new, in the Dashboard pane), `DashboardCanvas.tsx`.

- Fixed size (the default, as Tableau), with presets:
  - Desktop browser 1000×800;
  - Laptop browser 800×600;
  - Generic desktop 1366×768;
  - Tablet 1024×768;
  - Custom.

  The canvas scrolls when the window is smaller.
- Range: minimum and maximum width × height. The canvas fills the window inside those limits and scrolls outside them.
- Automatic fills the window.
- Converted old dashboards get Automatic, which matches how they looked.

**Review checkpoint:**
- Each mode on a narrow and a wide window behaves as described.
- Floating items stay where they were put.

## Step 11: Dashboard e2e

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `e2e/dashboard.spec.ts` (new), plus `e2e/autosave.spec.ts` cases coordinated with the Data Source session.

- Build a dashboard from three sheets:
  - two side by side, one below;
  - a Text title on top;
  - one sheet Shift-dragged floating;
  - padding and border set in the Layout pane;
  - Fixed size 1366×768.
- Reload: autosave restores it identically.
- A version-1 save restores as zones.

**Review checkpoint:**
- The full app suite passes.

## Step 12: Clean-up

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** whatever still references `DashboardRow`, `DashboardTile`, `DropTarget`, `CARD_ROW_HEIGHT` or `CHART_ROW_HEIGHT`.

- Delete the row model. The only reader left is `fromRows` in the loader's upgrade, which keeps a private copy of the old types.
- `grep -rn "DashboardRow\|rows:" lib components store` finds nothing outside that upgrade.

**Review checkpoint:**
- tsc, eslint, vitest and the full app suite are clean.

## Out of scope (deliberately)

Device layouts and Device Preview; Web page, Navigation and Download objects; filter cards, legends and parameter controls on dashboards; quick-filter cards on worksheets; filter "Use all" and "Custom value list" modes; formula conditions; Tableau's exact Orange-Blue hues.
