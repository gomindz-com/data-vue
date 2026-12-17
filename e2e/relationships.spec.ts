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
const panel = () => page.getByRole("region", { name: "Edit relationship" });
const columns = () => page.locator('[data-shelf="Columns"]');

test("a dropped table opens its relationship, with the matching field suggested", async () => {
  await sheetButton("Facilities").dragTo(canvas());
  await expect(panel()).toBeVisible();
  await expect(panel().getByLabel("Staff field 1")).toHaveValue("Facility_ID");
  await expect(panel().getByLabel("Facilities field 1")).toHaveValue("Facility_ID");
  await expect(panel().getByRole("status")).toContainText("Every Staff row matches");
  await panel().getByRole("button", { name: "Relate" }).click();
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

test("unmatched rows are reported, and keys with other names can be paired by hand", async () => {
  await page.getByRole("tab", { name: "Data Source" }).click();
  await sheetButton("Cadres").dragTo(canvas());
  await panel().getByLabel("Staff field 1").selectOption("Cadre");
  await panel().getByLabel("Cadres field 1").selectOption("Cadre_Name");
  await expect(panel().getByRole("status")).toContainText(
    "2 of 8 Staff rows have no matching Cadres row",
  );
  await panel().getByRole("button", { name: "Relate" }).click();
  await expect(panel()).toHaveCount(0);
});

test("a table with several rows per key is refused, and names the repeats", async () => {
  await sheetButton("Movements").dragTo(canvas());
  await panel().getByLabel("Staff field 1").selectOption("Staff_ID");
  await panel().getByLabel("Movements field 1").selectOption("Staff_ID");
  await expect(panel().getByRole("status")).toContainText(
    "Movements has more than one row for PS0001 (2 rows)",
  );
  await expect(panel().getByRole("button", { name: "Relate" })).toBeDisabled();
  await panel().getByRole("button", { name: "Close" }).click();
});

test("the Data pane groups fields by table and greys a table that isn't related", async () => {
  await page.getByRole("tab", { name: "Sheet 1" }).click();
  const facilities = page.getByRole("region", { name: "Facilities fields" });
  await expect(facilities.getByText("Region (Facilities)", { exact: true })).toBeVisible();
  // Lookup numbers start as dimensions: a SUM of Beds over staff rows would repeat them
  await expect(facilities.getByText("Beds", { exact: true })).toBeVisible();
  const movements = page.getByRole("region", { name: "Movements fields" });
  await expect(movements).toContainText("Relate this table");
  await expect(movements.locator('[aria-disabled="true"]')).toHaveCount(3);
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

test("a table dropped on a related card hangs from it, as in Tableau", async () => {
  await page.getByRole("tab", { name: "Data Source" }).click();
  await sheetButton("Regions").dragTo(page.locator('[data-table-card="Facilities"]'));
  await expect(panel().getByLabel("Relate Regions to")).toHaveValue(/t_/);
  await expect(panel().getByRole("heading")).toHaveText("Facilities and Regions");
  await expect(panel().getByLabel("Facilities field 1")).toHaveValue("Region");
  await expect(panel().getByRole("status")).toContainText("Every Facilities row matches");
  await panel().getByRole("button", { name: "Relate" }).click();
  await expect(panel()).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Relationship: Facilities and Regions" }),
  ).toBeVisible();
});

test("a facility-level table with several rows per facility is refused until phase 2", async () => {
  await sheetButton("Establishment").dragTo(page.locator('[data-table-card="Facilities"]'));
  await expect(panel().getByRole("status")).toContainText(
    "Establishment has more than one row for PF001 (2 rows)",
  );
  await panel().getByRole("button", { name: "Close" }).click();
});

test("removing a relationship takes its fields off the worksheet", async () => {
  await page.getByRole("tab", { name: "Data Source" }).click();
  await page.getByRole("button", { name: "Relationship: Staff and Facilities" }).click();
  await panel().getByRole("button", { name: "Remove relationship" }).click();
  await expect(panel().getByRole("alert")).toContainText(
    "Sheet 1 uses its fields and those of the tables below it",
  );
  await panel().getByRole("alert").getByRole("button", { name: "Remove relationship" }).click();
  await page.getByRole("tab", { name: "Sheet 1" }).click();
  await expect(columns().getByText("Region", { exact: true })).toHaveCount(0);
  // Regions hung from Facilities, so it left the view too
  await page.getByRole("tab", { name: "Data Source" }).click();
  await expect(page.getByRole("button", { name: "Relationship: Staff and Regions" })).toBeVisible();
});
