# Multiple worksheets

Turns on the "New worksheet" button in the sheet tab bar. A workbook holds any number of worksheets (Sheet 1, Sheet 2…), each with its own shelves, filters, marks and chart, all built on the one data source that is open. Sheets can be added, renamed, duplicated and deleted from their tab, like Tableau Desktop. This is the base that dashboards (brief: weeks 4 to 6) will build on, because a dashboard places existing sheets on a canvas.

Built in 4 steps. Stop after every step for review; do not batch steps. The Friday 4 December demo script in [docs/PROTOTYPE_PLAN.md](docs/PROTOTYPE_PLAN.md) must still pass after every step.

**Status (1 December): all 4 steps done.** Store checks (24), tab checks (12), the demo script (now with step 7c, a second worksheet), the reference charts and the edge-case files all pass against the production build. Deviations from this plan are noted where they happened: before/after history entries (State model), and the + button outside the scrolling tab strip (Step 3).

## Agreed decisions (do not relitigate)

- **Worksheets only.** Dashboards and a second data source are separate, later features.
- **Built now, before the Thursday 3 December code freeze**, because post-demo work builds on it. Each step must leave the demo path working.
- **One undo history for the whole workbook, like Tableau.** Each history entry saves every sheet plus which sheet was active. Undo restores that entry and switches to the sheet where the change happened. This is what lets Ctrl+Z bring back a deleted or renamed sheet; a separate history per sheet cannot, because the history dies with the sheet.
- **Switching sheets is not an undo step**, as in Tableau.
- **All sheets share the one dataset.** Changing a field's type or role on the Data Source page updates the pills on every sheet, and clears the undo history (as it does today).
- **Sheet names are unique and not empty.** A rename to a taken or blank name is rejected with a toast; the tab keeps its old name.
- **New sheets are named "Sheet N"** with the lowest unused N. **A duplicate is named "<name> (2)"**, then "(3)" and so on, like Tableau.
- **The last remaining sheet cannot be deleted**: Delete is disabled on it.
- **Tab actions:** right-click a tab for Rename, Duplicate and Delete; double-click a tab to rename it in place; the "+" button adds a sheet and opens it.
- **The view title shows the sheet's name** instead of the fixed "Sheet 1".
- **Pane sizes and the Show Me open/closed state are shared by all sheets.** They are layout, not part of a sheet.
- **Nothing is persisted yet.** A browser refresh still returns to the start page, as today.

## Conventions for this module

- State stays in the one Zustand store, [store/useWorkspace.ts](store/useWorkspace.ts). No server state exists, so TanStack Query is not involved.
- Every change to a sheet goes through `commit()` in that store, so it lands in the undo history. Sheet actions (add, rename, duplicate, delete) commit too.
- Components read the active sheet's spec through one exported selector, never by searching `sheets` themselves.
- New UI pieces use shadcn components; the right-click menu is shadcn's `context-menu` (Base UI), added with `npx shadcn add context-menu`.
- Icons from `@tabler/icons-react`. Tableau's behaviour is the reference; never its icons or artwork.
- Component files stay under 150 lines (global rule). New tab-bar code goes in its own file, not into [WorkbookShell.tsx](components/workbook/WorkbookShell.tsx).

## Non-negotiables (check on every step)

- The demo script in [docs/PROTOTYPE_PLAN.md](docs/PROTOTYPE_PLAN.md) passes, click for click.
- One source of truth: the active spec is derived from `sheets` + `activeSheetId` by the selector, never stored as a second copy.
- The undo history stays capped at 50 entries (`HISTORY_LIMIT`), however many sheets exist.
- Undo and redo restore exactly what was there, including sheet order, names and the active sheet.
- No sheet action can leave the workbook with zero sheets or with an `activeSheetId` that points at nothing.

## State model

```
State
  dataset            the one open data source (unchanged)
  sheets             [{ id, name, spec }]   in tab order
  activeSheetId      id of the sheet on screen
  past / future      [{ before, after }]   each a snapshot { sheets, activeSheetId }

commit(change)       past += { before: workbook now, after: workbook changed }; future = []
undo                 restore last past entry's `before`;  move it to future   (may switch sheet)
redo                 restore first future entry's `after`; move it to past
setActiveSheet(id)   not recorded in history
```

- A snapshot is the `sheets` array plus `activeSheetId`. Specs are small JSON, so storing whole arrays is cheap and keeps undo exact.
- Each entry keeps both ends (changed in Step 2): with only `before`, redo had to guess which sheet to open and got "add sheet" wrong.
- The opacity-drag coalescing (`lastEdit`) keeps working: repeated edits with the same key stretch the last entry's `after` instead of stacking. Switching sheets resets `lastEdit`.
- "Active" is the sheet where the change happened, so undoing a change on Sheet 2 while looking at Sheet 1 switches to Sheet 2.

## Step 1 — Sheets in the store, one sheet in the UI

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** [store/useWorkspace.ts](store/useWorkspace.ts), [lib/spec.ts](lib/spec.ts), and every reader of `s.spec`, `s.past` or `s.future`: [ChartRenderer.tsx](components/charts/ChartRenderer.tsx), [Shelf.tsx](components/builder/Shelf.tsx), [FilterShelf.tsx](components/builder/FilterShelf.tsx), [MarksCard.tsx](components/builder/MarksCard.tsx), [MarkTypeMenu.tsx](components/builder/MarkTypeMenu.tsx), [ColorPopover.tsx](components/builder/ColorPopover.tsx), [ShowMe.tsx](components/builder/ShowMe.tsx), [Toolbar.tsx](components/workbook/Toolbar.tsx).

- Add `Sheet = { id: string; name: string; spec: ViewSpec }` to `lib/spec.ts`, and a `newSheet(name)` that returns an empty sheet with an id from `crypto.randomUUID()`.
- In the store, replace `spec: ViewSpec` with `sheets: Sheet[]` and `activeSheetId: string`; `past` and `future` become arrays of `{ sheets, activeSheetId }`.
- Export `selectSpec(state)`, which returns the active sheet's spec. All nine readers switch to `useWorkspace(selectSpec)`.
- `commit()` writes the new spec into the active sheet and pushes the snapshot. Every existing action (`addPill` … `clearSheet`) keeps its signature and behaviour.
- `setDataset` starts the workbook with one sheet, "Sheet 1".
- `updateField` applies `fitPill` and the filter clean-up to every sheet's spec, not just the active one.
- No visible change: one "Sheet 1" tab, as today.

**Review checkpoint:**
- Demo script and the five reference charts pass unchanged.
- Undo and redo behave exactly as before on one sheet, including one undo step for a whole opacity drag.
- Changing a field from measure to dimension on the Data Source page still updates the pill on the sheet.
- `npx eslint` and `npx tsc --noEmit` are clean.

## Step 2 — Sheet actions in the store

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** [store/useWorkspace.ts](store/useWorkspace.ts).

- `addSheet()`: appends "Sheet N" (lowest unused N), makes it active. Committed.
- `duplicateSheet(id)`: inserts a copy right after the original, named "<name> (2)" (next free number), makes it active. Committed.
- `renameSheet(id, name)`: trims; returns `false` and changes nothing when the name is blank or used by another sheet; otherwise renames. Committed.
- `deleteSheet(id)`: does nothing when it is the only sheet. Otherwise removes it; if it was active, the sheet to its left becomes active (or the new first sheet). Committed.
- `setActiveSheet(id)`: not committed; resets `openFilter`, `lastEdit` and `status`.
- `undo` / `redo` restore `sheets` and `activeSheetId` from the snapshot.

**Review checkpoint:**
- Add, duplicate, rename and delete each undo in one step and redo cleanly.
- Delete Sheet 2 while it's active → Sheet 1 is active; undo → Sheet 2 is back in the same position, with its chart, and active.
- Make a change on Sheet 2, switch to Sheet 1, undo → the view switches to Sheet 2 and the change is reverted.
- Rename to "" or to another sheet's name → rejected, name unchanged, nothing added to history.
- Delete on the only sheet → nothing happens.
- 60 changes across several sheets → history length stays 50.

## Step 3 — Sheet tabs in the UI

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** new `components/workbook/SheetTabs.tsx`, new `components/ui/context-menu.tsx` (shadcn CLI), [WorkbookShell.tsx](components/workbook/WorkbookShell.tsx), [ChartRenderer.tsx](components/charts/ChartRenderer.tsx), [DataSourceTab.tsx](components/workbook/DataSourceTab.tsx), [StatusBar.tsx](components/workbook/StatusBar.tsx), [Toolbar.tsx](components/workbook/Toolbar.tsx).

- `WorkbookShell` keeps one local flag, "on the Data Source page", instead of the `"sheet-1"` tab value. The tab value is `"data"` or the active sheet's id; picking a sheet tab calls `setActiveSheet`.
- `SheetTabs` renders one tab per sheet in order. Right-click opens Rename, Duplicate, Delete (Delete disabled on the only sheet). Double-click swaps the label for an input: Enter or blur saves through `renameSheet`, Escape cancels, a rejected name shows a toast. The tab strip scrolls sideways when there are many sheets.
- The "New worksheet" button is enabled and calls `addSheet`. "New dashboard" and "New story" stay disabled. **As built:** the button sits outside the scrolling tab strip (its own file, `NewSheetButton.tsx`) so it can't scroll out of sight, and the open tab scrolls into view.
- The sheet view is keyed by the active sheet's id, so drag state and the status bar reset when switching.
- The view title shows the active sheet's name ([ChartRenderer.tsx:78](components/charts/ChartRenderer.tsx#L78)).
- "Go to worksheet" on the Data Source page opens the active sheet.

**Review checkpoint:**
- Build a bar chart on Sheet 1, add Sheet 2, build a line chart, switch back and forth → each sheet keeps its own chart, filters, marks and status bar.
- Duplicate a filtered sheet → the copy has the same filter; changing the copy leaves the original alone.
- Rename by double-click and by right-click; Escape cancels; a duplicate name shows the toast.
- Delete the active sheet from its tab → the neighbour opens; Ctrl+Z on the toolbar's Undo brings it back.
- Change a field's role on the Data Source page with pills of it on two sheets → both sheets update.
- 12 sheets → the tab strip scrolls, nothing overflows the window.
- Light and dark mode both look right.

## Step 4 — Regression and docs

**Rules (check before reporting):** write straightforward code someone else can read and debug at 3 AM · no clever shortcuts: no one-liners, chained ternaries, conditional spreads or type gymnastics · no hunting: each service function reads top to bottom in place, single-use helpers inlined, no chains of nested helpers across the file · comments one line, two at most, explaining why, never narrating · reply in 3–8 lines: judgment calls, risks, jump list, next step; no recap of the diff.

**Files:** [docs/PROTOTYPE_PLAN.md](docs/PROTOTYPE_PLAN.md).

- Run the demo script, the five reference charts and the edge-case file checks against a production build.
- Update the plan's status and "Not in the demo" list (more than one sheet is now built). Decide with the user whether the demo shows a second sheet; if yes, add one step to the demo script.

**Review checkpoint:**
- All automated runs pass with no browser errors.
- The user does the human dry run of the demo script on Thursday.

## Out of scope (deliberately)

Dashboards, stories, a second data source, reordering tabs by dragging, keyboard shortcuts for new sheet / undo, sheet tab colors, saving the workbook or surviving a browser refresh.
