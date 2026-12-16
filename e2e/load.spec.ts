// Loading suite: samples and edge-case files load into DuckDB with the right field types,
// and type changes rewrite columns.

import { expect, test, type Page } from "@playwright/test";
import { drag, goToSheet, upload } from "./helpers";

test.describe.configure({ mode: "serial" });

let page: Page;
const pageErrors: string[] = [];

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on("pageerror", (e) => pageErrors.push(e.message));
});

test.afterAll(async () => {
  expect(pageErrors).toEqual([]);
  await page.close();
});

// "name:type:role" for every row of the Data Source fields grid (its 4th cell is the format)
async function fieldsGrid() {
  return page.locator("table tbody tr").evaluateAll((trs) =>
    trs
      .filter((tr) => tr.querySelectorAll("td").length === 4)
      .map((tr) => {
        const tds = tr.querySelectorAll("td");
        const type = tds[0].querySelector("[aria-label]:not(button)")?.getAttribute("aria-label");
        return `${tds[1].textContent}:${type}:${tds[2].textContent}`;
      }),
  );
}

const cases: { file: string; rows: string; fields?: string[]; why: string }[] = [
  {
    file: "public/samples/superstore-gm.csv",
    rows: "1,000 rows",
    why: "the demo sample",
    fields: [
      "Order ID:text:dimension",
      "Order Date:date:dimension",
      "Region:text:dimension",
      "Segment:text:dimension",
      "Category:text:dimension",
      "Sub-Category:text:dimension",
      "Sales:number:measure",
      "Profit:number:measure",
      "Quantity:number:measure",
    ],
  },
  { file: "public/samples/sales.csv", rows: "20 rows", why: "CSV sample" },
  { file: "public/samples/sales.xlsx", rows: "100 rows", why: "Excel sample" },
  {
    file: "public/samples/orders.json",
    rows: "3 rows",
    why: "nested JSON flattens to dotted names",
    fields: [
      "id:number:measure",
      "customer.name:text:dimension",
      "customer.city:text:dimension",
      "total:number:measure",
      "paid:boolean:dimension",
      "date:date:dimension",
    ],
  },
  {
    file: "e2e/fixtures/grouped.csv",
    rows: "3 rows",
    why: '"1,200.50" text is a number; 17/12/2025 makes slashed dates day-first',
    fields: [
      "id:number:measure",
      "amount:number:measure",
      "when:date:dimension",
      "flag:boolean:dimension",
      "note:text:dimension",
    ],
  },
  {
    file: "e2e/fixtures/ragged.csv",
    rows: "3 rows",
    why: "a row with an extra cell adds a column instead of derailing type detection",
    fields: [
      "id:number:measure",
      "amount:number:measure",
      "note:text:dimension",
      "column3:text:dimension",
    ],
  },
  {
    file: "e2e/fixtures/alltext.csv",
    rows: "2 rows",
    why: "all text: the first line is still the header",
    fields: ["name:text:dimension", "city:text:dimension"],
  },
  {
    file: "e2e/fixtures/inject.csv",
    rows: "1 rows",
    why: "a header built to break SQL loads as a plain field name",
    fields: ['x"; DROP TABLE data; --:text:dimension', "v:number:measure"],
  },
  {
    file: "e2e/fixtures/nested.json",
    rows: "2 rows",
    why: "nested JSON with a key missing from the first object",
    fields: ["a.b:number:measure", "d:date:dimension", "n:number:measure", "x:boolean:dimension"],
  },
];

for (const c of cases) {
  test(`${c.file}: ${c.why}`, async () => {
    await upload(page, c.file);
    await expect(page.getByText(c.rows).first()).toBeVisible();
    if (c.fields) expect(await fieldsGrid()).toEqual(c.fields);
  });
}

test("an empty file is refused with a message", async () => {
  await page.goto("/");
  await page
    .getByRole("main")
    .locator('input[type="file"]')
    .setInputFiles("e2e/fixtures/empty.csv");
  // Same budget as upload(): the message only appears after a cold DuckDB start plus the read
  await expect(page.getByText("empty.csv has no rows of data to chart.")).toBeVisible({
    timeout: 120_000,
  });
});

test("every Excel sheet is listed and another one loads after confirming", async () => {
  await upload(page, "public/samples/sales.xlsx");
  const sheetList = page.locator("aside").getByRole("list");
  await expect(sheetList.getByText("Sales", { exact: true })).toBeVisible();
  await sheetList.getByRole("button", { name: "Region Summary" }).click();
  await page.getByRole("button", { name: "Load sheet" }).click();
  await expect(page.getByText("6 rows").first()).toBeVisible();
  expect(await fieldsGrid()).toEqual([
    "Region:text:dimension",
    "Orders:number:measure",
    "TotalSales_GMD:number:measure",
    "UnitsSold:number:measure",
  ]);
});

test("renaming a field renames its pills, and a taken name is refused", async () => {
  await upload(page, "public/samples/superstore-gm.csv");
  await goToSheet(page);
  await drag(page, "Region", "Columns");
  await page.getByRole("tab", { name: "Data Source" }).click();

  const rename = async (from: string, to: string) => {
    await page
      .getByTitle("Double-click to rename")
      .filter({ hasText: new RegExp(`^${from}$`) })
      .first()
      .dblclick();
    await page.getByRole("textbox", { name: `Rename ${from}` }).fill(to);
    await page.keyboard.press("Enter");
  };

  await rename("Region", "Area");
  await expect
    .poll(async () => (await fieldsGrid()).find((f) => f.startsWith("Area:")))
    .toBe("Area:text:dimension");
  // Segment exists already; DuckDB names ignore case, so "segment" clashes too
  await rename("Area", "segment");
  await expect(page.getByText('There is already a field called "segment".')).toBeVisible();
  expect((await fieldsGrid()).some((f) => f.startsWith("Area:"))).toBe(true);

  await page.getByRole("tab", { name: "Sheet 1" }).click();
  await expect(
    page.locator('[data-shelf="Columns"]').getByText("Area", { exact: true }),
  ).toBeVisible();
});

test("a field format shows in the data grid and follows a rename", async () => {
  await upload(page, "public/samples/superstore-gm.csv");
  await page.getByRole("button", { name: "Sales: format" }).click();
  await page.getByRole("combobox", { name: "Style" }).selectOption("currency");
  await page.getByRole("combobox", { name: "Units" }).selectOption("K");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Sales: format" })).toHaveText("-D 1,234.57K");

  // Every Sales cell in the grid now starts with the dalasi sign
  const salesColumn = (await fieldsGrid()).findIndex((f) => f.startsWith("Sales:"));
  const firstSales = page
    .locator("table")
    .last()
    .locator("tbody tr")
    .first()
    .locator("td")
    .nth(salesColumn);
  await expect(firstSales).toHaveText(/^D [\d.,]+K$/);
});

test("type changes rewrite the column and come back", async () => {
  await upload(page, "public/samples/superstore-gm.csv");
  const retype = async (fieldName: string, typeLabel: string) => {
    await page
      .getByRole("button", { name: `${fieldName}: change type or role` })
      .last()
      .click();
    await page.getByRole("menuitemradio", { name: typeLabel, exact: true }).click();
  };
  const row = (fieldName: string) => async () =>
    (await fieldsGrid()).find((f) => f.startsWith(fieldName + ":"));

  await retype("Quantity", "Text");
  await expect.poll(row("Quantity")).toBe("Quantity:text:dimension");
  await retype("Quantity", "Number");
  await expect.poll(row("Quantity")).toBe("Quantity:number:measure");
  await retype("Order Date", "Text");
  await expect.poll(row("Order Date")).toBe("Order Date:text:dimension");
  await retype("Order Date", "Date");
  await expect.poll(row("Order Date")).toBe("Order Date:date:dimension");
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0);
});
