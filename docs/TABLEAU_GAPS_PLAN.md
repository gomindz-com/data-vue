# Tableau gaps

The gaps left after TABLEAU_PARITY_PLAN.md, built the way Tableau works today:
- the status-bar total adds up the marks;
- a dimension on Rows or Columns with a huge number of values can't freeze the tab;
- floating items get Tableau's Floating Order menu;
- an item dropped on a container's edge spans the whole container;
- Excel files load through the patched SheetJS build.

Built in 6 steps. Stop after every step for review; do not batch steps.

## Agreed decisions (do not relitigate)

- **Status-bar total.** It adds up the marks drawn, as Tableau's does ("SUM(Sales)" over all marks), even when a related table splits one row across several marks and the sum counts it twice. The "data" total path is deleted. Totals of averages, medians and extremes stay hidden as today. The chart notes about overlapping slices and stacked bars stay.
- **Data Source canvas.** It stays as it is today: the main table can't be removed.
- **MOH Training Dataset.xlsx.** It's dummy data and may be pushed.
- **SheetJS.** Use the official build 0.20.3 from cdn.sheetjs.com, pinned exactly. The loader's `import("xlsx")` doesn't change.
- **Dimension cap.** A non-date dimension on Rows or Columns draws its first MAX_DISTINCT (1,000) values and says so in a chart note, the same way as the Color cap. Date dimensions aren't capped, because their level bounds them.
- **Floating order.** The zone menu of a floating item gets Bring to front, Bring forward, Send backward and Send to back. The order is the floating items' order in the root's children, and the last one is drawn on top.
- **Container edges.** Within 12 px of a container's edge, a drop lands beside that container instead of beside the leaf. Where nested edges meet, the outermost container wins, so dropping at the dashboard's top edge spans the full width. Dropping beside the root wraps it in a new container.

## Conventions for this module

- Query changes go in `lib/query/queries.ts`, with notes on `view.notes`, like the Color cap.
- Zone changes are pure functions in `lib/dashboard/zones.ts`, with a unit test each. The store calls them through `editLayout`, so each edit is one undo step.
- Dashboard UI lives in `components/dashboard/*`, with files of 150 lines or fewer.
- `package.json` and the lockfile are shared. Message the Data Source session before step 2, and only one build or Playwright run on :3123 at a time.

## Non-negotiables (check on every step)

- Every cap is applied in SQL before the series are built, never after fetching.
- A drop or menu action that changes nothing creates no undo step.
- An old save opens unchanged: no field shape changes, so no SAVE_VERSION bump.

## Step 1: Status-bar total adds up the marks

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/query/queries.ts`, `lib/query/types.ts`, `lib/query/compile.ts`, `lib/query/grouped.ts`, `components/charts/useChartStatus.ts`, plus their tests and `e2e/multitable.spec.ts`.

- Delete `MeasureTotal`, `view.total`, `totalOf`, `compileMarkTotal`, `markTotalQuery` and the `total` field on each measure chart.
- `useChartStatus` adds up the drawn marks in every case.

**Review checkpoint:**
- Staff × Movement_Type with SUM(Monthly_Salary): the status bar equals the sum of the marks, and that sum counts a staff member once for each movement type they have.
- A one-table view's total is unchanged.

## Step 2: SheetJS 0.20.3 from the official CDN

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `package.json`, `package-lock.json`.

- `npm install --save-exact https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`

**Review checkpoint:**
- `npm audit` no longer lists xlsx.
- The Excel cases in `e2e/load.spec.ts` pass, and so do the multitable xlsx loads.

## Step 3: Dimension cap on Rows and Columns

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/query/queries.ts`, `e2e/big.spec.ts`.

- Past MAX_DISTINCT values, a non-date `plan.dimension` adds an include filter on its listed values to `chartSource`, plus the note "Showing the first 1,000 of N <field> values. Filter <field> to choose which."

**Review checkpoint:**
- On the 1M-row file, Order ID on Rows draws 1,000 marks, shows the note, and the page stays responsive.
- Region on Rows is unchanged.

## Step 4: Floating order

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/dashboard/zones.ts` (+ test), `store/useWorkspace.ts`, `components/dashboard/ZoneMenu.tsx`, `components/dashboard/layout-pane/ItemTree.tsx`, `e2e/dashboard.spec.ts`.

- `reorderFloating(root, zoneId, move)` with `move` one of front, forward, backward or back. It moves the zone among the root's floating children only, and tiled children keep their order.
- A "Floating order" submenu appears only on floating items. An action that can't move the item (Bring to front on the top item) is disabled.
- The item tree lists floating items in drawing order, top first, as Tableau's does.

**Review checkpoint:**
- Two overlapping floating sheets: Send to back puts the top one underneath, the other one is now hit by a click on the overlap, and one undo restores it.

## Step 5: Drop on a container's edge

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** `lib/dashboard/zones.ts` (+ test), `components/dashboard/layoutRect.ts`, `components/dashboard/ZoneDrop.tsx`, `components/dashboard/ZoneView.tsx`, `e2e/dashboard.spec.ts`.

- `hoverOf` returns a container target when the pointer is within 12 px of an ancestor container's edge on the nearest side, outermost first.
- The highlight is drawn along the whole container's edge, not the leaf's.
- `insertRaw` handles "beside" for the root by wrapping it, in a vertical container for top or bottom and a horizontal one for left or right.

**Review checkpoint:**
- With Sheet 1 | Sheet 2 side by side, dropping Sheet 3 on the dashboard's top edge puts it above both, at full width.
- Dropping in the middle of Sheet 1's top half still splits only Sheet 1.
- One undo removes the drop.

## Step 6: Full suite

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

- Run tsc, eslint, vitest, the full app suite and the big project. Update memory.

**Review checkpoint:**
- Everything passes, with nothing flaky across two runs of dashboard.spec.

## Out of scope (deliberately)

Device layouts, Web page, Navigation and Download objects, and filter cards or legends on dashboards. Also "SUM of AVG" status totals, and an empty Data Source canvas.
