// Sheet tabs: drag to reorder, hide a sheet that is on a dashboard, unhide it from the dashboard.

import { expect, test, type Page } from "@playwright/test";
import { drag, goToSheet, newSheet, upload } from "./helpers";

test.describe.configure({ mode: "serial" });

let page: Page;
const pageErrors: string[] = [];

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await upload(page, "public/samples/sales.csv");
  await goToSheet(page);
  // A sheet with no chart can't go on a dashboard, so Sheet 1 gets one
  await drag(page, "Region", "Columns");
  await drag(page, "Revenue", "Rows");
  await newSheet(page);
});

test.afterAll(async () => {
  expect(pageErrors).toEqual([]);
  await page.close();
});

const tabNames = () => page.getByRole("tab").allInnerTexts();

test("dragging a tab onto another moves it there, and undo puts it back", async () => {
  expect(await tabNames()).toEqual(["Data Source", "Sheet 1", "Sheet 2"]);
  await page
    .getByRole("tab", { name: "Sheet 2" })
    .dragTo(page.getByRole("tab", { name: "Sheet 1" }));
  expect(await tabNames()).toEqual(["Data Source", "Sheet 2", "Sheet 1"]);
  await page.getByRole("button", { name: "Undo" }).click();
  expect(await tabNames()).toEqual(["Data Source", "Sheet 1", "Sheet 2"]);
});

test("only a sheet on a dashboard can be hidden; the dashboard unhides it", async () => {
  await page.getByRole("tab", { name: "Sheet 1" }).click({ button: "right" });
  await expect(page.getByRole("menuitem", { name: /add it to a dashboard first/ })).toBeDisabled();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "New dashboard" }).click();
  await page.getByRole("button", { name: "Add Sheet 1 to the dashboard" }).click();

  await page.getByRole("tab", { name: "Sheet 1" }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Hide sheet", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Sheet 1" })).toHaveCount(0);

  await page.getByRole("tab", { name: "Dashboard 1" }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Unhide all sheets" }).click();
  await expect(page.getByRole("tab", { name: "Sheet 1" })).toBeVisible();
});

test("deleting the dashboard brings back the sheets it hid", async () => {
  await page.getByRole("tab", { name: "Dashboard 1" }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Hide all sheets", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Sheet 1" })).toHaveCount(0);

  await page.getByRole("tab", { name: "Dashboard 1" }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page.getByRole("tab", { name: "Sheet 1" })).toBeVisible();
});
