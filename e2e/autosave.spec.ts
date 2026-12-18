// Autosave: the workbook survives a refresh, the start page offers to continue it, and a save
// this version can't read is thrown away. Fixture: e2e/fixtures/moh-small.xlsx

import { expect, test, type Page } from "@playwright/test";
import { drag, newSheet, statusBar, upload } from "./helpers";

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
const card = (name: string) => page.locator(`[data-table-card="${name}"]`);
const sheetButton = (name: string) =>
  page.locator("aside").getByRole("list").getByRole("button", { name });
const continueCard = () => page.getByRole("region", { name: "Continue where you left off" });

// The saved record as IndexedDB holds it, read the way the app reads it
function readSaved() {
  return page.evaluate(async () => {
    const databases = await indexedDB.databases();
    if (!databases.some((d) => d.name === "datavue")) return null;
    return new Promise<{
      sheets: { id: string }[];
      activeSheetId: string;
      version: number;
      dataSource: { tables: unknown[] };
    } | null>((resolve) => {
      const open = indexedDB.open("datavue");
      open.onsuccess = () => {
        const get = open.result.transaction("items").objectStore("items").get("workbook");
        get.onsuccess = () => resolve(get.result ?? null);
      };
    });
  });
}

// Waits until the save has this many sheets and the first one open, so a reload restores it
async function waitForSave(sheetCount: number) {
  await expect
    .poll(async () => {
      const saved = await readSaved();
      if (!saved || saved.sheets.length !== sheetCount) return false;
      return saved.activeSheetId === saved.sheets[0].id;
    })
    .toBe(true);
}

test("a refresh brings back the canvas, the sheets and the chart", async () => {
  await sheetButton("Facilities").dragTo(canvas());
  await expect(
    page.getByRole("button", { name: "Relationship: Staff and Facilities" }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Sheet 1" }).click();
  await drag(page, "Region (Facilities)", "Columns");
  await drag(page, "Monthly_Salary", "Rows");
  await expect(statusBar(page)).toContainText("2 marks");
  await newSheet(page);
  await page.getByRole("tab", { name: "Sheet 1" }).click();
  await waitForSave(2);

  await page.reload();
  // Lands back on the sheet it was saved on, chart and all
  await expect(statusBar(page)).toContainText("2 marks", { timeout: 60_000 });
  await expect(page.getByRole("tab", { name: "Sheet 2" })).toBeVisible();

  await page.getByRole("tab", { name: "Data Source" }).click();
  await expect(card("Facilities")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Relationship: Staff and Facilities" }),
  ).toBeVisible();
  // The original file came back too: an unused sheet can still be brought in
  await sheetButton("Cadres").dragTo(canvas());
  await expect(card("Cadres")).toBeVisible();
});

test("a refresh on the Data Source page stays on it", async () => {
  await expect(canvas()).toBeVisible();
  await expect.poll(async () => (await readSaved())?.dataSource.tables.length).toBe(3);
  await page.reload();
  await expect(card("Cadres")).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('[data-shelf="Columns"]')).toHaveCount(0);
});

test("the start page offers the saved workbook; Discard forgets it", async () => {
  await page.goto("/");
  await expect(continueCard()).toContainText("moh-small.xlsx");
  await continueCard().getByRole("button", { name: "Discard saved workbook" }).click();
  await continueCard().getByRole("button", { name: "Discard", exact: true }).click();
  await expect(continueCard()).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("heading", { name: "Samples" })).toBeVisible();
  await expect(continueCard()).toHaveCount(0);
});

test("a save from another version is thrown away with a message", async () => {
  await upload(page, "e2e/fixtures/moh-small.xlsx");
  await waitForSave(1);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open("datavue");
        open.onsuccess = () => {
          const store = open.result.transaction("items", "readwrite").objectStore("items");
          const get = store.get("workbook");
          get.onsuccess = () => {
            store.put({ ...get.result, version: 99 }, "workbook");
            store.transaction.oncomplete = () => resolve();
          };
        };
      }),
  );

  await page.goto("/workbook");
  await expect(page.getByText("Your last workbook couldn't be restored")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(readSaved).toBeNull();
});
