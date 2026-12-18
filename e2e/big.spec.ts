// 1M rows: loads without blocking the page, repaints fast, refuses a filter it can't list, and caps Rows and Color.
// Run with: npm run test:e2e:big (generates e2e/.tmp/big-1m.csv, ~89 MB, the first time)

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { drag, goToSheet, newSheet, pointToShelf, statusBar, upload } from "./helpers";

const BIG_FILE = "e2e/.tmp/big-1m.csv";
const ROWS = 1_000_000;

// Superstore repeated to 1M rows, each with its own Order ID (so Order ID has 1M values)
function makeBigFile() {
  const [header, ...body] = readFileSync("public/samples/superstore-gm.csv", "utf8").trim().split("\n");
  const lines = [header];
  for (let i = 0; i < ROWS; i++) {
    const line = body[i % body.length];
    const comma = line.indexOf(",");
    lines.push(`${line.slice(0, comma)}-${i}${line.slice(comma)}`);
  }
  mkdirSync("e2e/.tmp", { recursive: true });
  writeFileSync(BIG_FILE, lines.join("\n") + "\n");
}

test("1M rows @big", async ({ page }) => {
  if (!existsSync(BIG_FILE)) makeBigFile();

  await upload(page, BIG_FILE);
  await expect(page.getByText("1,000,000 rows", { exact: true })).toBeVisible();
  await goToSheet(page);
  await drag(page, "Region", "Columns");
  await drag(page, "Sales", "Rows");
  await expect(statusBar(page)).toContainText("7 marks", { timeout: 30_000 });

  // Time from the drop to the new status bar. Checked every frame: expect()'s retry backoff
  // would add up to ~500 ms of its own waiting to the number.
  await pointToShelf(page, "Segment", "Color");
  const start = Date.now();
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector("footer")?.textContent?.includes("21 marks"), null, {
    polling: "raf",
  });
  const ms = Date.now() - start;
  console.log(`1M rows: shelf change repainted in ${ms} ms`);
  expect(ms).toBeLessThan(1000);

  await drag(page, "Order ID", "Filters");
  await expect(page.getByText(/Filters work on fields with up to 1,000/)).toBeVisible();

  // 1M Order IDs on Color: only the listed 1,000 are drawn, and the chart says so
  await drag(page, "Order ID", "Color");
  await expect(page.getByText("Showing the first 1,000 of 1,000,000 Order ID values on Color.", { exact: false })).toBeVisible({
    timeout: 30_000,
  });

  // 1M Order IDs on Rows, on a new sheet: only the listed 1,000 bars are drawn, with a note
  await newSheet(page);
  await drag(page, "Order ID", "Rows");
  await drag(page, "Sales", "Columns");
  await expect(statusBar(page)).toContainText("1,000 marks", { timeout: 30_000 });
  await expect(page.getByText("Showing the first 1,000 of 1,000,000 Order ID values. Filter", { exact: false })).toBeVisible();
});
