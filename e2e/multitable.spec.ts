// Charts across related tables: each measure is totalled over its own table's rows, so a table
// with several rows per key never counts a staff salary twice.
// Fixture: e2e/fixtures/moh-small.xlsx (node scripts/gen-moh-small.mjs). Expected numbers are
// worked out by hand from that script's rows.

import { expect, test, type Page } from "@playwright/test";
import { drag, goToSheet, newSheet, statusBar, upload } from "./helpers";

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

const card = (name: string) => page.locator(`[data-table-card="${name}"]`);
const sheetButton = (name: string) =>
  page.locator("aside").getByRole("list").getByRole("button", { name });

test("Movements (several rows per staff member) and Facilities relate to Staff", async () => {
  await sheetButton("Movements").dragTo(card("Staff"));
  await expect(page.getByRole("button", { name: "Relationship: Staff and Movements" })).toHaveText(
    "+",
  );
  await sheetButton("Facilities").dragTo(card("Staff"));
  await expect(page.getByRole("button", { name: "Relationship: Staff and Facilities" })).toHaveText(
    "+",
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await goToSheet(page);
});

test("Salary by Movement_Type: marks share staff, the total counts each once", async () => {
  await drag(page, "Movement_Type", "Columns");
  await drag(page, "Monthly_Salary", "Rows");
  // Transfer In, Transfer Out, Exit, and the staff with no movement
  await expect(statusBar(page)).toContainText("4 marks");
  // The marks add up to 148,000 (PS0001 is in both transfers); every Staff row once is 136,000
  await expect(statusBar(page)).toContainText("SUM(Monthly_Salary): 136,000");
});

test("Movements (Count) by Facility_Name, then a Movement_Type filter", async () => {
  await newSheet(page);
  await drag(page, "Facility_Name", "Columns");
  await drag(page, "Movements (Count)", "Rows");
  // Hospital: PM01, PM02. Health Centre: PM03. Health Post: PM04
  await expect(statusBar(page)).toContainText("3 marks");
  await expect(statusBar(page)).toContainText("SUM(Movements (Count)): 4");

  await drag(page, "Movement_Type", "Filters");
  // Adding a filter opens its card once the values are listed
  await expect(page.getByText("Filter Movement_Type")).toBeVisible();
  await page
    .locator("label", { hasText: /^Exit$/ })
    .locator("input")
    .click();
  await page.getByRole("button", { name: "OK", exact: true }).click();
  // PM04 was the Health Post's only movement
  await expect(statusBar(page)).toContainText("2 marks");
  await expect(statusBar(page)).toContainText("SUM(Movements (Count)): 3");
});

test("Salary bars labelled with Movements (Count)", async () => {
  await newSheet(page);
  await drag(page, "Facility_Name", "Columns");
  await drag(page, "Monthly_Salary", "Rows");
  await drag(page, "Movements (Count)", "Label");
  // Health Centre 39,000; Health Post 24,000; Hospital 73,000; labelled 1, 1 and 2 movements
  await expect(statusBar(page)).toContainText("3 marks");
  await expect(statusBar(page)).toContainText("SUM(Monthly_Salary): 136,000");
  await expect(page.locator("[data-mark-label]")).toHaveText(["1", "1", "2"]);
});

test("a measure filter on shared marks: the total counts each staff member once", async () => {
  await newSheet(page);
  await drag(page, "Movement_Type", "Columns");
  await drag(page, "Monthly_Salary", "Rows");
  await drag(page, "Movements (Count)", "Filters");
  await expect(page.getByText("Filter SUM(Movements (Count))")).toBeVisible();
  await page.getByLabel("At least").fill("1");
  await page.keyboard.press("Escape");
  // The no-movement mark drops. Transfer In 26,000, Transfer Out 12,000 and Exit 11,000 add up
  // to 49,000, but PS0001 is in both transfers: 12,000 + 14,000 + 11,000
  await expect(statusBar(page)).toContainText("3 marks");
  await expect(statusBar(page)).toContainText("SUM(Monthly_Salary): 37,000");
});
