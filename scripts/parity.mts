// TEMPORARY (DuckDB plan Step 5 deletes it with the JS path): every view through the old JS
// aggregation and the new SQL compiler, on the same DuckDB table, diffed.
// Run from frontend/: npx tsx scripts/parity.mts
/* eslint-disable @typescript-eslint/no-explicit-any -- temporary harness over the untyped Node DuckDB build */
import path from "node:path";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const FE = process.cwd();
const mod = (p: string) => pathToFileURL(path.join(FE, p)).href;
const require = createRequire(import.meta.url);
const duckdb = require(`${FE}/node_modules/@duckdb/duckdb-wasm/dist/duckdb-node-blocking.cjs`);

const { aggregatePanes, aggregateSeries, aggregateTotal, toLabel, MAX_PANES } = await import(mod("lib/data/aggregate.ts"));
const { applyFilters, distinctValues } = await import(mod("lib/data/filter.ts"));
const { colorScale, SERIES_SLOTS } = await import(mod("lib/charts/palette.ts"));
const { readFields, convertGroupedNumbers } = await import(mod("lib/duckdb/schema.ts"));
const C = await import(mod("lib/query/compile.ts"));
const { shapeSeries, shapePanes, sortLabels } = await import(mod("lib/query/shape.ts"));
const { readExcelRows } = await import(mod("lib/loaders/excel.ts"));
const { readJsonRows } = await import(mod("lib/loaders/json.ts"));

const dist = path.join(FE, "node_modules/@duckdb/duckdb-wasm/dist");
const db = await duckdb.createDuckDB(
  { mvp: { mainModule: path.join(dist, "duckdb-mvp.wasm"), mainWorker: "" }, eh: { mainModule: path.join(dist, "duckdb-eh.wasm"), mainWorker: "" } },
  new duckdb.VoidLogger(),
  duckdb.NODE_RUNTIME
);
await db.instantiate();
const conn = db.connect();

const run = (q: { sql: string; params: unknown[] }) => {
  const stmt = conn.prepare(q.sql);
  const out = stmt.query(...q.params).toArray().map((r: any) => r.toJSON());
  stmt.close();
  return out;
};

const SCRATCH = `${FE}/scripts/parity-files`;
const SAMPLES = `${FE}/public/samples`;
const datasets: [string, string][] = [
  ["superstore", `${SAMPLES}/superstore-gm.csv`],
  ["sales.csv", `${SAMPLES}/sales.csv`],
  ["sales.xlsx", `${SAMPLES}/sales.xlsx`],
  ["orders.json", `${SAMPLES}/orders.json`],
  ["grouped", `${SCRATCH}/grouped.csv`],
  ["probe", `${SCRATCH}/probe.csv`],
  ["inject", `${SCRATCH}/inject.csv`],
];

async function load(file: string) {
  conn.query("DROP TABLE IF EXISTS data");
  if (file.endsWith(".csv")) {
    db.registerFileText("upload.csv", readFileSync(file, "utf8"));
    conn.query("CREATE TABLE data AS SELECT * FROM read_csv('upload.csv', header = true, null_padding = true)");
  } else {
    const bytes = readFileSync(file);
    const f = new File([bytes], path.basename(file));
    const rows = file.endsWith(".json") ? await readJsonRows(f) : await readExcelRows(f);
    db.registerFileText("upload.json", JSON.stringify(rows));
    conn.query("CREATE TABLE data AS SELECT * FROM read_json('upload.json', format = 'array', sample_size = -1)");
  }
  await convertGroupedNumbers(conn, await readFields(conn));
  const fields = await readFields(conn);
  const rows = run(C.compileRows(fields));
  return { fields, rows };
}

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
function same(a: any, b: any): boolean {
  if (typeof a === "number" && typeof b === "number") return close(a, b);
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (a && b && typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a).sort();
    const kb = Object.keys(b).sort();
    return same(ka, kb) && ka.every((k) => same(a[k], b[k]));
  }
  return a === b;
}

let checks = 0;
let nullOnly = 0;
const failures: string[] = [];
// retry: the JS result with missing measure values skipped instead of counted as 0
function check(name: string, js: unknown, sql: unknown, retry?: () => unknown) {
  checks++;
  if (same(js, sql)) return;
  if (retry && same(retry(), sql)) {
    nullOnly++;
    return;
  }
  failures.push(`${name}\n    js:  ${JSON.stringify(js, (k, v) => typeof v === "bigint" ? `${v}n` : v).slice(0, 400)}\n    sql: ${JSON.stringify(sql, (k, v) => typeof v === "bigint" ? `${v}n` : v).slice(0, 400)}`);
}

// Missing measure values become NaN, which the JS path skips (it counts null as 0)
const skipMissing = (rows: any[], names: string[]) =>
  rows.map((r) => {
    const out = { ...r };
    for (const n of names) if (out[n] === null || out[n] === undefined) out[n] = NaN;
    return out;
  });

for (const [dsName, file] of datasets) {
  const { fields, rows } = await load(file);
  const dims = fields.filter((f: any) => f.role === "dimension");
  // Number fields as dimensions too: their labels are the riskiest part
  const groupables = [...dims, ...fields.filter((f: any) => f.type === "number")];
  const measures = fields.filter((f: any) => f.type === "number");
  const textDims = dims.filter((f: any) => f.type !== "date");

  // Distinct values: checklist and color scale source
  const distinct = new Map<string, string[]>();
  for (const f of fields) {
    const js = distinctValues(rows, f.name);
    const out = run(C.compileDistinct(f));
    const sql = sortLabels(out.map((r: any) => r.label), false);
    distinct.set(f.name, sql);
    check(`${dsName} distinct ${f.name}`, js, sql);
    check(`${dsName} distinct total ${f.name}`, js.length, out[0]?.total ?? 0);
  }

  // Filter sets: none, about half of a dimension's values, none of them, a value with a quote
  const filterSets: any[][] = [[]];
  for (const f of textDims.slice(0, 2)) {
    const values = distinct.get(f.name)!;
    filterSets.push([{ field: f.name, include: values.filter((_, i) => i % 2 === 0) }]);
  }
  if (textDims[0]) filterSets.push([{ field: textDims[0].name, include: [] }]);
  if (textDims.length >= 2) {
    filterSets.push([
      { field: textDims[0].name, include: distinct.get(textDims[0].name)!.slice(0, 3) },
      { field: textDims[1].name, include: distinct.get(textDims[1].name)!.slice(1) },
    ]);
  }
  const quoted = [...distinct.values()].flat().find((v) => v.includes("'"));
  if (quoted) {
    const f = fields.find((x: any) => distinct.get(x.name)!.includes(quoted));
    filterSets.push([{ field: f.name, include: [quoted, "(empty)"] }]);
  }

  const scaleFor = (color: any) => {
    const all = distinct.get(color.name)!;
    const keep = all.length > SERIES_SLOTS ? all.slice(0, SERIES_SLOTS - 1) : null;
    return { js: colorScale(distinctValues(rows, color.name)), keep, names: colorScale(all).names };
  };

  for (const filters of filterSets) {
    const fRows = applyFilters(rows, filters);
    const fTag = filters.length ? ` | filters ${JSON.stringify(filters).slice(0, 80)}` : "";

    for (const dim of groupables) {
      const grains = dim.type === "date" ? ["year", "month", "day"] : ["month"];
      for (const grain of grains) {
        for (const measure of measures) {
          for (const agg of ["sum", "avg", "count"]) {
            const colors = [undefined, ...textDims.filter((c: any) => c.name !== dim.name).slice(0, 2)];
            for (const color of colors) {
              const scale = color ? scaleFor(color) : null;
              const js = aggregateSeries(fRows, {
                dimension: dim, measure, color, agg, grain,
                fold: scale?.js.fold, seriesOrder: scale?.js.names,
              });
              const q = C.compileSeries({ dimension: dim, measure, agg, grain, color, keep: scale?.keep ?? null, filters, fields });
              const sql = shapeSeries(run(q), { isDate: dim.type === "date", measureName: measure.name, seriesOrder: scale?.names ?? [] });
              const retry = () => aggregateSeries(skipMissing(fRows, [measure.name]), {
                dimension: dim, measure, color, agg, grain,
                fold: scale?.js.fold, seriesOrder: scale?.js.names,
              });
              check(`${dsName} series ${dim.name}/${grain} ${agg}(${measure.name}) color=${color?.name}${fTag}`, js, sql, retry);
            }
          }
        }
      }
    }

    // Panes: each dimension split by each other dimension
    for (const dim of dims) {
      for (const pane of dims.filter((p: any) => p.name !== dim.name)) {
        const measure = measures[0];
        const color = textDims.find((c: any) => c.name !== dim.name && c.name !== pane.name);
        for (const withColor of [undefined, color]) {
          const scale = withColor ? scaleFor(withColor) : null;
          const grain = "month";
          const js = aggregatePanes(fRows, { field: pane, grain }, {
            dimension: dim, measure, color: withColor, agg: "sum", grain,
            fold: scale?.js.fold, seriesOrder: scale?.js.names,
          });
          const nameRows = run(C.compilePaneNames({ pane, paneGrain: grain, filters, fields }));
          const names = sortLabels(nameRows.map((r: any) => r.name), pane.type === "date").slice(0, MAX_PANES);
          const cells = run(C.compilePanes({
            dimension: dim, measure, agg: "sum", grain, color: withColor, keep: scale?.keep ?? null,
            pane, paneGrain: grain, names, filters, fields,
          }));
          const panes = shapePanes(cells, names, { isDate: dim.type === "date", measureName: measure.name, seriesOrder: scale?.names ?? [] });
          check(`${dsName} panes ${dim.name} by ${pane.name} color=${withColor?.name}${fTag}`, js, { panes, count: nameRows[0]?.total ?? 0 });
        }
      }
    }

    // Cards
    for (const measure of measures) {
      for (const agg of ["sum", "avg", "count"]) {
        const js = aggregateTotal(fRows, measure, agg);
        const sql = run(C.compileTotal({ measure, agg, filters, fields }))[0].value;
        check(`${dsName} total ${agg}(${measure.name})${fTag}`, js, sql, () => aggregateTotal(skipMissing(fRows, [measure.name]), measure, agg));
      }
    }

    // Scatter: the first MAX_POINTS points in file order, and how many there are
    for (const x of measures) {
      for (const y of measures.filter((m: any) => m.name !== x.name).slice(0, 1)) {
        const color = textDims[0];
        const scale = color ? scaleFor(color) : null;
        const pointsOf = (source: any[]) => source
          .map((r: any) => ({ x: Number(r[x.name]), y: Number(r[y.name]), group: color ? scale!.js.fold(toLabel(r[color.name])) : undefined }))
          .filter((p: any) => !Number.isNaN(p.x) && !Number.isNaN(p.y));
        const jsAll = pointsOf(fRows);
        const fixed = () => pointsOf(skipMissing(fRows, [x.name, y.name]));
        const out = run(C.compileScatter({ x, y, color, keep: scale?.keep ?? null, filters, fields }));
        const sql = out.map((r: any) => ({ x: r.x, y: r.y, group: color ? r.series : undefined }));
        check(`${dsName} scatter ${x.name} vs ${y.name}${fTag}`, jsAll.slice(0, C.MAX_POINTS), sql, () => fixed().slice(0, C.MAX_POINTS));
        check(`${dsName} scatter count ${x.name} vs ${y.name}${fTag}`, jsAll.length, out[0]?.total ?? 0, () => fixed().length);
      }
    }
  }
  console.log(`${dsName}: ${fields.length} fields, ${rows.length} rows, checks so far ${checks}, failures ${failures.length}`);
}

console.log(`\n${checks} checks, ${nullOnly} differ only by missing-measure handling, ${failures.length} other failures`);
for (const f of failures.slice(0, 40)) console.log("\nFAIL " + f);
