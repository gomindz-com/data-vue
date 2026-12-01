// Generates public/samples/superstore-gm.csv: a Superstore-style demo dataset with Gambian regions.
// Our own synthetic data (not Tableau's file). Seeded, so every run gives the same CSV.
// Run: node scripts/gen-superstore.mjs

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROWS = 1000;
const START = Date.UTC(2025, 0, 1);
const END = Date.UTC(2026, 11, 31);
const DAY = 86_400_000;

// mulberry32: small seeded random number generator
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261204);
const pick = (items) => {
  // items: [value, weight][]
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [v, w] of items) if ((r -= w) < 0) return v;
  return items[items.length - 1][0];
};

const REGIONS = [
  ["Banjul", 14], ["Kanifing", 26], ["West Coast", 24], ["North Bank", 11],
  ["Lower River", 8], ["Central River", 10], ["Upper River", 7],
];
const SEGMENTS = [["Consumer", 52], ["Corporate", 30], ["Home Office", 18]];

// Sub-category: [category, typical unit price in dalasi, margin]
const PRODUCTS = {
  Chairs: ["Furniture", 4500, 0.12],
  Tables: ["Furniture", 9000, -0.04],
  Bookcases: ["Furniture", 6000, 0.03],
  Furnishings: ["Furniture", 1200, 0.15],
  Paper: ["Office Supplies", 250, 0.3],
  Binders: ["Office Supplies", 400, 0.25],
  Storage: ["Office Supplies", 1800, 0.1],
  Art: ["Office Supplies", 350, 0.22],
  Phones: ["Technology", 12000, 0.14],
  Accessories: ["Technology", 2500, 0.2],
  Machines: ["Technology", 22000, 0.05],
};
const SUBCATS = [
  ["Chairs", 8], ["Tables", 4], ["Bookcases", 3], ["Furnishings", 9],
  ["Paper", 14], ["Binders", 13], ["Storage", 8], ["Art", 7],
  ["Phones", 10], ["Accessories", 9], ["Machines", 3],
];

// More orders late in the year and in year two, so the monthly line has a shape
function orderDate() {
  for (;;) {
    const t = START + Math.floor(rand() * ((END - START) / DAY + 1)) * DAY;
    const d = new Date(t);
    const seasonal = 0.75 + 0.25 * Math.sin(((d.getUTCMonth() - 2) / 12) * 2 * Math.PI);
    const growth = d.getUTCFullYear() === 2026 ? 1 : 0.8;
    if (rand() < seasonal * growth) return d;
  }
}

const round2 = (n) => Math.round(n * 100) / 100;

const rows = [];
for (let i = 0; i < ROWS; i++) {
  const date = orderDate();
  const sub = pick(SUBCATS);
  const [category, price, margin] = PRODUCTS[sub];
  const quantity = 1 + Math.floor(rand() * rand() * 9);
  const unit = price * (0.7 + rand() * 0.6);
  const discount = rand() < 0.25 ? pick([[0.1, 3], [0.2, 2], [0.4, 1]]) : 0;
  const sales = unit * quantity * (1 - discount);
  const profit = sales * (margin - discount * 0.9 + (rand() - 0.5) * 0.12);

  rows.push({ date, sub, category, quantity, sales, profit });
}
rows.sort((a, b) => a.date - b.date);

const header = [
  "Order ID", "Order Date", "Region", "Segment", "Category", "Sub-Category",
  "Sales", "Profit", "Quantity",
];
const lines = [header.join(",")];
rows.forEach((r, i) => {
  const iso = r.date.toISOString().slice(0, 10);
  lines.push(
    [
      `GM-${iso.slice(0, 4)}-${String(i + 1).padStart(4, "0")}`,
      iso,
      pick(REGIONS),
      pick(SEGMENTS),
      r.category,
      r.sub,
      round2(r.sales),
      round2(r.profit),
      r.quantity,
    ].join(",")
  );
});

const out = fileURLToPath(new URL("../public/samples/superstore-gm.csv", import.meta.url));
writeFileSync(out, lines.join("\n") + "\n");
console.log(`Wrote ${rows.length} rows to ${out}`);
