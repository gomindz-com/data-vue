// One row per mark (a combination of group values) with its measures, over related tables
// without double counting. Each table's measures are totalled over that table's own rows: when
// the joins to the groups repeat those rows, each row is kept once per mark before totalling.
// Measures from other tables are then joined onto the first measure's marks.
// See "How a query is built" in docs/MULTI_TABLE_PHASE2_PLAN.md.

import type { Field } from "../types";
import type { AggFn, ConditionOp, Filter } from "../spec";
import { tableOf, relationFor, type Model } from "./model";
import { aggExpr, filterExpr, filterWhere, quoteIdent, where } from "./sql";
import type { Query } from "./types";

// A mark's group: its expression (with any parameters) and the fields that expression reads.
// notNull leaves out rows where it's NULL (a date with no bucket can't be placed).
export type Group = { alias: string; expr: Query; fields: Field[]; notNull?: boolean };
export type Measure = { alias: string; field: Field; agg: AggFn };
// A row-level condition beyond the filters, such as "pane IN (...)"
export type Condition = { expr: Query; fields: Field[] };
// A dimension shown per mark without splitting it (Tooltip): its one value, or * for several
export type Label = { alias: string; expr: Query; fields: Field[] };

export type GroupedInput = {
  groups: Group[];
  measures: Measure[]; // the first decides which marks exist
  filters: Filter[];
  fields: Field[]; // every field, to find the ones filters name
  conditions?: Condition[];
  labels?: Label[];
};

// The rows one part of a grouped query totals, from the base table joined to every table the
// groups, conditions and dimension filters read: groups evaluated per row, then the part's own
// columns. dedupe: one row per base row and mark (with its __row), when a join can repeat base rows.
type RowsPart = { base: string; fields: Field[]; columns: Query[]; dedupe: boolean };

function rowsOf(model: Model, input: GroupedInput, part: RowsPart): Query & { deduped: boolean } {
  const conditions = input.conditions ?? [];
  const rowFields = [
    ...input.groups.flatMap((g) => g.fields),
    ...conditions.flatMap((c) => c.fields),
  ];
  for (const filter of input.filters) {
    if (filter.kind === "measure") continue;
    const field = input.fields.find((f) => f.name === filter.field);
    if (field) rowFields.push(field);
  }

  const relation = relationFor(model, { base: part.base, fields: [...rowFields, ...part.fields] });
  const select: string[] = [];
  const params: unknown[] = [];
  const deduped = part.dedupe && relation.repeats;
  if (deduped) select.push("__row");
  for (const group of input.groups) {
    select.push(`${group.expr.sql} AS ${quoteIdent(group.alias)}`);
    params.push(...group.expr.params);
  }
  for (const column of part.columns) {
    select.push(column.sql);
    params.push(...column.params);
  }

  const keep: string[] = [];
  for (const group of input.groups) {
    if (!group.notNull) continue;
    keep.push(`${group.expr.sql} IS NOT NULL`);
    params.push(...group.expr.params);
  }
  for (const condition of conditions) {
    keep.push(condition.expr.sql);
    params.push(...condition.expr.params);
  }
  const filters = rowFilters(model, input.filters, input.fields);
  keep.push(filters.sql);
  params.push(...filters.params);

  const keyword = deduped ? "SELECT DISTINCT" : "SELECT";
  const sql = `${keyword} ${select.join(", ")} FROM ${relation.sql} ${where(keep)}`;
  return { sql, params, deduped };
}

export function groupedQuery(model: Model, input: GroupedInput): Query {
  if (input.measures.length === 0) throw new Error("A grouped query needs a measure.");
  const labels = input.labels ?? [];

  // Measure filters are measures too, tested once every table's totals are joined
  const measures = [...input.measures];
  const tests: { alias: string; field: Field; min: number | null; max: number | null }[] = [];
  for (const filter of input.filters) {
    if (filter.kind !== "measure") continue;
    const field = input.fields.find((f) => f.name === filter.field);
    if (!field) continue;
    const alias = `mf${tests.length}`;
    measures.push({ alias, field, agg: filter.agg });
    tests.push({ alias, field, min: filter.min, max: filter.max });
  }

  // Measures by table, the first measure's table first
  const byTable = new Map<string, Measure[]>();
  for (const measure of measures) {
    const table = tableOf(model, measure.field);
    byTable.set(table, [...(byTable.get(table) ?? []), measure]);
  }
  const tables = [...byTable.keys()];

  const aliases = input.groups.map((g) => quoteIdent(g.alias));
  const groupBy = aliases.length > 0 ? " GROUP BY ALL" : "";
  const parts: Query[] = [];
  for (const [table, tableMeasures] of byTable) {
    const measureFields = tableMeasures.map((m) => m.field);
    const names = new Set(measureFields.map((f) => f.name));
    const columns = [...names].map((name) => ({ sql: quoteIdent(name), params: [] }));
    const inner = rowsOf(model, input, {
      base: table,
      fields: measureFields,
      columns,
      dedupe: true,
    });

    // Per table: its measures totalled per mark
    const totals = tableMeasures.map((m) => `${aggExpr(m.agg, m.field)} AS ${quoteIdent(m.alias)}`);
    const sql = `SELECT ${[...aliases, ...totals].join(", ")} FROM (${inner.sql})${groupBy}`;
    parts.push({ sql, params: inner.params });
  }

  // Labels: over the first measure's rows, not deduplicated (COUNT DISTINCT and MIN can't be
  // changed by repeats), so a label from a table that repeats rows can't inflate a measure
  if (labels.length > 0) {
    const columns = labels.map((l, i) => ({
      sql: `${l.expr.sql} AS __l${i}`,
      params: l.expr.params,
    }));
    const inner = rowsOf(model, input, {
      base: tables[0],
      fields: labels.flatMap((l) => l.fields),
      columns,
      dedupe: false,
    });
    const values = labels.map(
      (l, i) =>
        `CASE WHEN COUNT(DISTINCT __l${i}) = 1 THEN MIN(__l${i}) ELSE '*' END AS ${quoteIdent(l.alias)}`,
    );
    const sql = `SELECT ${[...aliases, ...values].join(", ")} FROM (${inner.sql})${groupBy}`;
    parts.push({ sql, params: inner.params });
  }

  // The first part's marks, with every other part's columns on the same mark
  const select = input.groups.map((g) => `p0.${quoteIdent(g.alias)}`);
  for (const measure of input.measures) {
    select.push(`p${tables.indexOf(tableOf(model, measure.field))}.${quoteIdent(measure.alias)}`);
  }
  for (const label of labels) select.push(`p${tables.length}.${quoteIdent(label.alias)}`);

  let from = `(${parts[0].sql}) p0`;
  const params = [...parts[0].params];
  for (let i = 1; i < parts.length; i++) {
    let on = "TRUE";
    if (aliases.length > 0) {
      on = aliases.map((a) => `p0.${a} IS NOT DISTINCT FROM p${i}.${a}`).join(" AND ");
    }
    from += ` LEFT JOIN (${parts[i].sql}) p${i} ON ${on}`;
    params.push(...parts[i].params);
  }

  const checks: string[] = [];
  for (const test of tests) {
    const column = `p${tables.indexOf(tableOf(model, test.field))}.${test.alias}`;
    if (test.min !== null) {
      checks.push(`${column} >= ?`);
      params.push(test.min);
    }
    if (test.max !== null) {
      checks.push(`${column} <= ?`);
      params.push(test.max);
    }
  }
  return { sql: `SELECT ${select.join(", ")} FROM ${from} ${where(checks)}`, params };
}

// The comparison as SQL, so only these five ever reach the query
const CONDITION_SQL: Record<ConditionOp, string> = {
  ">=": ">=",
  ">": ">",
  "=": "=",
  "<": "<",
  "<=": "<=",
};

// Every row filter: values, wildcards and dates, then Condition and Top N. Those two judge a
// field's values by a measure that may sit in another table, inside every other values, wildcard
// and date filter (never inside another Condition or Top N).
export function rowFilters(model: Model, filters: Filter[], fields: Field[]): Query {
  const rows = filterWhere(filters, fields);
  const conditions = [rows.sql];
  const params = [...rows.params];

  // Condition and Top judge a value inside the other values, date and wildcard filters
  const others: Filter[] = [];
  for (const filter of filters) {
    if (filter.kind === "dates") others.push(filter);
    if (filter.kind === "values") others.push({ ...filter, condition: undefined, top: undefined });
  }

  for (const filter of filters) {
    if (filter.kind !== "values" || !filter.condition) continue;
    const condition = filter.condition;
    const field = fields.find((f) => f.name === filter.field);
    const by = fields.find((f) => f.name === condition.by);
    if (!field || !by) continue;
    const label = filterExpr(field, filter.grain);
    const totals = groupedQuery(model, {
      groups: [{ alias: "g", expr: { sql: label, params: [] }, fields: [field] }],
      measures: [{ alias: "m", field: by, agg: condition.agg }],
      filters: others,
      fields,
    });
    const op = CONDITION_SQL[condition.op];
    conditions.push(`${label} IN (SELECT g FROM (${totals.sql}) WHERE m ${op} ?)`);
    params.push(...totals.params, condition.value);
  }

  for (const filter of filters) {
    if (filter.kind !== "values" || !filter.top) continue;
    const top = filter.top;
    const field = fields.find((f) => f.name === filter.field);
    const by = fields.find((f) => f.name === top.by);
    if (!field || !by) continue;
    const label = filterExpr(field, filter.grain);
    const ranking = groupedQuery(model, {
      groups: [{ alias: "g", expr: { sql: label, params: [] }, fields: [field] }],
      measures: [{ alias: "m", field: by, agg: top.agg }],
      filters: others,
      fields,
    });
    const order = top.direction === "top" ? "DESC" : "ASC";
    const n = Math.max(1, Math.trunc(top.n));
    // Ties at the cut-off are broken by label, so the same n values come back every time
    conditions.push(
      `${label} IN (SELECT g FROM (${ranking.sql}) ORDER BY m ${order} NULLS LAST, g LIMIT ${n})`,
    );
    params.push(...ranking.params);
  }
  return { sql: conditions.filter((c) => c !== "").join(" AND "), params };
}

// One measure's total over the marks that pass every measure filter. Each row of the measure's
// table counts once, however many of those marks it falls in: the status bar's total when marks
// share rows (a staff member in two movement types).
export function markTotalQuery(model: Model, input: GroupedInput & { measure: Measure }): Query {
  const marks = groupedQuery(model, { ...input, measures: [input.measure], labels: [] });
  const { field, agg } = input.measure;
  const rows = rowsOf(model, input, {
    base: tableOf(model, field),
    fields: [field],
    columns: [{ sql: quoteIdent(field.name), params: [] }],
    dedupe: true,
  });

  // A row belongs to a passing mark when every group value matches one of the marks
  let match = "";
  if (input.groups.length > 0) {
    const same = input.groups.map((g) => {
      const alias = quoteIdent(g.alias);
      return `m.${alias} IS NOT DISTINCT FROM r.${alias}`;
    });
    match = ` WHERE ${same.join(" AND ")}`;
  }
  const inMarks = `EXISTS (SELECT 1 FROM (${marks.sql}) m${match})`;

  // Deduplicated rows repeat once per mark: keep each base row once before totalling
  let counted = `SELECT r.${quoteIdent(field.name)} FROM (${rows.sql}) r WHERE ${inMarks}`;
  if (rows.deduped) {
    counted = `SELECT DISTINCT r.__row, r.${quoteIdent(field.name)} FROM (${rows.sql}) r WHERE ${inMarks}`;
  }
  return {
    sql: `SELECT COALESCE(${aggExpr(agg, field)}, 0) AS value FROM (${counted})`,
    params: [...rows.params, ...marks.params],
  };
}
