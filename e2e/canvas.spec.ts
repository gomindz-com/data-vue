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
  // Region is on both sheets, so it's related on it straight away, with no dialog
  await expect(
    page.getByRole("button", { name: "Relationship: Sales and Region Summary" }),
  ).toHaveText("+");
  await expect(page.getByRole("dialog")).toHaveCount(0);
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
  // Only its own fields, as Tableau shows one table of the model at a time
  await expect(grid.locator("thead th")).toHaveCount(4);
  await expect(page.getByText("Not related yet")).toHaveCount(0);
});

test("a file added from the left pane is only listed, and dragging it in makes it a table", async () => {
  await page.getByLabel("Add a file to this data source").setInputFiles("public/samples/sales.csv");
  const listed = page.getByRole("listitem", { name: "sales.csv connection" });
  await expect(listed).toBeVisible();
  await expect(card("sales.csv")).toHaveCount(0);

  await listed.getByRole("button", { name: "sales.csv" }).dragTo(canvas());
  await expect(card("sales.csv")).toBeVisible();
  // Released nearest Region Summary, it relates to it on their shared Region field
  await expect(
    page.getByRole("button", { name: "Relationship: Region Summary and sales.csv" }),
  ).toHaveText("+");
});

test("removing a table takes it off the canvas and the grid goes back to the main table", async () => {
  await card("Region Summary").getByRole("button", { name: "Region Summary: table menu" }).click();
  await page.getByRole("menuitem", { name: "Remove" }).click();
  await expect(card("Region Summary")).toHaveCount(0);
  await expect(page.locator("[data-fields-table]")).toBeVisible();
  // Sales and sales.csv are still on the canvas; Region Summary stays listed, unchecked
  await expect(sheetList().getByLabel("on the canvas")).toHaveCount(2);
  await expect(sheetList().getByRole("button", { name: "Region Summary" })).toBeVisible();
});

test("a card dragged off the canvas onto the Sources pane is removed, as in Tableau", async () => {
  await expect(card("sales.csv")).toBeVisible();
  await card("sales.csv").dragTo(page.locator("aside").first());
  await expect(card("sales.csv")).toHaveCount(0);
  // No sheet used its fields, so it went without asking
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(card("Sales")).toBeVisible();
  // Its file stays in the Sources pane, ready to drag back in
  await expect(page.getByRole("listitem", { name: "sales.csv connection" })).toBeVisible();
});

test("a file added under a name already listed is numbered (1), (2)…", async () => {
  const add = page.getByLabel("Add a file to this data source");
  await add.setInputFiles("public/samples/sales.csv");
  await expect(page.getByRole("listitem", { name: "sales (1).csv connection" })).toBeVisible();
  await add.setInputFiles("public/samples/sales.csv");
  await expect(page.getByRole("listitem", { name: "sales (2).csv connection" })).toBeVisible();
  await expect(page.getByRole("listitem", { name: "sales.csv connection" })).toHaveCount(1);
});
