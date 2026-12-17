// Relating tables on the Data Source canvas: lookups add fields without repeating rows, bad keys
// are refused, and renames and unrelating carry through to the worksheets.
// Fixture: e2e/fixtures/moh-small.xlsx (node scripts/gen-moh-small.mjs)

import { expect, test, type Page } from "@playwright/test";
import { drag, statusBar, upload } from "./helpers";

test.describe.configure({ mode: "serial" });

let page: Page;
const pageErrors: string[] = [];

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await upload(page, "e2e/fixtures/moh-small.xlsx");
});

test.afterAll(async () => {
  expect(pageErrors).toEqual([]);
  await page.close();
});

const canvas = () => page.getByLabel("Data source canvas");
const sheetButton = (name: string) =>
  page.locator("aside").getByRole("list").getByRole("button", { name });
const card = (name: string) => page.locator(`[data-table-card="${name}"]`);
const panel = () => page.getByRole("dialog");
const columns = () => page.locator('[data-shelf="Columns"]');

// Relates the table straight away (no dialog), then opens the line to check how
const relatedOnDrop = async (line: string) => {
  await expect(page.getByRole("button", { name: line })).toHaveText("+");
  await expect(panel()).toHaveCount(0);
  await page.getByRole("button", { name: line }).click();
};

// Leaves a related table on the canvas, unrelated, for a later test
const unrelateInPanel = async () => {
  await panel().getByRole("button", { name: "Remove relationship" }).click();
  await panel().getByRole("alert").getByRole("button", { name: "Remove relationship" }).click();
  await expect(panel()).toHaveCount(0);
};

test("a dropped table with a matching field is related on it straight away, as in Tableau", async () => {
  await sheetButton("Facilities").dragTo(canvas());
  await relatedOnDrop("Relationship: Staff and Facilities");
  await expect(panel().getByLabel("Staff field 1")).toHaveValue("Facility_ID");
  await expect(panel().getByLabel("Facilities field 1")).toHaveValue("Facility_ID");
  await expect(panel().getByRole("status")).toContainText("Every Staff row matches");
  await panel().getByRole("button", { name: "Close" }).click();
  await expect(panel()).toHaveCount(0);
});

test("a lookup's fields chart without repeating staff rows; a clashing name is suffixed", async () => {
  await page.getByRole("tab", { name: "Sheet 1" }).click();
  await drag(page, "Region (Facilities)", "Columns");
  await drag(page, "Monthly_Salary", "Rows");
  // Two facility regions, and the eight staff salaries add up once each
  await expect(statusBar(page)).toContainText("2 marks");
  await expect(statusBar(page)).toContainText("136,000");
});

test("a table with no matching field opens its relationship; keys with other names pair by hand", async () => {
  await page.getByRole("tab", { name: "Data Source" }).click();
  await sheetButton("Cadres").dragTo(card("Staff"));
  await expect(panel()).toBeVisible();
  await panel().getByLabel("Staff field 1").selectOption("Cadre");
  await panel().getByLabel("Cadres field 1").selectOption("Cadre_Name");
  await expect(panel().getByRole("status")).toContainText(
    "2 of 8 Staff rows have no matching Cadres row",
  );
  await panel().getByRole("button", { name: "Relate" }).click();
  await expect(panel()).toHaveCount(0);
});

test("a table with several rows per key can relate, as in Tableau, and names the repeats", async () => {
  await sheetButton("Movements").dragTo(card("Staff"));
  await relatedOnDrop("Relationship: Staff and Movements");
  await expect(panel().getByLabel("Movements field 1")).toHaveValue("Staff_ID");
  await expect(panel().getByRole("status")).toContainText(
    "One Staff row can match several Movements rows (PS0001 (2 rows))",
  );
  await expect(panel().getByRole("button", { name: "Save" })).toBeEnabled();
  // Unrelated for now: the next test checks the Data pane greys it
  await unrelateInPanel();
});

test("the Data pane groups fields by table and greys a table that isn't related", async () => {
  await page.getByRole("tab", { name: "Sheet 1" }).click();
  const facilities = page.getByRole("region", { name: "Facilities fields" });
  await expect(facilities.getByText("Region (Facilities)", { exact: true })).toBeVisible();
  // Lookup numbers stay measures, as in Tableau: charts total each table on its own
  await expect(facilities.getByText("Beds", { exact: true })).toBeVisible();
  const movements = page.getByRole("region", { name: "Movements fields" });
  await expect(movements).toContainText("Relate this table");
  await expect(movements.locator('[aria-disabled="true"]')).toHaveCount(3);
  await page.getByRole("tab", { name: "Data Source" }).click();
});

test("relating Movements, with several rows per staff member, puts its fields in the Data pane", async () => {
  await page.getByRole("button", { name: "Relationship: Staff and Movements" }).click();
  await panel().getByLabel("Staff field 1").selectOption("Staff_ID");
  await panel().getByLabel("Movements field 1").selectOption("Staff_ID");
  await panel().getByRole("button", { name: "Relate" }).click();
  await expect(panel()).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Relationship: Staff and Movements" })).toHaveText(
    "+",
  );
  await page.getByRole("tab", { name: "Sheet 1" }).click();
  const movements = page.getByRole("region", { name: "Movements fields" });
  await expect(movements).not.toContainText("Relate this table");
  await expect(movements.getByText("Movement_Type", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Data Source" }).click();
});

test("renaming Staff's Region frees the name: the Facilities pill follows to Region", async () => {
  await page
    .getByTitle("Double-click to rename")
    .filter({ hasText: /^Region$/ })
    .first()
    .dblclick();
  await page.getByRole("textbox", { name: "Rename Region" }).fill("Zone");
  await page.keyboard.press("Enter");
  // The fields table and the grid header both show it
  await expect(
    page
      .getByTitle("Double-click to rename")
      .filter({ hasText: /^Zone$/ })
      .first(),
  ).toBeVisible();

  await page.getByRole("tab", { name: "Sheet 1" }).click();
  await expect(columns().getByText("Region", { exact: true })).toBeVisible();
  await expect(statusBar(page)).toContainText("2 marks");
});

test("a related table's own grid edits its fields, keys included", async () => {
  await page.getByRole("tab", { name: "Data Source" }).click();
  await card("Facilities").getByRole("button", { name: "Facilities", exact: true }).click();
  const fields = page.locator("[data-fields-table]");
  // Its key shows here too: it's Facilities' own column, though charts use Staff's
  await expect(
    fields.getByTitle("Double-click to rename").filter({ hasText: /^Facility_ID$/ }),
  ).toHaveCount(1);
  await fields
    .getByTitle("Double-click to rename")
    .filter({ hasText: /^Beds$/ })
    .dblclick();
  await page.getByRole("textbox", { name: "Rename Beds" }).fill("Bed_Count");
  await page.keyboard.press("Enter");
  await expect(
    fields.getByTitle("Double-click to rename").filter({ hasText: /^Bed_Count$/ }),
  ).toHaveCount(1);

  await page.getByRole("tab", { name: "Sheet 1" }).click();
  const facilities = page.getByRole("region", { name: "Facilities fields" });
  await expect(facilities.getByText("Bed_Count", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Data Source" }).click();
  await card("Staff").getByRole("button", { name: "Staff", exact: true }).click();
});

test("a dragged table connects to the closest related card, shown while dragging", async () => {
  await page.getByRole("tab", { name: "Data Source" }).click();
  // Released beside Facilities, not on it: the closest table in the tree still wins
  const facilities = await card("Facilities").boundingBox();
  if (!facilities) throw new Error("Facilities card not drawn");
  await sheetButton("Regions").hover();
  await page.mouse.down();
  // A small move starts the browser's drag; the next moves are dragover events on the canvas
  const start = await sheetButton("Regions").boundingBox();
  if (!start) throw new Error("Regions sheet not listed");
  await page.mouse.move(start.x + 20, start.y + 20);
  const target = { x: facilities.x + facilities.width + 40, y: facilities.y + 10 };
  await page.mouse.move(target.x, target.y, { steps: 8 });
  await page.mouse.move(target.x + 1, target.y);
  await expect(page.locator('[data-drop-target] [data-table-card="Facilities"]')).toBeVisible();
  await page.mouse.up();
  await relatedOnDrop("Relationship: Facilities and Regions");
  await expect(panel().getByLabel("Facilities field 1")).toHaveValue("Region");
  await expect(panel().getByRole("status")).toContainText("Every Facilities row matches");
  await panel().getByRole("button", { name: "Close" }).click();
});

test("a facility-level table with several rows per facility can relate under Facilities", async () => {
  await sheetButton("Establishment").dragTo(card("Facilities"));
  await relatedOnDrop("Relationship: Facilities and Establishment");
  await expect(panel().getByRole("status")).toContainText(
    "One Facilities row can match several Establishment rows (PF001 (2 rows))",
  );
  await expect(panel().getByRole("button", { name: "Save" })).toBeEnabled();
  // Unrelated here: the next test moves it as an unrelated card
  await unrelateInPanel();
});

test("a card on the canvas can be moved to hang from another card", async () => {
  // Unrelated, so it just moves
  await card("Establishment").dragTo(card("Staff"));
  await expect(
    page.getByRole("button", { name: "Relationship: Staff and Establishment" }),
  ).toBeVisible();
  // Staff re-centres with a slide; aim at it once it has stopped
  await expect
    .poll(async () => {
      const before = await card("Staff").boundingBox();
      await page.waitForTimeout(100);
      return JSON.stringify(before) === JSON.stringify(await card("Staff").boundingBox());
    })
    .toBe(true);
  // Related: its keys are asked for at the new parent; cancelling leaves it where it was
  await card("Regions").dragTo(card("Staff"));
  await expect(panel().getByRole("heading", { level: 2 })).toHaveText("Staff and Regions");
  await panel().getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("button", { name: "Relationship: Facilities and Regions" }),
  ).toBeVisible();
});

test("removing a relationship takes its fields off the worksheet, and moves no card", async () => {
  await page.getByRole("tab", { name: "Data Source" }).click();
  const regionsBefore = await card("Regions").boundingBox();
  await page.getByRole("button", { name: "Relationship: Staff and Facilities" }).click();
  await panel().getByRole("button", { name: "Remove relationship" }).click();
  await expect(panel().getByRole("alert")).toContainText(
    "Sheet 1 uses its fields and those of the tables below it",
  );
  await panel().getByRole("alert").getByRole("button", { name: "Remove relationship" }).click();
  await page.getByRole("tab", { name: "Sheet 1" }).click();
  await expect(columns().getByText("Region", { exact: true })).toHaveCount(0);
  // Facilities keeps its place with a "!"; Regions stays under it, still related to it
  await page.getByRole("tab", { name: "Data Source" }).click();
  await expect(page.getByRole("button", { name: "Relationship: Staff and Facilities" })).toHaveText(
    "!",
  );
  await expect(
    page.getByRole("button", { name: "Relationship: Facilities and Regions" }),
  ).toHaveText("+");
  await expect.poll(() => card("Regions").boundingBox()).toEqual(regionsBefore);
});
