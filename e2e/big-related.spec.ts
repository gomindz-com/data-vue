// 1M order lines with three lookups related: how long a chart takes with one, two and three
// tables, and that relating a lookup a chart doesn't use costs it nothing.
// Needs e2e/.tmp/related (node scripts/gen-related.mjs, after npm run test:e2e:big made big-1m.csv)

import { existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { drag, goToSheet, newSheet, pointToShelf, upload } from "./helpers";

const DIR = "e2e/.tmp/related";

// Time from dropping Sales on Rows to the status bar showing the new marks. Checked every frame:
// expect()'s retry backoff would add its own waiting to the number.
async function timeSalesDrop(page: Page, marks: string): Promise<number> {
  await pointToShelf(page, "Sales", "Rows");
  const start = Date.now();
  await page.mouse.up();
  await page.waitForFunction(
    (text) => document.querySelector("footer")?.textContent?.includes(text),
    marks,
    { polling: "raf", timeout: 30_000 },
  );
  return Date.now() - start;
}

test("1M orders with related lookups @big", async ({ page }) => {
  if (!existsSync(`${DIR}/orders.csv`)) {
    throw new Error("Run node scripts/gen-related.mjs first (it needs e2e/.tmp/big-1m.csv).");
  }
  const card = (name: string) => page.locator(`[data-table-card="${name}"]`);
  const timings: string[] = [];

  await upload(page, `${DIR}/orders.csv`);
  await expect(page.getByText("1,000,000 rows", { exact: true })).toBeVisible();
  await goToSheet(page);
  // Untimed: the first query after a load also warms DuckDB up, which no later chart pays
  await drag(page, "Region", "Columns");
  await drag(page, "Profit", "Rows");
  await expect(page.locator("footer")).toContainText("7 marks", { timeout: 30_000 });

  await newSheet(page);
  await drag(page, "Region", "Columns");
  const alone = await timeSalesDrop(page, "7 marks");
  timings.push(`one table, nothing related: ${alone} ms`);

  // Each lookup dropped on orders relates on its shared key field
  await page.getByRole("tab", { name: "Data Source" }).click();
  const add = page.getByLabel("Add a file to this data source");
  for (const name of ["regions", "products", "customers"]) {
    await add.setInputFiles(`${DIR}/${name}.csv`);
    const listed = page.getByRole("listitem", { name: `${name}.csv connection` });
    await listed.getByRole("button", { name: `${name}.csv` }).dragTo(card("orders.csv"));
    await expect(
      page.getByRole("button", { name: `Relationship: orders.csv and ${name}.csv` }),
    ).toHaveText("+");
  }
  await page.getByRole("tab", { name: "Sheet 1" }).click();

  await newSheet(page);
  await drag(page, "Region", "Columns");
  const unused = await timeSalesDrop(page, "7 marks");
  timings.push(`one table, three lookups related but unused: ${unused} ms`);

  await newSheet(page);
  await drag(page, "Category", "Columns");
  const two = await timeSalesDrop(page, "3 marks");
  timings.push(`two tables (orders, products): ${two} ms`);

  await newSheet(page);
  await drag(page, "Category", "Columns");
  await drag(page, "Segment", "Color");
  const three = await timeSalesDrop(page, "9 marks");
  timings.push(`three tables (orders, products, customers): ${three} ms`);

  console.log(`1M related:\n  ${timings.join("\n  ")}`);
  // An unused lookup never joins, so it can't cost more than run-to-run noise
  expect(unused).toBeLessThan(alone + 300);
  expect(three).toBeLessThan(5000);
});
