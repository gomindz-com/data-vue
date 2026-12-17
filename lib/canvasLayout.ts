// Where each table sits on the canvas, laid out like Tableau's: the main table on the left, each
// table one column right of its parent, a parent centred on its children. Tables that aren't
// related come last, hanging from the main table.

import { type DataSource, treeOrder } from "./dataSource";

export type CardPlace = { tableId: string; column: number; row: number };
export type CanvasLine = { parentId: string; childId: string; related: boolean };

export function canvasLayout(source: DataSource) {
  const main = source.tables[0];
  const children = new Map<string, string[]>();
  for (const relationship of treeOrder(source)) {
    const list = children.get(relationship.parentId) ?? [];
    list.push(relationship.tableId);
    children.set(relationship.parentId, list);
  }

  const cards: CardPlace[] = [];
  let nextRow = 0;
  // Leaves take the next free row; a parent sits halfway between its first and last child
  const place = (tableId: string, column: number): number => {
    const kids = children.get(tableId) ?? [];
    if (kids.length === 0) {
      const row = nextRow;
      nextRow += 1;
      cards.push({ tableId, column, row });
      return row;
    }
    const rows = kids.map((kid) => place(kid, column + 1));
    const row = (rows[0] + rows[rows.length - 1]) / 2;
    cards.push({ tableId, column, row });
    return row;
  };
  place(main.id, 0);

  const lines: CanvasLine[] = treeOrder(source).map((r) => ({
    parentId: r.parentId,
    childId: r.tableId,
    related: true,
  }));
  const placed = new Set(cards.map((c) => c.tableId));
  for (const table of source.tables) {
    if (placed.has(table.id)) continue;
    cards.push({ tableId: table.id, column: 1, row: nextRow });
    nextRow += 1;
    lines.push({ parentId: main.id, childId: table.id, related: false });
  }

  const columns = Math.max(...cards.map((c) => c.column)) + 1;
  return { cards, lines, rows: nextRow, columns };
}
