// Shared steps for the browser suites: open a file, drag a field onto a shelf, read the status bar.

import { expect, type Page } from "@playwright/test";

// Uploads a file from the start page and waits for the workbook to show it
export async function upload(page: Page, file: string) {
  await page.goto("/");
  await page.getByRole("main").locator('input[type="file"]').setInputFiles(file);
  await expect(page).toHaveURL(/\/workbook/, { timeout: 120_000 });
  await expect(page.getByText(/\d+ fields/).first()).toBeVisible();
}

export async function goToSheet(page: Page) {
  await page.getByRole("button", { name: "Go to worksheet" }).click();
  await expect(page.locator('[data-shelf="Columns"]')).toBeVisible();
}

export async function newSheet(page: Page) {
  await page.getByRole("button", { name: "New worksheet", exact: true }).click();
  // The empty sheet's prompt means the new sheet has rendered and its shelves are in place
  await expect(page.getByText("Add data to visualize")).toBeVisible();
}

// Moves the pointer from a field onto a shelf and holds it there. dnd-kit needs a few moves to
// start a drag, and a drop released at once can land before it registers which shelf it's over.
export async function pointToShelf(page: Page, fieldName: string, shelf: string) {
  const source = page.locator("div.cursor-grab").filter({ has: page.getByText(fieldName, { exact: true }) });
  // The whole Marks card takes Color drops, but its middle is the Size button: aim at Color's own
  let target = page.locator(`[data-shelf="${shelf}"]`);
  if (shelf === "Color") target = target.getByRole("button", { name: "Color", exact: true });
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error(`Can't see ${fieldName} or the ${shelf} shelf`);
  const toX = to.x + to.width / 2;
  const toY = to.y + to.height / 2;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 10, { steps: 3 });
  await page.mouse.move(toX, toY, { steps: 12 });
  await page.mouse.move(toX + 2, toY + 1, { steps: 2 });
  await page.waitForTimeout(120);
}

export async function drag(page: Page, fieldName: string, shelf: string) {
  await pointToShelf(page, fieldName, shelf);
  await page.mouse.up();
  // Columns and Rows show their pills inside the shelf; a drop that landed elsewhere fails here
  if (shelf === "Columns" || shelf === "Rows") {
    await expect(page.locator(`[data-shelf="${shelf}"]`)).toContainText(fieldName);
  }
}

// The status bar, e.g. "7 marks | 1 row by 7 columns | SUM(Sales): 10,485,494.85"
export const statusBar = (page: Page) => page.locator("footer");

// Opens a date pill's menu and picks a level from one of its two lists ("Date part", "Date value")
export async function pickDateLevel(page: Page, pill: string, list: string, level: string) {
  await page.getByRole("button", { name: `${pill}: date level`, exact: true }).click();
  await page.getByRole("group", { name: list }).getByRole("menuitemradio", { name: level }).click();
}
