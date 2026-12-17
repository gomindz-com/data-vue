// The tables behind the fields a query uses, and how to join them. Charts no longer read one flat
// "data" relation: each query joins only the tables it needs, starting from the table whose rows it
// counts, so it can tell when a join repeats those rows (docs/MULTI_TABLE_PHASE2_PLAN.md).

import type { Field } from "../types";
import {
  treeOrder,
  viewColumns,
  type DataSource,
  type Relationship,
  type ViewColumn,
} from "../dataSource";
import { quoteIdent } from "./sql";

// columns: every field the charts can use, by view name, with the table column behind it.
// viewColumns only lists tables reachable from the main table, so nothing else can be joined.
export type Model = { source: DataSource; columns: ViewColumn[] };

export function modelOf(source: DataSource): Model {
  return { source, columns: viewColumns(source) };
}

// One table holding every field under its own name: the unit tests' "data" table
export function oneTableModel(fields: Field[], table = "data"): Model {
  const source: DataSource = {
    name: table,
    tables: [{ id: table, name: table, fields, rowCount: 0 }],
    relationships: [],
  };
  return modelOf(source);
}

function columnOf(model: Model, field: Field): ViewColumn {
  const column = model.columns.find((c) => c.name === field.name);
  if (!column) throw new Error(`No field called "${field.name}" in this data source.`);
  return column;
}

// The table a field comes from; fails loudly for a field that isn't in the model
export function tableOf(model: Model, field: Field): string {
  return columnOf(model, field).tableId;
}

// A table, its parent, its parent's parent, ... up to the main table
function ancestorsOf(byChild: Map<string, Relationship>, tableId: string): string[] {
  const chain = [tableId];
  let relationship = byChild.get(tableId);
  while (relationship) {
    chain.push(relationship.parentId);
    relationship = byChild.get(relationship.parentId);
  }
  return chain;
}

// sql: what goes after FROM. Columns are exposed under their view names, so the SQL helpers
// (groupExpr, aggExpr, ...) work on it unchanged. repeats: a join can give a row of the base
// table more than once; then `__row` (the base row's rowid) is projected so callers can
// count each base row once.
export type Relation = { sql: string; repeats: boolean };

// Joins the base table to the tables of these fields along the relationship tree, outward with
// LEFT JOINs so a base row with no match stays. base null (dimensions only, nothing counted):
// the join starts at the lowest table that is an ancestor of all of them.
export function relationFor(
  model: Model,
  input: { base: string | null; fields: Field[] },
): Relation {
  const reachable = treeOrder(model.source);
  const byChild = new Map(reachable.map((r) => [r.tableId, r]));

  const columns: ViewColumn[] = [];
  for (const field of input.fields) {
    const column = columnOf(model, field);
    if (!columns.some((c) => c.name === column.name)) columns.push(column);
  }
  const targets = [...new Set(columns.map((c) => c.tableId))];

  let base = input.base;
  if (base === null) {
    if (targets.length === 0) throw new Error("A query needs at least one field.");
    // The first table on the first target's ancestor chain that every target has above it
    const chains = targets.map((id) => ancestorsOf(byChild, id));
    base = chains[0].find((id) => chains.every((chain) => chain.includes(id))) ?? null;
    if (base === null) throw new Error("These fields' tables aren't related.");
  }

  // Every table on the path from base to each target: up to their common ancestor, then down
  const needed = new Set([base]);
  const baseChain = ancestorsOf(byChild, base);
  for (const target of targets) {
    const targetChain = ancestorsOf(byChild, target);
    const meet = baseChain.find((id) => targetChain.includes(id));
    if (meet === undefined) throw new Error(`Table ${target} isn't related to ${base}.`);
    for (const id of baseChain.slice(0, baseChain.indexOf(meet) + 1)) needed.add(id);
    for (const id of targetChain.slice(0, targetChain.indexOf(meet) + 1)) needed.add(id);
  }

  // Join outward from base: each step adds a table next to one already joined. A tree has one
  // path between two tables, so this order is the same every time for the same input.
  const joined = new Set([base]);
  const joins: string[] = [];
  let repeats = false;
  let grew = true;
  while (grew) {
    grew = false;
    for (const relationship of reachable) {
      const { parentId, tableId } = relationship;
      if (!needed.has(parentId) || !needed.has(tableId)) continue;
      const parentIn = joined.has(parentId);
      const childIn = joined.has(tableId);
      if (parentIn === childIn) continue;

      // Going down to the child repeats our rows unless each key has one child row; going up
      // to the parent, unless each key has one parent row
      let next = tableId;
      let nextUnique = relationship.childUnique;
      if (childIn) {
        next = parentId;
        nextUnique = relationship.parentUnique;
      }
      if (!nextUnique) repeats = true;

      const on = relationship.keys
        .map(
          (k) =>
            `${quoteIdent(parentId)}.${quoteIdent(k.parent)} = ${quoteIdent(tableId)}.${quoteIdent(k.child)}`,
        )
        .join(" AND ");
      joins.push(`LEFT JOIN ${quoteIdent(next)} ON ${on}`);
      joined.add(next);
      grew = true;
    }
  }

  // One table whose columns keep their own names: read it directly
  const plain = columns.every((c) => c.column === c.name);
  if (joins.length === 0 && plain && !repeats) return { sql: quoteIdent(base), repeats };

  const select: string[] = [];
  for (const c of columns) {
    const table = quoteIdent(c.tableId);
    if (c.column === null) {
      // A table's Count: 1 per row of that table, nothing where a LEFT JOIN found no row
      select.push(`CASE WHEN ${table}.rowid IS NOT NULL THEN 1 END AS ${quoteIdent(c.name)}`);
      continue;
    }
    select.push(`${table}.${quoteIdent(c.column)} AS ${quoteIdent(c.name)}`);
  }
  if (repeats) select.unshift(`${quoteIdent(base)}.rowid AS __row`);
  const from = [quoteIdent(base), ...joins].join(" ");
  return { sql: `(SELECT ${select.join(", ")} FROM ${from}) AS relation`, repeats };
}
