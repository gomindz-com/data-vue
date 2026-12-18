// Dashboards on Tableau's zone model: add, drag beside, resize with a splitter, remove, undo,
// and a refresh that restores the layout (including a save from before zones).

import { expect, test, type Page } from "@playwright/test";
import { drag, goToSheet, newSheet, statusBar, upload } from "./helpers";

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

const tile = (name: string) => page.locator(`[data-tile="${name}"]`);

async function boxOf(name: string) {
  const box = await tile(name).boundingBox();
  if (!box) throw new Error(`Can't see the ${name} tile`);
  return box;
}

// Holds a drag at a point long enough for dnd-kit to register the zone and side under it
async function dragTo(from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, from.y + 10, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.move(to.x + 1, to.y + 1, { steps: 2 });
  await page.waitForTimeout(120);
}

// The save as IndexedDB holds it
function readSaved() {
  return page.evaluate(async () => {
    return new Promise<{
      version: number;
      sheets: { id: string }[];
      dashboards: { layouts?: unknown }[];
    } | null>((resolve) => {
      const open = indexedDB.open("datavue");
      open.onsuccess = () => {
        const get = open.result.transaction("items").objectStore("items").get("workbook");
        get.onsuccess = () => resolve(get.result ?? null);
      };
    });
  });
}

test("two sheets added with + stack top to bottom, on a Fixed 1000 x 800 dashboard", async () => {
  await goToSheet(page);
  await drag(page, "Region", "Columns");
  await drag(page, "Sales", "Rows");
  await newSheet(page);
  await drag(page, "Segment", "Columns");
  await drag(page, "Sales", "Rows");

  await page.getByRole("button", { name: "New dashboard" }).click();
  await page.getByRole("button", { name: "Add Sheet 1 to the dashboard" }).click();
  await page.getByRole("button", { name: "Add Sheet 2 to the dashboard" }).click();
  await expect(statusBar(page)).toContainText("2 sheets");
  // Tableau's default size: Desktop browser
  const layout = await page.locator("[data-layout-root]").boundingBox();
  expect(layout && [Math.round(layout.width), Math.round(layout.height)]).toEqual([1000, 800]);
  const first = await boxOf("Sheet 1");
  const second = await boxOf("Sheet 2");
  expect(second.y).toBeGreaterThan(first.y + first.height - 1);
  expect(Math.abs(second.x - first.x)).toBeLessThan(2);
});

test("dragging Sheet 2 to Sheet 1's right edge puts them side by side", async () => {
  const grip = page.getByRole("button", { name: "Move Sheet 2", exact: true });
  await tile("Sheet 2").hover();
  const handle = await grip.boundingBox();
  const target = await boxOf("Sheet 1");
  if (!handle) throw new Error("Can't see the Move Sheet 2 grip");
  await dragTo(
    { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 },
    { x: target.x + target.width * 0.92, y: target.y + target.height / 2 },
  );
  // Tableau's grey highlight on the side it will land
  await expect(page.locator('[data-drop-side="right"]')).toBeVisible();
  await page.mouse.up();

  const left = await boxOf("Sheet 1");
  const right = await boxOf("Sheet 2");
  expect(right.x).toBeGreaterThan(left.x + left.width - 1);
  expect(Math.abs(right.y - left.y)).toBeLessThan(2);
  expect(Math.abs(right.width - left.width)).toBeLessThan(4);
});

test("the splitter between them trades width, and Undo puts it back", async () => {
  const before = await boxOf("Sheet 1");
  const splitter = page.getByRole("separator", { name: "Resize width" });
  const bar = await splitter.boundingBox();
  if (!bar) throw new Error("Can't see the splitter");
  await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.mouse.move(bar.x + bar.width / 2 + 120, bar.y + bar.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await boxOf("Sheet 1")).width).toBeGreaterThan(before.width + 100);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => Math.round((await boxOf("Sheet 1")).width)).toBe(
    Math.round(before.width),
  );
});

test("Remove takes a tile out, its neighbour fills the space; Undo brings it back", async () => {
  await tile("Sheet 2").hover();
  await page.getByRole("button", { name: "Remove Sheet 2 from the dashboard" }).click();
  await expect(tile("Sheet 2")).toHaveCount(0);
  await expect(statusBar(page)).toContainText("1 sheet");
  const canvas = await page.locator("[data-layout-root]").boundingBox();
  const alone = await boxOf("Sheet 1");
  if (!canvas) throw new Error("Can't see the canvas");
  expect(alone.width).toBeGreaterThan(canvas.width - 20); // the root's and its own outer padding

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(tile("Sheet 2")).toBeVisible();
  await expect(statusBar(page)).toContainText("2 sheets");
});

test("a refresh restores the dashboard's layout", async () => {
  await expect
    .poll(async () => {
      const saved = await readSaved();
      if (!saved || saved.dashboards.length !== 1) return false;
      return JSON.stringify(saved.dashboards[0].layouts).includes("horizontal");
    })
    .toBe(true);
  await page.reload();
  await page.getByRole("tab", { name: "Dashboard 1" }).click();
  const left = await boxOf("Sheet 1");
  const right = await boxOf("Sheet 2");
  expect(right.x).toBeGreaterThan(left.x + left.width - 1);
});

// A save made before zones (version 1, rows of tiles) opens with the same layout
test("a version-1 save with rows converts to zones on restore", async () => {
  // Off the workbook first, so no autosave from the open page overwrites the record we write
  await page.goto("/");
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open("datavue");
        open.onsuccess = () => {
          const store = open.result.transaction("items", "readwrite").objectStore("items");
          const get = store.get("workbook");
          get.onsuccess = () => {
            const saved = get.result;
            const [one, two] = saved.sheets;
            const rows = [
              { id: "row-1", height: 140, tiles: [{ sheetId: two.id, width: 1 }] },
              { id: "row-2", height: 380, tiles: [{ sheetId: one.id, width: 1 }] },
            ];
            const dashboards = [{ id: "dash-1", name: "Dashboard 1", rows }];
            store.put({ ...saved, version: 1, dashboards }, "workbook");
            store.transaction.oncomplete = () => resolve();
          };
        };
      }),
  );
  await page.goto("/workbook");
  await page.getByRole("tab", { name: "Dashboard 1" }).click();
  // The short row (Sheet 2) sits above the tall one (Sheet 1), in the same proportions
  const top = await boxOf("Sheet 2");
  const bottom = await boxOf("Sheet 1");
  expect(bottom.y).toBeGreaterThan(top.y + top.height - 1);
  expect(top.height).toBeLessThan(bottom.height);
  await expect.poll(async () => (await readSaved())?.version).toBe(2);
});

// Tableau's Shift-drag: a sheet dragged with Shift held floats over the tiled layout
test("Shift-drag floats a sheet over the tiled layout", async () => {
  await newSheet(page);
  await drag(page, "Category", "Columns");
  await drag(page, "Sales", "Rows");
  await page.getByRole("tab", { name: "Dashboard 1" }).click();
  const tiledBefore = await boxOf("Sheet 1");

  const row = await page.getByLabel("Sheet 3: drag onto the dashboard").boundingBox();
  const layout = await page.locator("[data-layout-root]").boundingBox();
  if (!row || !layout) throw new Error("Can't see the Sheet 3 row or the canvas");
  await page.keyboard.down("Shift");
  await dragTo(
    { x: row.x + row.width / 2, y: row.y + row.height / 2 },
    { x: layout.x + 200, y: layout.y + 150 },
  );
  await page.mouse.up();
  await page.keyboard.up("Shift");

  const floating = page.locator("[data-floating]").filter({ has: tile("Sheet 3") });
  await expect(floating).toBeVisible();
  const box = await floating.boundingBox();
  expect(Math.round((box?.x ?? 0) - layout.x)).toBeGreaterThan(190);
  expect(Math.round((box?.width ?? 0))).toBe(400);
  // The tiled layout didn't move to make room
  expect(await boxOf("Sheet 1")).toEqual(tiledBefore);
});

test("a floating item keeps its px position when the window resizes", async () => {
  const floating = page.locator("[data-floating]").first();
  const layout = page.locator("[data-layout-root]");
  const offset = async () => {
    const box = await floating.boundingBox();
    const root = await layout.boundingBox();
    if (!box || !root) throw new Error("Can't see the floating item");
    return { x: Math.round(box.x - root.x), y: Math.round(box.y - root.y) };
  };
  const before = await offset();
  const size = page.viewportSize();
  if (!size) throw new Error("No viewport");
  await page.setViewportSize({ width: size.width - 200, height: size.height - 100 });
  expect(await offset()).toEqual(before);
  await page.setViewportSize(size);
});

test("the zone menu: Show title off, then Floating off puts it back in the grid", async () => {
  await tile("Sheet 3").hover();
  await page.getByRole("button", { name: "Sheet 3: zone menu" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Show title" }).click();
  await expect(tile("Sheet 3").getByRole("heading", { name: "Sheet 3" })).toHaveCount(0);

  await tile("Sheet 3").hover();
  await page.getByRole("button", { name: "Sheet 3: zone menu" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Floating" }).click();
  await expect(page.locator("[data-floating]")).toHaveCount(0);
  const tiled = page.locator('[data-zone-kind="worksheet"]').filter({ has: tile("Sheet 3") });
  await expect(tiled).toBeVisible();
  await expect(statusBar(page)).toContainText("3 sheets");
});

test("a text object: double-click to write, with size and bold", async () => {
  await page.getByLabel("Text object: drag onto the dashboard").dblclick();
  const text = page.locator("[data-text-zone]");
  await expect(text).toHaveText("Double-click to edit text");
  await text.dblclick();
  await page.getByLabel("Text", { exact: true }).fill("Quarterly review");
  await page.getByLabel("Text size").selectOption("24");
  await page.getByRole("button", { name: "Bold" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(text).toHaveText("Quarterly review");
  await expect(text).toHaveCSS("font-size", "24px");
});

test("an image object: over 1 MB is refused with a message, a small one shows", async () => {
  await page.getByLabel("Image object: drag onto the dashboard").dblclick();
  const input = page.getByLabel("Choose image");
  await input.setInputFiles({
    name: "big.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(1_200_000),
  });
  await expect(page.getByText("Images can be up to 1 MB; this one is 1.1 MB.")).toBeVisible();

  // A 1x1 transparent PNG
  const pixel = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
    "base64",
  );
  await input.setInputFiles({ name: "pixel.png", mimeType: "image/png", buffer: pixel });
  await expect(page.locator('[data-zone-kind="image"] img')).toBeVisible();
});

test("Layout container: Distribute contents evenly", async () => {
  // Shrink the first item in the root, then even the root's items out again
  const splitter = page.getByRole("separator", { name: "Resize height" }).first();
  const bar = await splitter.boundingBox();
  if (!bar) throw new Error("Can't see the splitter");
  await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2 - 40, { steps: 6 });
  await page.mouse.up();

  await tile("Sheet 1").hover();
  await page.getByRole("button", { name: "Sheet 1: zone menu" }).click();
  await page.getByRole("menuitem", { name: "Layout container" }).click();
  await page.getByRole("menuitem", { name: "Distribute contents evenly" }).click();
  const heights = await page
    .locator('[data-layout-root] > [data-zone] > [data-zone-slot]')
    .evaluateAll((slots) => slots.map((slot) => Math.round(slot.getBoundingClientRect().height)));
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(3);
});

const layoutTab = () => page.getByRole("tab", { name: "Layout" });
const zoneOf = (name: string) =>
  page.locator('[data-zone-kind="worksheet"]').filter({ has: tile(name) });
const zoneBoxOf = (name: string) => zoneOf(name).locator("[data-zone-box]").first();

test("Layout pane: a canvas click selects; padding, border, background, radius; Undo", async () => {
  await tile("Sheet 1").click({ position: { x: 20, y: 12 } });
  await layoutTab().click();
  const selected = page.getByRole("region", { name: "Selected item" });
  await expect(selected.getByRole("heading", { name: "Sheet 1" })).toBeVisible();
  // The tree follows the canvas selection
  await expect(
    page.getByRole("navigation", { name: "Item hierarchy" }).getByRole("button", { name: "Sheet 1" }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.getByLabel("Outer padding").fill("20");
  await page.getByLabel("Outer padding").press("Enter");
  await expect(zoneOf("Sheet 1")).toHaveCSS("padding-top", "20px");

  await page.getByLabel("Border style").selectOption("dashed");
  await page.getByLabel("Border width").fill("3");
  await page.getByLabel("Border width").press("Enter");
  await page.getByLabel("Border colour").fill("#ff0000");
  await expect(zoneBoxOf("Sheet 1")).toHaveCSS("border-top", "3px dashed rgb(255, 0, 0)");

  await page.getByLabel("Background").fill("#00ff00");
  await expect(zoneBoxOf("Sheet 1")).toHaveCSS("background-color", "rgb(0, 255, 0)");
  await page.getByLabel("Corner radius").fill("12");
  await page.getByLabel("Corner radius").press("Enter");
  await expect(zoneBoxOf("Sheet 1")).toHaveCSS("border-top-left-radius", "12px");

  // Each field was one undo step: two undos take off the radius and the background only
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(zoneBoxOf("Sheet 1")).toHaveCSS("border-top-left-radius", "0px");
  await expect(zoneBoxOf("Sheet 1")).not.toHaveCSS("background-color", "rgb(0, 255, 0)");
  await expect(zoneBoxOf("Sheet 1")).toHaveCSS("border-top", "3px dashed rgb(255, 0, 0)");
});

test("Layout pane: the item tree selects; a floating item's x is edited directly", async () => {
  const tree = page.getByRole("navigation", { name: "Item hierarchy" });
  await tree.getByRole("button", { name: "Sheet 3" }).click();
  await expect(zoneBoxOf("Sheet 3")).toHaveClass(/outline-brand/);
  // Tiled: the size is shown, read-only
  await expect(page.getByLabel("x", { exact: true })).toHaveAttribute("readonly", "");

  const selected = page.getByRole("region", { name: "Selected item" });
  await selected.getByRole("checkbox", { name: "Floating" }).check();
  const frame = page.locator("[data-floating]").filter({ has: tile("Sheet 3") });
  await expect(frame).toBeVisible();
  await page.getByLabel("x", { exact: true }).fill("300");
  await page.getByLabel("x", { exact: true }).press("Enter");
  await expect(frame).toHaveCSS("left", "300px");

  await tree.getByRole("button", { name: /^Tiled/ }).click();
  await expect(selected.getByRole("heading", { name: "Vertical" })).toBeVisible();
});

// Each Size mode on a narrow and a wide window. The canvas scrolls when the dashboard is bigger.
test("Size: Fixed presets, Range limits and Automatic, narrow and wide", async () => {
  await page.getByRole("tab", { name: "Dashboard", exact: true }).click();
  const layout = page.locator("[data-layout-root]");
  const canvas = page.locator("[data-dashboard-canvas]");
  const sizeOf = async () => {
    const box = await layout.boundingBox();
    if (!box) throw new Error("Can't see the dashboard");
    return [Math.round(box.width), Math.round(box.height)];
  };
  const scrolls = () => canvas.evaluate((el) => el.scrollWidth > el.clientWidth);
  const floating = page.locator("[data-floating]").first();
  const floatingOffset = async () => {
    const box = await floating.boundingBox();
    const root = await layout.boundingBox();
    if (!box || !root) throw new Error("Can't see the floating item");
    return [Math.round(box.x - root.x), Math.round(box.y - root.y)];
  };
  const placed = await floatingOffset();
  const wide = page.viewportSize();
  if (!wide) throw new Error("No viewport");
  const narrow = { width: 1000, height: wide.height };

  // The converted dashboard is Automatic; Fixed starts at Desktop browser
  await page.getByLabel("Size mode").selectOption("fixed");
  expect(await sizeOf()).toEqual([1000, 800]);
  await page.getByLabel("Size preset").selectOption("Tablet");
  expect(await sizeOf()).toEqual([1024, 768]);
  await page.setViewportSize(narrow);
  expect(await sizeOf()).toEqual([1024, 768]);
  expect(await scrolls()).toBe(true);
  await page.setViewportSize(wide);

  await page.getByLabel("Size mode").selectOption("range");
  await page.getByLabel("Min width").fill("1100");
  await page.getByLabel("Min width").press("Enter");
  await page.getByLabel("Max width").fill("1200");
  await page.getByLabel("Max width").press("Enter");
  expect((await sizeOf())[0]).toBe(1200); // the wide window is capped at the maximum
  await page.setViewportSize(narrow);
  expect((await sizeOf())[0]).toBe(1100); // the narrow one is held at the minimum, and scrolls
  expect(await scrolls()).toBe(true);
  await page.setViewportSize(wide);

  await page.getByLabel("Size mode").selectOption("automatic");
  const inner = await canvas.evaluate((el) => el.clientWidth - 24); // less the canvas's p-3
  expect((await sizeOf())[0]).toBe(inner);
  // Narrow, it still fills the canvas (a floating item may hang past the edge: it keeps its px)
  await page.setViewportSize(narrow);
  const narrowInner = await canvas.evaluate((el) => el.clientWidth - 24);
  expect((await sizeOf())[0]).toBe(narrowInner);
  await page.setViewportSize(wide);

  // Floating items stay where they were put through every change, and still draw their chart
  expect(await floatingOffset()).toEqual(placed);
  await expect(tile("Sheet 3").locator("svg [data-mark]").first()).toBeVisible();
});

// Every zone's kind, sheet and box against the dashboard's corner, and its border: what a
// restore must bring back exactly
function layoutSnapshot() {
  return page.locator("[data-layout-root]").evaluate((root) => {
    const base = root.getBoundingClientRect();
    return [...root.querySelectorAll("[data-zone]")].map((zone) => {
      const box = zone.getBoundingClientRect();
      const inner = zone.querySelector("[data-zone-box]");
      let border = "";
      if (inner) border = getComputedStyle(inner).borderTop;
      return {
        kind: zone.getAttribute("data-zone-kind"),
        sheet: zone.querySelector("[data-tile]")?.getAttribute("data-tile") ?? null,
        x: Math.round(box.x - base.x),
        y: Math.round(box.y - base.y),
        width: Math.round(box.width),
        height: Math.round(box.height),
        padding: getComputedStyle(zone).paddingTop,
        border,
      };
    });
  });
}

// The plan's whole dashboard, then a reload: autosave must bring it back identically
test("a full dashboard survives a reload exactly", async () => {
  await newSheet(page);
  await drag(page, "Region", "Rows");
  await drag(page, "Profit", "Columns");

  await page.getByRole("button", { name: "New dashboard" }).click();
  await page.getByLabel("Size preset").selectOption("Generic desktop");
  // The title first, so the sheets land below it
  await page.getByLabel("Text object: drag onto the dashboard").dblclick();
  await page.locator("[data-text-zone]").dblclick();
  await page.getByLabel("Text", { exact: true }).fill("Sales overview");
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Add Sheet 1 to the dashboard" }).click();
  await page.getByRole("button", { name: "Add Sheet 2 to the dashboard" }).click();

  await tile("Sheet 2").hover();
  const grip = await page.getByRole("button", { name: "Move Sheet 2", exact: true }).boundingBox();
  const target = await boxOf("Sheet 1");
  if (!grip) throw new Error("Can't see the Move Sheet 2 grip");
  await dragTo(
    { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 },
    { x: target.x + target.width * 0.92, y: target.y + target.height / 2 },
  );
  await page.mouse.up();
  await page.getByRole("button", { name: "Add Sheet 3 to the dashboard" }).click();

  const row = await page.getByLabel("Sheet 4: drag onto the dashboard").boundingBox();
  const layout = await page.locator("[data-layout-root]").boundingBox();
  if (!row || !layout) throw new Error("Can't see the Sheet 4 row or the dashboard");
  await page.keyboard.down("Shift");
  await dragTo(
    { x: row.x + row.width / 2, y: row.y + row.height / 2 },
    { x: layout.x + 700, y: layout.y + 300 },
  );
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await expect(page.locator("[data-floating]").filter({ has: tile("Sheet 4") })).toBeVisible();

  await tile("Sheet 1").click({ position: { x: 20, y: 12 } });
  await layoutTab().click();
  await page.getByLabel("Outer padding").fill("12");
  await page.getByLabel("Outer padding").press("Enter");
  await page.getByLabel("Border style").selectOption("solid");
  await page.getByLabel("Border width").fill("2");
  await page.getByLabel("Border width").press("Enter");

  // Two side by side, one below, the title on top, one floating
  const left = await boxOf("Sheet 1");
  const right = await boxOf("Sheet 2");
  const below = await boxOf("Sheet 3");
  const title = await page.locator("[data-text-zone]").boundingBox();
  expect(right.x).toBeGreaterThan(left.x + left.width - 1);
  expect(below.y).toBeGreaterThan(left.y + left.height - 1);
  expect((title?.y ?? Infinity) < left.y).toBe(true);
  const box = await page.locator("[data-layout-root]").boundingBox();
  expect(box && [Math.round(box.width), Math.round(box.height)]).toEqual([1366, 768]);

  const before = await layoutSnapshot();
  await expect
    .poll(async () => {
      const saved = JSON.stringify((await readSaved())?.dashboards ?? []);
      return saved.includes("Sales overview") && saved.includes('"outer":12');
    })
    .toBe(true);
  await page.reload();
  await page.getByRole("tab", { name: "Dashboard 2" }).click();
  await expect(page.locator("[data-text-zone]")).toHaveText("Sales overview");
  await expect(tile("Sheet 4")).toBeVisible();
  expect(await layoutSnapshot()).toEqual(before);
});

// The sheet whose tile is drawn on top at a point of the page
function tileAt(point: { x: number; y: number }) {
  return page.evaluate(({ x, y }) => {
    const hit = document.elementFromPoint(x, y)?.closest("[data-tile]");
    return hit?.getAttribute("data-tile") ?? null;
  }, point);
}

test("Floating order: Send to back puts the top item under the other; Undo restores it", async () => {
  await page.getByRole("button", { name: "New dashboard" }).click();
  const layout = await page.locator("[data-layout-root]").boundingBox();
  if (!layout) throw new Error("Can't see the dashboard");
  // Two 400 x 300 floating sheets, Sheet 2 placed last so it's on top; they overlap by 200 x 200
  for (const [name, x, y] of [["Sheet 1", 100, 100], ["Sheet 2", 300, 200]] as const) {
    const row = await page.getByLabel(`${name}: drag onto the dashboard`).boundingBox();
    if (!row) throw new Error(`Can't see the ${name} row`);
    await page.keyboard.down("Shift");
    await dragTo(
      { x: row.x + row.width / 2, y: row.y + row.height / 2 },
      { x: layout.x + x, y: layout.y + y },
    );
    await page.mouse.up();
    await page.keyboard.up("Shift");
  }
  await expect(page.locator("[data-floating]")).toHaveCount(2);
  const s1 = await boxOf("Sheet 1");
  const s2 = await boxOf("Sheet 2");
  const overlap = {
    x: (Math.max(s1.x, s2.x) + Math.min(s1.x + s1.width, s2.x + s2.width)) / 2,
    y: (Math.max(s1.y, s2.y) + Math.min(s1.y + s1.height, s2.y + s2.height)) / 2,
  };
  expect(await tileAt(overlap)).toBe("Sheet 2");

  const menuOf = async (name: string) => {
    await tile(name).hover({ position: { x: 20, y: 12 } });
    await page.getByRole("button", { name: `${name}: zone menu` }).click();
    await page.getByRole("menuitem", { name: "Floating order" }).click();
  };
  // Already on top: it can't come further forward
  await menuOf("Sheet 2");
  await expect(page.getByRole("menuitem", { name: "Bring to front" })).toBeDisabled();
  await page.getByRole("menuitem", { name: "Send to back" }).click();
  await expect.poll(() => tileAt(overlap)).toBe("Sheet 1");

  // The item tree lists floating items top first
  await layoutTab().click();
  const tree = page.getByRole("navigation", { name: "Item hierarchy" });
  await expect(tree.getByRole("button", { name: /^Sheet/ })).toHaveText(["Sheet 1", "Sheet 2"]);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => tileAt(overlap)).toBe("Sheet 2");
  await expect(tree.getByRole("button", { name: /^Sheet/ })).toHaveText(["Sheet 2", "Sheet 1"]);
});

test("a drop on the dashboard's outer edge spans the whole layout; mid-sheet splits one sheet", async () => {
  await page.getByRole("button", { name: "New dashboard" }).click();
  await page.getByRole("button", { name: "Add Sheet 1 to the dashboard" }).click();
  await page.getByRole("button", { name: "Add Sheet 2 to the dashboard" }).click();
  await tile("Sheet 2").hover();
  const grip = await page.getByRole("button", { name: "Move Sheet 2", exact: true }).boundingBox();
  const first = await boxOf("Sheet 1");
  if (!grip) throw new Error("Can't see the Move Sheet 2 grip");
  await dragTo(
    { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 },
    { x: first.x + first.width * 0.92, y: first.y + first.height / 2 },
  );
  await page.mouse.up();
  const left = await boxOf("Sheet 1");
  const right = await boxOf("Sheet 2");
  expect(right.x).toBeGreaterThan(left.x + left.width - 1);

  const dragSheet3 = async (to: { x: number; y: number }) => {
    const row = await page.getByLabel("Sheet 3: drag onto the dashboard").boundingBox();
    if (!row) throw new Error("Can't see the Sheet 3 row");
    await dragTo({ x: row.x + row.width / 2, y: row.y + row.height / 2 }, to);
  };

  // 8 px inside the layout's top edge: the band covers the whole top, and Sheet 3 spans both
  const layout = await page.locator("[data-layout-root] [data-zone-box]").first().boundingBox();
  if (!layout) throw new Error("Can't see the dashboard");
  await dragSheet3({ x: left.x + left.width / 2, y: layout.y + 8 });
  const band = page.locator("[data-drop-side='top']");
  await expect(band).toBeVisible({ timeout: 3_000 });
  expect(Math.round((await band.boundingBox())?.width ?? 0)).toBe(Math.round(layout.width));
  await page.mouse.up();
  const above = await boxOf("Sheet 3");
  expect(above.y + above.height).toBeLessThanOrEqual((await boxOf("Sheet 1")).y + 1);
  expect(above.width).toBeGreaterThan(left.width + right.width - 10);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(tile("Sheet 3")).toHaveCount(0);
  expect(await boxOf("Sheet 1")).toEqual(left);

  // The middle of Sheet 1's top half: only Sheet 1 splits, Sheet 2 keeps its full height
  await dragSheet3({ x: left.x + left.width / 2, y: left.y + left.height / 4 });
  await page.mouse.up();
  const split = await boxOf("Sheet 3");
  // Within Sheet 1's column (the new vertical container adds its 4 px outer padding)
  expect(Math.abs(split.x - left.x)).toBeLessThan(10);
  expect(split.x + split.width).toBeLessThan(left.x + left.width + 2);
  expect(await boxOf("Sheet 2")).toEqual(right);
});
