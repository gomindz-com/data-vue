// The Data Source canvas: sheets and files become tables without touching the worksheets

import { expect, test, type Page } from "@playwright/test";
import { drag, goToSheet, upload } from "./helpers";

test.describe.configure({ mode: "serial" });

let page: Page;
const pageErrors: string[] = [];

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await upload(page, "public/samples/sales.xlsx");
});

test.afterAll(async () => {
  expect(pageErrors).toEqual([]);
  await page.close();
});

const card = (name: string) => page.locator(`[data-table-card="${name}"]`);
const canvas = () => page.getByLabel("Data source canvas");
const sheetList = () => page.locator("aside").getByRole("list");
const goToDataSource = () => page.getByRole("tab", { name: "Data Source" }).click();

test("the opened sheet is the main table, with no menu to remove it", async () => {
  await expect(card("Sales")).toBeVisible();
  await expect(card("Sales").getByRole("button", { name: "Sales: table menu" })).toHaveCount(0);
});

test("a sheet dragged onto the canvas becomes a table, and the worksheet keeps its pills", async () => {
  await goToSheet(page);
  await drag(page, "Region", "Columns");
  await goToDataSource();

  await sheetList().getByRole("button", { name: "Region Summary" }).dragTo(canvas());
  await expect(card("Region Summary")).toBeVisible();
  // The relationship dialog opens over the page; closing it leaves the table unrelated
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await expect(sheetList().getByLabel("on the canvas")).toHaveCount(2);

  await page.getByRole("tab", { name: "Sheet 1" }).click();
  await expect(page.locator('[data-shelf="Columns"]')).toContainText("Region");
  // Adding a table changed no field, so the pill move is still undoable
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator('[data-shelf="Columns"]')).not.toContainText("Region");
});

test("selecting a table shows its own rows", async () => {
  await goToDataSource();
  await card("Region Summary").getByRole("button", { name: "Region Summary", exact: true }).click();
  const grid = page.getByRole("table", { name: "Region Summary rows" });
  await expect(grid.locator("tbody tr")).toHaveCount(6);
  await expect(page.getByText("Not related yet")).toBeVisible();
});

test("a file added from the left pane becomes a table", async () => {
  await page.getByLabel("Add a file to this data source").setInputFiles("public/samples/sales.csv");
  await expect(card("sales.csv")).toBeVisible();
  // A new table opens its relationship straight away, as in Tableau
  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "Close" }).click();
});

test("removing a table takes it off the canvas and the grid goes back to the main table", async () => {
  await card("Region Summary").getByRole("button", { name: "Region Summary: table menu" }).click();
  await page.getByRole("menuitem", { name: "Remove" }).click();
  await expect(card("Region Summary")).toHaveCount(0);
  await expect(page.locator("[data-fields-table]")).toBeVisible();
  await expect(sheetList().getByLabel("on the canvas")).toHaveCount(1);
});
