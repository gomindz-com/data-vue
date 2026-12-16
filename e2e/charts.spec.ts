// Charts suite: real drags onto shelves; numbers checked against totals computed from the CSV.
// One page walks through the steps in order, so DuckDB starts once.

import { expect, test, type Page } from "@playwright/test";
import { drag, goToSheet, newSheet, pickDateLevel, statusBar, upload } from "./helpers";

// From the CSV itself (summed independently): all Sales, and all Sales except Banjul
const TOTAL_SALES = "10,485,494.85";
const WITHOUT_BANJUL = "8,856,519.88";

test.describe.configure({ mode: "serial" });

let page: Page;
const pageErrors: string[] = [];

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await upload(page, "public/samples/superstore-gm.csv");
});

test.afterAll(async () => {
  expect(pageErrors).toEqual([]);
  await page.close();
});

test("Data Source preview pages through DuckDB", async () => {
  await expect(page.getByText("1,000 rows", { exact: true })).toBeVisible();
  const firstCell = page.locator("table").last().locator("tbody tr td").first();
  await expect(firstCell).toHaveText("GM-2025-0001");
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("Page 2 of 10")).toBeVisible();
  await expect(firstCell).toHaveText("GM-2025-0101");
});

test("bar: a dimension and a measure", async () => {
  await goToSheet(page);
  await drag(page, "Region", "Columns");
  await drag(page, "Sales", "Rows");
  await expect(statusBar(page)).toContainText("7 marks");
  await expect(statusBar(page)).toContainText(`SUM(Sales): ${TOTAL_SALES}`);
});

test("color: one series per Segment, with a legend", async () => {
  await drag(page, "Segment", "Color");
  await expect(statusBar(page)).toContainText("21 marks");
  for (const segment of ["Consumer", "Corporate", "Home Office"]) {
    await expect(page.getByText(segment, { exact: true }).first()).toBeVisible();
  }
});

test("filter: unticking Banjul takes its sales out", async () => {
  await drag(page, "Region", "Filters");
  const checklist = page.getByText("Filter Region");
  if (!(await checklist.isVisible())) {
    await page.locator('[data-shelf="Filters"]').getByRole("button", { name: /Region/ }).first().click();
  }
  await expect(checklist).toBeVisible();
  await page.locator("label", { hasText: /^Banjul$/ }).locator("input").click();
  await page.keyboard.press("Escape");
  await expect(statusBar(page)).toContainText(`SUM(Sales): ${WITHOUT_BANJUL}`);
  await expect(page.getByText(/Region: 6 of 7/)).toBeVisible();
});

// Acceptance view 4, done the Tableau way: tick Banjul, then Exclude
test("exclude: Banjul ticked and excluded leaves six bars", async () => {
  await newSheet(page);
  await drag(page, "Region", "Columns");
  await drag(page, "Sales", "Rows");
  await drag(page, "Region", "Filters");
  await expect(page.getByText("Filter Region")).toBeVisible();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.locator("label", { hasText: /^Banjul$/ }).locator("input").click();
  await page.locator("label", { hasText: /^Exclude$/ }).locator("input").click();
  await expect(page.getByText("1 excluded")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(statusBar(page)).toContainText("6 marks");
  await expect(statusBar(page)).toContainText(`SUM(Sales): ${WITHOUT_BANJUL}`);
  await expect(page.getByText("Region: excluding Banjul")).toBeVisible();
  await expect(page.locator('[data-shelf="Filters"]').getByTitle("1 excluded")).toHaveText("−1");
});

// Acceptance view 5: losses one color, profits another, with a gradient legend
test("measure on Color: Profit shades bars on a diverging gradient", async () => {
  await newSheet(page);
  await drag(page, "Sub-Category", "Rows");
  await drag(page, "Profit", "Columns");
  await drag(page, "Profit", "Color");
  await expect(statusBar(page)).toContainText("11 marks");
  const legend = page.getByLabel("SUM(Profit) color legend");
  await expect(legend).toBeVisible();
  // Its ends: Tables' loss and Phones' profit (from the CSV)
  await expect(legend).toContainText("-68.4K");
  await expect(legend).toContainText("483.5K");
  // Tables and Machines lose money (from the CSV); the other nine make it
  const fills = await page.locator("main svg path[data-mark]").evaluateAll((paths) =>
    paths.map((p) => p.getAttribute("fill") ?? "")
  );
  expect(fills.filter((f) => f.includes("--div-neg"))).toHaveLength(2);
  expect(fills.filter((f) => f.includes("--div-pos"))).toHaveLength(9);
});

// Acceptance view 6: 2025 only, and sub-categories whose SUM(Profit) is at most 10,000.
// From the CSV: Bookcases, Machines, Storage and Tables, with these Sales.
test("weaker sub-categories in 2025: a date filter by year and a measure filter", async () => {
  await newSheet(page);
  await drag(page, "Sub-Category", "Rows");
  await drag(page, "Sales", "Columns");
  await drag(page, "Order Date", "Filters");
  await expect(page.getByText("Filter Order Date")).toBeVisible();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.locator("label", { hasText: /^2025$/ }).locator("input").click();
  await page.keyboard.press("Escape");

  await drag(page, "Profit", "Filters");
  await expect(page.getByText("Filter SUM(Profit)")).toBeVisible();
  await page.getByLabel("At most").fill("10000");
  await page.keyboard.press("Escape");

  await expect(statusBar(page)).toContainText("4 marks");
  await expect(statusBar(page)).toContainText("SUM(Sales): 2,184,130.21");
  await expect(page.getByText(/Order Date: 2025 · SUM\(Profit\) at most 10,000/)).toBeVisible();
});

// Acceptance view 7: Region bars labelled with Sales, sorted largest first from the axis
test("sorted and labelled: quick sort puts Kanifing first, every bar shows its value", async () => {
  await newSheet(page);
  await drag(page, "Region", "Rows");
  await drag(page, "Sales", "Columns");
  await drag(page, "Sales", "Label");
  const labels = page.locator("[data-mark-label]");
  await expect(labels).toHaveCount(7);
  await expect(page.getByText(/Labels show/)).toHaveCount(0);

  await page.getByRole("button", { name: "Sort by SUM(Sales): show largest first" }).click();
  await expect(labels.first()).toHaveText("2.9M");
  await expect(page.getByRole("button", { name: /show smallest first/ })).toBeVisible();
  await page.getByRole("button", { name: /show smallest first/ }).click();
  await expect(labels.first()).toHaveText("748.6K");
});

// Acceptance view 9: Top 5 ranks inside the Region filter, so it's the top 5 in West Coast.
// From the CSV: Phones, Machines, Accessories, Tables and Chairs, with these Sales.
test("top 5 sub-categories in West Coast: Top N ranks after the other filters", async () => {
  await newSheet(page);
  await drag(page, "Sub-Category", "Rows");
  await drag(page, "Sales", "Columns");
  await drag(page, "Region", "Filters");
  await expect(page.getByText("Filter Region")).toBeVisible();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.locator("label", { hasText: /^West Coast$/ }).locator("input").click();
  await page.keyboard.press("Escape");

  await drag(page, "Sub-Category", "Filters");
  await expect(page.getByText("Filter Sub-Category")).toBeVisible();
  await page.getByLabel("Top", { exact: true }).check();
  await page.getByLabel("How many").fill("5");
  await page.keyboard.press("Escape");

  await expect(statusBar(page)).toContainText("5 marks");
  await expect(statusBar(page)).toContainText("SUM(Sales): 2,366,812.3");
  await expect(page.getByText(/Sub-Category: top 5 by SUM\(Sales\)/)).toBeVisible();
});

// Acceptance view 10: two measures on Rows make two charts, one axis each, over shared months
test("Sales and Profit by month: two stacked line charts, one axis each", async () => {
  await newSheet(page);
  await drag(page, "Order Date", "Columns");
  await drag(page, "Sales", "Rows");
  await drag(page, "Profit", "Rows");
  await expect(page.getByLabel("One chart per measure").locator("svg[role=img]")).toHaveCount(2);
  await expect(statusBar(page)).toContainText("48 marks");
  await expect(statusBar(page)).toContainText("2 rows by 1 column");
  await expect(statusBar(page)).toContainText(`${TOTAL_SALES} · SUM(Profit): 773,718.18`);
  await expect(page.getByText(/Not shown yet/)).toHaveCount(0);
  await expect(page.getByText(/Sales and Profit by month of Order Date/)).toBeVisible();
});

test("card: a measure on Label", async () => {
  await newSheet(page);
  await drag(page, "Sales", "Label");
  await expect(statusBar(page)).toContainText("1 mark");
  await expect(statusBar(page)).toContainText(TOTAL_SALES);
});

test("line: a date and a measure, by month", async () => {
  await newSheet(page);
  await drag(page, "Order Date", "Columns");
  await drag(page, "Sales", "Rows");
  await expect(statusBar(page)).toContainText("24 marks");
});

// Acceptance view 2: a date part merges years, a date value keeps them apart
test("date part vs value: MONTH part has 12 points, MONTH value 24", async () => {
  await newSheet(page);
  await drag(page, "Order Date", "Columns");
  await drag(page, "Sales", "Rows");
  await pickDateLevel(page, "MONTH(Order Date)", "Date part", "Month");
  await expect(statusBar(page)).toContainText("12 marks");
  await expect(page.getByText("Sales by month of Order Date, years combined")).toBeVisible();
  await pickDateLevel(page, "MONTH(Order Date)", "Date value", "Month");
  await expect(statusBar(page)).toContainText("24 marks");
  await expect(statusBar(page)).toContainText(`SUM(Sales): ${TOTAL_SALES}`);
});

// Acceptance view 3: a second copy of a date drills one level finer, nested under the first
test("YEAR then QUARTER: quarters nested under year headers", async () => {
  await newSheet(page);
  await drag(page, "Order Date", "Columns");
  await pickDateLevel(page, "MONTH(Order Date)", "Date part", "Year");
  await drag(page, "Order Date", "Columns");
  await drag(page, "Sales", "Rows");
  await expect(page.locator('[data-shelf="Columns"]')).toContainText("QUARTER(Order Date)");
  await expect(statusBar(page)).toContainText("2 panes by Order Date");
  await expect(statusBar(page)).toContainText("8 marks");
  await expect(page.locator('[data-pane="2025"]')).toContainText("Q4");
  await expect(page.getByText("Sales by year of Order Date and quarter of Order Date")).toBeVisible();
});

test("scatter: aggregated to one dot; Aggregate measures off gives one per row", async () => {
  await newSheet(page);
  await drag(page, "Sales", "Columns");
  await drag(page, "Profit", "Rows");
  await expect(statusBar(page)).toContainText("1 mark");
  await page.getByLabel("Aggregate measures").uncheck();
  await expect(statusBar(page)).toContainText("1,000 marks");
  await page.getByLabel("Aggregate measures").check();
  await expect(statusBar(page)).toContainText("1 mark");
});

// Acceptance view 8: one dot per Sub-Category and Segment (33 in the CSV), sized by Quantity
test("scatter with Detail, Color and Size: 33 dots with color and size legends", async () => {
  await newSheet(page);
  await drag(page, "Sales", "Columns");
  await drag(page, "Profit", "Rows");
  await drag(page, "Sub-Category", "Detail");
  await drag(page, "Segment", "Color");
  await drag(page, "Quantity", "Size");
  await expect(statusBar(page)).toContainText("33 marks");
  await expect(page.getByLabel("SUM(Quantity) size legend")).toBeVisible();
  await expect(page.getByText(/Profit vs Sales · aggregated · one point per Sub-Category/)).toBeVisible();
  await expect(page.locator("svg circle[data-mark]")).toHaveCount(33);
});

test("panes: two dimensions on Columns", async () => {
  await newSheet(page);
  await drag(page, "Region", "Columns");
  await drag(page, "Segment", "Columns");
  await drag(page, "Sales", "Rows");
  await expect(statusBar(page)).toContainText("7 panes by Region");
  await expect(statusBar(page)).toContainText("21 marks");
});

test("nested panes: each category shows only its own sub-categories", async () => {
  await newSheet(page);
  await drag(page, "Category", "Columns");
  await drag(page, "Sub-Category", "Columns");
  await drag(page, "Sales", "Rows");
  await expect(statusBar(page)).toContainText("3 panes by Category");
  await expect(statusBar(page)).toContainText("11 marks");
  const furniture = page.locator('[data-pane="Furniture"]');
  await expect(furniture).toContainText("Bookcases");
  await expect(furniture).not.toContainText("Phones");
});

test("pie: chosen from the Marks menu", async () => {
  await newSheet(page);
  await drag(page, "Segment", "Columns");
  await drag(page, "Sales", "Rows");
  await expect(statusBar(page)).toContainText("3 marks");
  await page.getByRole("button", { name: "Mark type" }).click();
  await page.getByRole("menuitemradio", { name: /Pie/ }).click();
  await expect(page.getByRole("button", { name: "Mark type" })).toContainText("Pie");
  // One slice per segment (the chart may draw other paths too)
  await expect.poll(() => page.locator("main svg path").count()).toBeGreaterThanOrEqual(3);
});

test("undo and redo in quick succession settle on the final shelves", async () => {
  await newSheet(page);
  await drag(page, "Category", "Columns");
  await drag(page, "Sales", "Rows");
  await drag(page, "Region", "Color");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(statusBar(page)).toContainText("3 marks");
  await expect(statusBar(page)).toContainText(`SUM(Sales): ${TOTAL_SALES}`);
});

test("a field with exactly 1,000 values can still be filtered", async () => {
  await drag(page, "Order ID", "Filters");
  await expect(page.getByText("Filter Order ID")).toBeVisible();
  await expect(page.getByText(/Filters work on fields with up to/)).toHaveCount(0);
  await page.keyboard.press("Escape");
});

test("dashboard tiles load from the shared cache", async () => {
  await page.getByRole("button", { name: "New dashboard" }).click();
  const addButtons = page.getByRole("button", { name: /^Add .* to the dashboard$/ });
  for (let i = 0; i < 3; i++) await addButtons.first().click();
  await expect(page.getByText("Loading data…")).toHaveCount(0);
  await expect(page.getByText(/Couldn.t/)).toHaveCount(0);
});
