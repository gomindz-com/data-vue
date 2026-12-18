import { describe, expect, it } from "vitest";

import {
  continueZoneIdsAfter,
  findZone,
  fromRows,
  insertZone,
  makeZone,
  moveZone,
  placeZone,
  removeZone,
  reorderFloating,
  setFloating,
  setRect,
  resizeChildren,
  withoutSheet,
  sheetIdsInZone,
  type OldDashboardRow,
  type Zone,
} from "./zones";

// Two rows: a 140px KPI row of two cards (30/70), then a 380px chart row of one chart
const ROWS: OldDashboardRow[] = [
  {
    id: "row-1",
    height: 140,
    tiles: [
      { sheetId: "sheet-1", width: 0.3 },
      { sheetId: "sheet-2", width: 0.7 },
    ],
  },
  { id: "row-2", height: 380, tiles: [{ sheetId: "sheet-3", width: 1 }] },
];

// The tree with ids swapped for what each zone shows, so a test reads the layout at a glance
function shape(zone: Zone): unknown {
  const weight = Math.round(zone.weight * 1000) / 1000;
  if (zone.children) return { [zone.kind]: zone.children.map(shape), weight };
  return { [zone.kind]: zone.ref ?? zone.text ?? "", weight };
}

function allIds(zone: Zone): string[] {
  return [zone.id, ...(zone.children ?? []).flatMap(allIds)];
}

describe("fromRows", () => {
  it("keeps the old proportions: rows by height, tiles by width", () => {
    const root = fromRows(ROWS);
    expect(shape(root)).toEqual({
      vertical: [
        {
          horizontal: [
            { worksheet: "sheet-1", weight: 0.3 },
            { worksheet: "sheet-2", weight: 0.7 },
          ],
          weight: 0.269, // 140 / (140 + 380)
        },
        { worksheet: "sheet-3", weight: 0.731 },
      ],
      weight: 1,
    });
    expect(sheetIdsInZone(root)).toEqual(["sheet-1", "sheet-2", "sheet-3"]);
  });

  it("an empty dashboard and empty rows give an empty root", () => {
    expect(shape(fromRows([]))).toEqual({ vertical: [], weight: 1 });
    expect(shape(fromRows([{ id: "row-9", height: 200, tiles: [] }]))).toEqual({
      vertical: [],
      weight: 1,
    });
  });
});

describe("removeZone", () => {
  it("removing the last tile of a row leaves no empty container", () => {
    let root = fromRows(ROWS);
    const chart = sheetZone(root, "sheet-3");
    root = removeZone(root, chart.id);
    // The KPI row stays a row: a horizontal container inside the vertical root
    expect(shape(root)).toEqual({
      vertical: [
        {
          horizontal: [
            { worksheet: "sheet-1", weight: 0.3 },
            { worksheet: "sheet-2", weight: 0.7 },
          ],
          weight: 1,
        },
      ],
      weight: 1,
    });
    root = removeZone(root, sheetZone(root, "sheet-1").id);
    expect(shape(root)).toEqual({ vertical: [{ worksheet: "sheet-2", weight: 1 }], weight: 1 });
    root = removeZone(root, sheetZone(root, "sheet-2").id);
    expect(shape(root)).toEqual({ vertical: [], weight: 1 });
  });

  it("the root can't be removed", () => {
    const root = fromRows(ROWS);
    expect(removeZone(root, root.id)).toBe(root);
  });
});

describe("insertZone", () => {
  it("beside a zone in the same direction splits that zone's share", () => {
    const root = fromRows(ROWS);
    const card = makeZone("worksheet", { ref: "sheet-4" });
    const next = insertZone(root, card, {
      kind: "beside",
      zoneId: sheetZone(root, "sheet-2").id,
      side: "right",
    });
    const row = next.children?.[0];
    expect(row && shape(row)).toEqual({
      horizontal: [
        { worksheet: "sheet-1", weight: 0.3 },
        { worksheet: "sheet-2", weight: 0.35 },
        { worksheet: "sheet-4", weight: 0.35 },
      ],
      weight: 0.269,
    });
  });

  it("across the direction wraps both in a new container", () => {
    const root = fromRows(ROWS);
    const text = makeZone("text", { text: "Note" });
    const next = insertZone(root, text, {
      kind: "beside",
      zoneId: sheetZone(root, "sheet-3").id,
      side: "left",
    });
    expect(shape(next.children?.[1] as Zone)).toEqual({
      horizontal: [
        { text: "Note", weight: 0.5 },
        { worksheet: "sheet-3", weight: 0.5 },
      ],
      weight: 0.731,
    });
  });

  it("into a container takes an equal share; floating zones keep no weight share", () => {
    const root = fromRows([]);
    let next = insertZone(root, makeZone("worksheet", { ref: "a" }), {
      kind: "into",
      containerId: root.id,
      index: 0,
    });
    next = insertZone(next, makeZone("worksheet", { ref: "b" }), {
      kind: "into",
      containerId: root.id,
      index: 1,
    });
    next = insertZone(next, makeZone("blank", { floating: true, weight: 1 }), {
      kind: "into",
      containerId: root.id,
      index: 0,
    });
    expect(shape(next)).toEqual({
      vertical: [
        { worksheet: "a", weight: 0.5 },
        { worksheet: "b", weight: 0.5 },
        { blank: "", weight: 1 },
      ],
      weight: 1,
    });
  });

  it("ids stay unique after many inserts, and after a restore", () => {
    let root = fromRows(ROWS);
    for (let i = 0; i < 50; i++) {
      const target = sheetIdsInZone(root)[i % 3];
      root = insertZone(root, makeZone("worksheet", { ref: `extra-${i}` }), {
        kind: "beside",
        zoneId: sheetZone(root, target).id,
        side: i % 2 === 0 ? "right" : "bottom",
      });
    }
    const ids = allIds(root);
    expect(new Set(ids).size).toBe(ids.length);

    const restored: Zone = { ...makeZone("vertical"), id: "zone-5000" };
    continueZoneIdsAfter([restored]);
    expect(Number(makeZone("blank").id.split("-")[1])).toBeGreaterThan(5000);
  });
});

describe("moveZone", () => {
  it("moving a card under the chart empties its row into the other card", () => {
    const root = fromRows(ROWS);
    const next = moveZone(root, sheetZone(root, "sheet-1").id, {
      kind: "beside",
      zoneId: sheetZone(root, "sheet-3").id,
      side: "bottom",
    });
    expect(shape(next)).toEqual({
      vertical: [
        { worksheet: "sheet-2", weight: 0.269 },
        { worksheet: "sheet-3", weight: 0.365 },
        { worksheet: "sheet-1", weight: 0.365 },
      ],
      weight: 1,
    });
  });

  it("a container can't move into itself", () => {
    const root = fromRows(ROWS);
    const row = root.children?.[0] as Zone;
    const target = { kind: "into" as const, containerId: row.id, index: 0 };
    expect(moveZone(root, row.id, target)).toBe(root);
  });
});

describe("withoutSheet and resizeChildren", () => {
  it("a deleted sheet leaves every layout, its row-mate widening", () => {
    const root = withoutSheet(fromRows(ROWS), "sheet-1");
    expect(shape(root)).toEqual({
      vertical: [
        { worksheet: "sheet-2", weight: 0.269 },
        { worksheet: "sheet-3", weight: 0.731 },
      ],
      weight: 1,
    });
  });

  it("new weights are shares; a wrong count or a zero is refused", () => {
    const root = fromRows(ROWS);
    const row = root.children?.[0] as Zone;
    const next = resizeChildren(root, row.id, [1, 3]);
    expect(shape(next.children?.[0] as Zone)).toEqual({
      horizontal: [
        { worksheet: "sheet-1", weight: 0.25 },
        { worksheet: "sheet-2", weight: 0.75 },
      ],
      weight: 0.269,
    });
    expect(resizeChildren(root, row.id, [1])).toBe(root);
    expect(resizeChildren(root, row.id, [1, 0])).toBe(root);
  });
});

describe("floating and kept containers", () => {
  it("a floating sheet sits on the root with its own px box and takes no tiled share", () => {
    const root = placeZone(fromRows(ROWS), makeZone("worksheet", { ref: "sheet-9" }), {
      kind: "floating",
      x: 40,
      y: 50,
    });
    const floating = sheetZone(root, "sheet-9");
    expect(floating).toMatchObject({ floating: true, x: 40, y: 50, width: 400, height: 300 });
    // The tiled layout is untouched
    expect(shape({ ...root, children: root.children?.filter((c) => !c.floating) })).toEqual(
      shape(fromRows(ROWS)),
    );
  });

  it("floating then tiled: it leaves the grid at its drawn box and comes back at the end", () => {
    let root = fromRows(ROWS);
    const card = sheetZone(root, "sheet-1");
    root = setFloating(root, card.id, true, { x: 10, y: 20, width: 300, height: 120 });
    expect(sheetZone(root, "sheet-1")).toMatchObject({ floating: true, x: 10, y: 20 });
    // Its row-mate filled the row
    expect(shape(root.children?.[0] as Zone)).toEqual({ worksheet: "sheet-2", weight: 0.269 });

    root = setRect(root, card.id, { x: 200, y: 20, width: 300, height: 120 });
    expect(sheetZone(root, "sheet-1").x).toBe(200);

    root = setFloating(root, card.id, false, { x: 0, y: 0, width: 0, height: 0 });
    expect(sheetZone(root, "sheet-1").floating).toBe(false);
    expect(sheetIdsInZone(root)).toEqual(["sheet-2", "sheet-3", "sheet-1"]);
  });

  it("a container the user added stays when empty and isn't merged; an automatic one is", () => {
    const empty = fromRows([]);
    let root = placeZone(empty, makeZone("vertical", { kept: true }), {
      kind: "tiled",
      target: null,
    });
    expect(shape(root)).toEqual({ vertical: [{ vertical: [], weight: 1 }], weight: 1 });

    const kept = root.children?.[0] as Zone;
    root = insertZone(root, makeZone("text", { text: "A" }), {
      kind: "into",
      containerId: kept.id,
      index: 0,
    });
    // One child, same direction as the root: still its own container
    expect(shape(root)).toEqual({
      vertical: [{ vertical: [{ text: "A", weight: 1 }], weight: 1 }],
      weight: 1,
    });
    const text = (root.children?.[0] as Zone).children?.[0] as Zone;
    expect(shape(removeZone(root, text.id))).toEqual({
      vertical: [{ vertical: [], weight: 1 }],
      weight: 1,
    });
  });
});

describe("beside the root (a drop on the dashboard's outer edge)", () => {
  // ROWS gives a vertical root: [sheet-1 | sheet-2] over sheet-3
  it("top: the newcomer spans the full width above everything", () => {
    const root = fromRows(ROWS);
    const next = insertZone(root, makeZone("worksheet", { ref: "sheet-4" }), {
      kind: "beside",
      zoneId: root.id,
      side: "top",
    });
    expect(next.id).toBe(root.id);
    expect(sheetIdsInZone(next)).toEqual(["sheet-4", "sheet-1", "sheet-2", "sheet-3"]);
    expect(next.kind).toBe("vertical");
    expect(next.children?.[0]).toMatchObject({ ref: "sheet-4", weight: 1 / 3 });
  });

  it("right: the root turns horizontal, the old layout wrapped on the left; floating stays", () => {
    let root = placeZone(fromRows(ROWS), makeZone("worksheet", { ref: "float" }), {
      kind: "floating",
      x: 0,
      y: 0,
    });
    root = insertZone(root, makeZone("worksheet", { ref: "sheet-4" }), {
      kind: "beside",
      zoneId: root.id,
      side: "right",
    });
    const tiled = root.children?.filter((child) => !child.floating) ?? [];
    expect(root.kind).toBe("horizontal");
    expect(tiled.map((child) => [child.kind, child.weight])).toEqual([
      ["vertical", 0.5],
      ["worksheet", 0.5],
    ]);
    expect(sheetIdsInZone(tiled[0])).toEqual(["sheet-1", "sheet-2", "sheet-3"]);
    expect(sheetZone(root, "float").floating).toBe(true);
  });

  it("moving a zone beside the root takes it out of its old place first", () => {
    const root = fromRows(ROWS);
    const moved = moveZone(root, sheetZone(root, "sheet-3").id, {
      kind: "beside",
      zoneId: root.id,
      side: "left",
    });
    // The left row, now the same direction as the root, merges into it at the same widths
    expect(shape(moved)).toEqual({
      horizontal: [
        { worksheet: "sheet-3", weight: 0.5 },
        { worksheet: "sheet-1", weight: 0.15 },
        { worksheet: "sheet-2", weight: 0.35 },
      ],
      weight: 1,
    });
  });
});

describe("reorderFloating", () => {
  // Tiled sheet-1..3 from ROWS, then floating A, B, C (C on top), with a tiled zone between
  function withFloating(): Zone {
    let root = fromRows(ROWS);
    for (const ref of ["A", "B", "C"]) {
      root = placeZone(root, makeZone("worksheet", { ref }), { kind: "floating", x: 0, y: 0 });
    }
    return root;
  }
  const order = (root: Zone) =>
    (root.children ?? []).map((child) => (child.floating ? child.ref : "tiled"));

  it("moves one floating item among the floating ones; tiled children keep their places", () => {
    const root = withFloating();
    expect(order(root)).toEqual(["tiled", "tiled", "A", "B", "C"]);
    const a = sheetZone(root, "A").id;
    const c = sheetZone(root, "C").id;
    expect(order(reorderFloating(root, c, "back"))).toEqual(["tiled", "tiled", "C", "A", "B"]);
    expect(order(reorderFloating(root, a, "front"))).toEqual(["tiled", "tiled", "B", "C", "A"]);
    expect(order(reorderFloating(root, a, "forward"))).toEqual(["tiled", "tiled", "B", "A", "C"]);
    expect(order(reorderFloating(root, c, "backward"))).toEqual(["tiled", "tiled", "A", "C", "B"]);
  });

  it("a move that can't happen, or a tiled zone, returns the same root (no undo step)", () => {
    const root = withFloating();
    expect(reorderFloating(root, sheetZone(root, "C").id, "front")).toBe(root);
    expect(reorderFloating(root, sheetZone(root, "A").id, "backward")).toBe(root);
    expect(reorderFloating(root, sheetZone(root, "sheet-1").id, "back")).toBe(root);
  });
});

function sheetZone(root: Zone, sheetId: string): Zone {
  const stack = [root];
  while (stack.length > 0) {
    const zone = stack.pop() as Zone;
    if (zone.ref === sheetId) return zone;
    stack.push(...(zone.children ?? []));
  }
  throw new Error(`no zone shows ${sheetId}`);
}

// findZone is exercised through the helpers above; this pins its miss case
it("findZone returns null for an unknown id", () => {
  expect(findZone(fromRows(ROWS), "zone-missing")).toBeNull();
});
