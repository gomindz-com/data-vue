// The canvas lays tables out as a tree, like Tableau's

import { describe, expect, it } from "vitest";
import { canvasLayout } from "./canvasLayout";
import type { DataSource, Relationship, SourceTable } from "./dataSource";

const table = (id: string, name: string): SourceTable => ({ id, name, fields: [], rowCount: 1 });
const link = (parentId: string, tableId: string): Relationship => ({
  parentId,
  tableId,
  keys: [{ parent: "k", child: "k" }],
  parentUnique: false,
  childUnique: true,
});

describe("canvasLayout", () => {
  it("matches the Tableau shape: Staff between Cadres and Facilities, Establishment under Facilities, Movements unrelated", () => {
    const source: DataSource = {
      name: "MOH",
      tables: [
        table("staff", "Staff"),
        table("cadres", "Cadres"),
        table("facilities", "Facilities"),
        table("establishment", "Establishment"),
        table("movements", "Movements"),
      ],
      relationships: [
        link("staff", "cadres"),
        link("staff", "facilities"),
        link("facilities", "establishment"),
      ],
    };
    const { cards, lines, rows, columns } = canvasLayout(source);
    const at = (id: string) => cards.find((c) => c.tableId === id);
    expect(at("cadres")).toEqual({ tableId: "cadres", column: 1, row: 0 });
    expect(at("facilities")).toEqual({ tableId: "facilities", column: 1, row: 1 });
    expect(at("establishment")).toEqual({ tableId: "establishment", column: 2, row: 1 });
    // Staff centres on all three cards hanging from it, the unrelated one included
    expect(at("staff")).toEqual({ tableId: "staff", column: 0, row: 1 });
    expect(at("movements")).toEqual({ tableId: "movements", column: 1, row: 2 });
    expect(lines.find((l) => l.childId === "movements")).toEqual({
      parentId: "staff",
      childId: "movements",
      related: false,
    });
    expect({ rows, columns }).toEqual({ rows: 3, columns: 3 });
  });

  it("keeps an unrelated table under the card it was dropped by, in the order tables were added", () => {
    const establishment = { ...table("establishment", "Establishment"), parentId: "facilities" };
    const source: DataSource = {
      name: "MOH",
      tables: [table("staff", "Staff"), table("facilities", "Facilities"), establishment],
      relationships: [],
    };
    const { cards, lines } = canvasLayout(source);
    expect(cards.find((c) => c.tableId === "establishment")).toEqual({
      tableId: "establishment",
      column: 2,
      row: 0,
    });
    expect(lines.map((l) => `${l.parentId}>${l.childId}:${l.related}`)).toEqual([
      "staff>facilities:false",
      "facilities>establishment:false",
    ]);
  });
});
