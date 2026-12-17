// Where each table sits on the canvas, laid out like Tableau's: the main table on the left, each
// table one column right of the card it hangs from, a parent centred on its children. A table
// without a relationship stays where it was dropped; its line is dashed.

import { type DataSource, parentOf } from "./dataSource";

export type CardPlace = { tableId: string; column: number; row: number };
export type CanvasLine = { parentId: string; childId: string; related: boolean };

export function canvasLayout(source: DataSource) {
  const main = source.tables[0];
  const children = new Map<string, string[]>();
  const lines: CanvasLine[] = [];
  // Siblings in the order they were added, so relating or unrelating never moves a card
  for (const table of source.tables) {
    const parentId = parentOf(source, table);
    if (!parentId) continue;
    const list = children.get(parentId) ?? [];
    list.push(table.id);
    children.set(parentId, list);
    const related = source.relationships.some((r) => r.tableId === table.id);
    lines.push({ parentId, childId: table.id, related });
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

  const columns = Math.max(...cards.map((c) => c.column)) + 1;
  return { cards, lines, rows: nextRow, columns };
}
