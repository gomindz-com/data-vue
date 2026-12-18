import { describe, expect, it } from "vitest";

import type { DashboardRow } from "../spec";
import {
  continueZoneIdsAfter,
  findZone,
  fromRows,
  insertZone,
  makeZone,
  moveZone,
  removeZone,
  sheetIdsInZone,
  type Zone,
} from "./zones";

// Two rows: a 140px KPI row of two cards (30/70), then a 380px chart row of one chart
const ROWS: DashboardRow[] = [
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
