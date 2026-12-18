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
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await expect(statusBar(page)).toContainText(`SUM(Sales): ${WITHOUT_BANJUL}`);
  await expect(page.getByText(/Region: 6 of 7/)).toBeVisible();
});

// Cancel throws the draft away: the sheet keeps the filter it had
test("filter dialog: Cancel leaves the filter as it was", async () => {
  await page.locator('[data-shelf="Filters"]').getByRole("button", { name: /Region/ }).first().click();
  await expect(page.getByText("Filter Region")).toBeVisible();
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Filter Region")).toHaveCount(0);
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
  await page.getByRole("button", { name: "None", exact: true }).click();
  await page.locator("label", { hasText: /^Banjul$/ }).locator("input").click();
  await page.locator("label", { hasText: /^Exclude$/ }).locator("input").click();
  await expect(page.getByLabel("Filter summary")).toContainText("Excluded 1 of 7 values");
  await page.getByRole("button", { name: "OK", exact: true }).click();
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
  await page.getByRole("button", { name: "None", exact: true }).click();
  await page.locator("label", { hasText: /^2025$/ }).locator("input").click();
  await page.getByRole("button", { name: "OK", exact: true }).click();

  await drag(page, "Profit", "Filters");
  await expect(page.getByText("Filter SUM(Profit)")).toBeVisible();
  await page.getByLabel("At most").fill("10000");
  await page.keyboard.press("Escape");

  await expect(statusBar(page)).toContainText("4 marks");
  await expect(statusBar(page)).toContainText("SUM(Sales): 2,184,130.21");
  await expect(page.getByText(/Order Date: 2025 · SUM\(Profit\) at most 10,000/)).toBeVisible();
});

// A range of dates keeps both end days; Sales from 1 Mar to 30 Jun 2025, summed from the CSV.
// The weekday part lists the seven days.
test("date range filter and the weekday part", async () => {
  await newSheet(page);
  await drag(page, "Order Date", "Columns");
  await drag(page, "Sales", "Rows");
  await pickDateLevel(page, "MONTH(Order Date)", "Date part", "Weekday");
  await expect(statusBar(page)).toContainText("7 marks");
  await expect(page.getByText("Sales by weekday of Order Date, years combined")).toBeVisible();
  await expect(page.locator("main svg text").filter({ hasText: "Monday" })).toHaveCount(1);

  await drag(page, "Order Date", "Filters");
  await page.getByLabel("Filter by date level").selectOption("range");
  await page.getByLabel("From date").fill("2025-03-01");
  await page.getByLabel("To date").fill("2025-06-30");
  await page.keyboard.press("Escape");
  await expect(statusBar(page)).toContainText("SUM(Sales): 2,184,012.78");
  await expect(page.getByText("Order Date: 1 Mar 2025 to 30 Jun 2025")).toBeVisible();
});

// Tooltip fields show on hover without splitting the bars: still seven
test("Tooltip: a measure and a dimension shown on hover", async () => {
  await newSheet(page);
  await drag(page, "Region", "Columns");
  await drag(page, "Sales", "Rows");
  await drag(page, "Profit", "Tooltip");
  await drag(page, "Segment", "Tooltip");
  await expect(statusBar(page)).toContainText("7 marks");
  const kanifing = await page.locator("main svg text").filter({ hasText: "Kanifing" }).boundingBox();
  if (!kanifing) throw new Error("Can't see the Kanifing bar");
  await page.mouse.move(kanifing.x + kanifing.width / 2, kanifing.y - 60);
  const card = page.getByRole("tooltip");
  await expect(card).toContainText("SUM(Profit)");
  await expect(card).toContainText("Segment*");

  // Drawn on the page, not in the chart frame, so a frame can't clip it; kept inside the window
  expect(await card.evaluate((element) => element.parentElement === document.body)).toBe(true);
  const last = await page.locator("main svg text").filter({ hasText: "West Coast" }).boundingBox();
  if (!last) throw new Error("Can't see the West Coast bar");
  await page.mouse.move(last.x + last.width / 2, last.y - 60);
  await expect(card).toHaveCSS("opacity", "1");
  const box = await card.boundingBox();
  const size = page.viewportSize();
  expect((box?.x ?? Infinity) + (box?.width ?? 0)).toBeLessThanOrEqual(size?.width ?? 0);
});

// The sort menu on a dimension pill: Z to A, then by the measure; Median adds no total
test("sort menu on a pill, and Median", async () => {
  await newSheet(page);
  await drag(page, "Region", "Rows");
  await drag(page, "Sales", "Columns");
  const sortBy = async (option: string) => {
    await page.getByRole("button", { name: "Region: sort", exact: true }).click();
    await page.getByRole("menuitemradio", { name: option }).click();
  };
  const firstRow = () => page.locator("main svg text").filter({ hasText: /^(Banjul|West Coast|Kanifing)/ }).first();
  await sortBy("Z to A");
  await expect(firstRow()).toHaveText(/West Coast/);
  await sortBy("By measure, largest first");
  await expect(firstRow()).toHaveText(/Kanifing/);

  await page.getByRole("button", { name: "SUM(Sales): aggregation", exact: true }).click();
  await page.getByRole("menuitemradio", { name: "Median" }).click();
  await expect(page.locator('[data-shelf="Columns"]')).toContainText("MEDIAN(Sales)");
  await expect(statusBar(page)).toContainText("7 marks");
  await expect(statusBar(page)).not.toContainText("MEDIAN(Sales):");
});

// Clicking a legend item highlights its marks and dims the rest; clicking it again clears
test("legend highlight", async () => {
  await newSheet(page);
  await drag(page, "Region", "Columns");
  await drag(page, "Sales", "Rows");
  await drag(page, "Segment", "Color");
  const corporate = page.getByRole("button", { name: "Corporate", exact: true });
  await corporate.click();
  await expect(corporate).toHaveAttribute("aria-pressed", "true");
  const dimmed = page.locator("main svg [fill*='color-mix']");
  await expect(dimmed.first()).toBeAttached();
  await corporate.click();
  await expect(corporate).toHaveAttribute("aria-pressed", "false");
  await expect(dimmed).toHaveCount(0);
});

// The brief's Show Me check: every type that fits builds when clicked, and Show Me then
// outlines that same type (its layout and Automatic agree)
async function clickEveryShowMeType() {
  const showMe = page.locator("aside").filter({ has: page.getByText("Show Me", { exact: true }) });
  const buttons = showMe.locator("button[aria-pressed]");
  const names: string[] = [];
  for (const button of await buttons.all()) {
    if ((await button.getAttribute("aria-disabled")) !== "true") {
      names.push((await button.getAttribute("aria-label")) ?? "");
    }
  }
  // Pie and treemap keep one dimension and the card none, dropping the rest, so they go last
  const dropped = (name: string) => {
    if (name === "Card (one number)") return 2;
    if (name === "Pie chart" || name === "Treemap") return 1;
    return 0;
  };
  names.sort((a, b) => dropped(a) - dropped(b));
  for (const name of names) {
    const button = showMe.getByRole("button", { name, exact: true });
    await button.click();
    // Vertical bars keep a Color split, and split bars are Show Me's Stacked bars
    let expected = name;
    if (name === "Vertical bars" && (await page.getByText("Segment", { exact: true }).count()) > 1) {
      expected = "Stacked bars";
    }
    const outlined = showMe.getByRole("button", { name: expected, exact: true });
    await expect(outlined, name).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("doesn't fit this view")).toHaveCount(0);
    await expect(statusBar(page)).toContainText(/\d+ marks?/);
  }
  return names;
}

test("every Show Me type that fits builds when clicked", async () => {
  await newSheet(page);
  await drag(page, "Region", "Columns");
  await drag(page, "Sales", "Rows");
  await drag(page, "Segment", "Color");
  const built = await clickEveryShowMeType();
  expect(built).toEqual(expect.arrayContaining(["Side-by-side bars", "Circle view", "Highlight table"]));

  await newSheet(page);
  await drag(page, "Order Date", "Columns");
  await drag(page, "Sales", "Rows");
  expect(await clickEveryShowMeType()).toEqual(expect.arrayContaining(["Lines (discrete)", "Lines (continuous)"]));
});

// Tableau's highlight table: Profit crosses 0, so cells diverge from gray at 0. From the CSV,
// 12 of the 76 Region × Sub-Category cells are losses.
test("highlight table of Profit: losses and gains on a diverging ramp", async () => {
  await newSheet(page);
  await drag(page, "Sub-Category", "Columns");
  await drag(page, "Profit", "Rows");
  await drag(page, "Region", "Color");
  await page.getByRole("button", { name: "Highlight table" }).click();
  const heatmap = page.getByRole("img", { name: "Heatmap of SUM(Profit)" });
  await expect(heatmap.locator("[data-mark]")).toHaveCount(76);
  await expect(heatmap.locator('[data-mark][fill*="--div-neg"]')).toHaveCount(12);
  await expect(heatmap.locator('[data-mark][fill*="--div-pos"]')).toHaveCount(64);
  await expect(heatmap.getByText("0", { exact: true })).toBeVisible();
});

// As in Tableau: 11 sub-categories on Color keep 11 series; the 8 slots repeat, nothing folds
test("color past 8 values: every value keeps its own series and legend entry", async () => {
  await newSheet(page);
  await drag(page, "Region", "Columns");
  await drag(page, "Sales", "Rows");
  await drag(page, "Sub-Category", "Color");
  const legend = page.locator("ul").filter({ has: page.getByRole("button", { name: "Accessories" }) });
  await expect(legend.getByRole("button")).toHaveCount(11);
  await expect(legend.getByRole("button", { name: "Other", exact: true })).toHaveCount(0);
  const swatch = (name: string) =>
    legend.getByRole("button", { name }).locator("span").first().getAttribute("style");
  expect(await swatch("Phones")).toBe(await swatch("Accessories"));
  expect(await swatch("Art")).not.toBe(await swatch("Accessories"));
});

test("Show Me names what each type needs, by field kind", async () => {
  await page.getByRole("button", { name: "Highlight table" }).hover();
  await expect(page.getByText("For Highlight table try:")).toBeVisible();
  const hint = page.getByRole("list").filter({ hasText: "Dimensions" });
  await expect(hint).toContainText("2Dimensions");
  await expect(hint).toContainText("1Measure");
  await page.getByRole("button", { name: "Lines (continuous)" }).hover();
  await expect(page.getByText("Date", { exact: true })).toBeVisible();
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
  await page.getByRole("button", { name: "None", exact: true }).click();
  await page.locator("label", { hasText: /^West Coast$/ }).locator("input").click();
  await page.getByRole("button", { name: "OK", exact: true }).click();

  await drag(page, "Sub-Category", "Filters");
  await expect(page.getByText("Filter Sub-Category")).toBeVisible();
  await page.getByRole("tab", { name: "Top" }).click();
  await page.getByRole("radio", { name: "By field" }).check();
  await page.getByLabel("How many").fill("5");
  await page.getByRole("button", { name: "OK", exact: true }).click();

  await expect(statusBar(page)).toContainText("5 marks");
  await expect(statusBar(page)).toContainText("SUM(Sales): 2,366,812.3");
  await expect(page.getByText(/Sub-Category: top 5 by SUM\(Sales\)/)).toBeVisible();
});

// The dialog's Wildcard and Condition tabs. From the CSV: three regions contain "river";
// Machines and Tables lose money.
test("filter dialog: a wildcard on Region and a Profit condition on Sub-Category", async () => {
  await newSheet(page);
  await drag(page, "Region", "Columns");
  await drag(page, "Sales", "Rows");
  await drag(page, "Region", "Filters");
  await expect(page.getByText("Filter Region")).toBeVisible();
  await page.getByRole("tab", { name: "Wildcard" }).click();
  await page.getByLabel("Match value").fill("river");
  await page.getByRole("tab", { name: "General" }).click();
  await expect(page.getByLabel("Filter summary")).toContainText('Contains "river"');
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await expect(statusBar(page)).toContainText("3 marks");
  await expect(page.getByText(/Region: contains "river"/)).toBeVisible();

  await newSheet(page);
  await drag(page, "Sub-Category", "Rows");
  await drag(page, "Profit", "Columns");
  await drag(page, "Sub-Category", "Filters");
  await expect(page.getByText("Filter Sub-Category")).toBeVisible();
  await page.getByRole("tab", { name: "Condition" }).click();
  await page.getByRole("radio", { name: "By field" }).check();
  await page.getByLabel("Condition comparison").selectOption("<");
  await page.getByLabel("Condition value").fill("0");
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await expect(statusBar(page)).toContainText("2 marks");
  await expect(statusBar(page)).toContainText("SUM(Profit): -85,692.92");
  await expect(page.locator('[data-shelf="Filters"]').getByTitle("SUM(Profit) < 0")).toBeVisible();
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

// Tableau's blue and green: a date starts discrete; Continuous turns its pill green. A discrete
// measure makes headers, so Region by discrete SUM(Sales) is a text table.
test("discrete and continuous: switching a date and a measure", async () => {
  await newSheet(page);
  await drag(page, "Order Date", "Columns");
  await drag(page, "Sales", "Rows");
  const datePill = page.getByRole("button", { name: "MONTH(Order Date): date level", exact: true });
  await expect(datePill.locator("..")).toHaveClass(/bg-dimension/);
  await pickDateLevel(page, "MONTH(Order Date)", "Show as", "Continuous");
  await expect(datePill.locator("..")).toHaveClass(/bg-measure/);
  await expect(statusBar(page)).toContainText("24 marks");

  await newSheet(page);
  await drag(page, "Region", "Rows");
  await drag(page, "Sales", "Columns");
  await page.getByRole("button", { name: "SUM(Sales): aggregation", exact: true }).click();
  await page.getByRole("group", { name: "Show as" }).getByRole("menuitemradio", { name: "Discrete" }).click();
  await expect(page.locator("main table")).toBeVisible();
  await expect(statusBar(page)).toContainText("7 marks");
  await expect(statusBar(page)).toContainText(`SUM(Sales): ${TOTAL_SALES}`);
});

// Drags a pill from where it sits to a point on the page, the way a person would
async function dragPill(page: Page, from: string, pill: string, to: { x: number; y: number }) {
  const source = page.locator(`[data-shelf="${from}"] [data-pill]`).filter({ hasText: pill });
  const box = await source.boundingBox();
  if (!box) throw new Error(`Can't see ${pill} on ${from}`);
  await page.mouse.move(box.x + 6, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 16, box.y + box.height / 2 + 6, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.move(to.x + 1, to.y + 1, { steps: 2 });
  await page.waitForTimeout(120);
  await page.mouse.up();
}

async function shelfEnd(page: Page, shelf: string) {
  const box = await page.locator(`[data-shelf="${shelf}"]`).boundingBox();
  if (!box) throw new Error(`Can't see ${shelf}`);
  return { x: box.x + box.width - 40, y: box.y + box.height / 2 };
}

// Pills move between shelves keeping their settings, reorder within a shelf, and leave when
// dropped off every shelf
test("moving pills: between shelves, within a shelf, and off", async () => {
  await newSheet(page);
  await drag(page, "Region", "Columns");
  await drag(page, "Sales", "Rows");
  await dragPill(page, "Columns", "Region", await shelfEnd(page, "Rows"));
  await dragPill(page, "Rows", "SUM(Sales)", await shelfEnd(page, "Columns"));
  await expect(page.locator('[data-shelf="Rows"]')).toHaveText("Region");
  await expect(page.locator('[data-shelf="Columns"]')).toHaveText("SUM(Sales)");
  await expect(statusBar(page)).toContainText("7 marks");

  await drag(page, "Segment", "Rows");
  const region = await page.locator('[data-shelf="Rows"] [data-pill]').first().boundingBox();
  if (!region) throw new Error("Can't see Region");
  await dragPill(page, "Rows", "Segment", { x: region.x + 2, y: region.y + region.height / 2 });
  await expect(page.locator('[data-shelf="Rows"] [data-pill]').first()).toHaveText("Segment");

  const chart = await page.locator("main").last().boundingBox();
  if (!chart) throw new Error("Can't see the chart");
  await dragPill(page, "Rows", "Segment", { x: chart.x + chart.width / 2, y: chart.y + chart.height - 80 });
  await expect(page.locator('[data-shelf="Rows"]')).toHaveText("Region");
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
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
});

test("dashboard tiles load from the shared cache", async () => {
  await page.getByRole("button", { name: "New dashboard" }).click();
  const addButtons = page.getByRole("button", { name: /^Add .* to the dashboard$/ });
  for (let i = 0; i < 3; i++) await addButtons.first().click();
  await expect(page.getByText("Loading data…")).toHaveCount(0);
  await expect(page.getByText(/Couldn.t/)).toHaveCount(0);
});
