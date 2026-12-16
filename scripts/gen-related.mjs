// Splits the 1M-row test file into related tables, for trying several tables in one data source:
//   orders.csv     1,000,000 rows: one per order line, keys to the three lookups
//   customers.csv  2,000 rows:     Customer ID -> name, Segment, City
//   products.csv   44 rows:        Product ID -> name, Sub-Category, Category, list price
//   regions.csv    7 rows:         Region -> manager, division, annual sales target
// Every lookup has one row per key (many-to-one from orders), so joins never repeat order rows.
// Needs e2e/.tmp/big-1m.csv (npm run test:e2e:big makes it). Seeded: every run gives the same files.
// Run: node scripts/gen-related.mjs

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const SOURCE = "e2e/.tmp/big-1m.csv";
const OUT = "e2e/.tmp/related";
const CUSTOMERS = 2000;
const PRODUCTS_PER_SUB_CATEGORY = 4;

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
const rand = rng(20261216);
const pickOne = (items) => items[Math.floor(rand() * items.length)];

const REGIONS = [
  ["Banjul", "Awa Jallow", "Banjul City", 9_000_000],
  ["Kanifing", "Lamin Ceesay", "Kanifing Municipal", 16_000_000],
  ["West Coast", "Fatou Sanneh", "Western Division", 15_000_000],
  ["North Bank", "Ebrima Touray", "North Bank Division", 7_000_000],
  ["Lower River", "Isatou Njie", "Lower River Division", 5_000_000],
  ["Central River", "Modou Bah", "Central River Division", 6_000_000],
  ["Upper River", "Mariama Darboe", "Upper River Division", 4_500_000],
];
const CITIES = {
  Banjul: ["Banjul"],
  Kanifing: ["Serrekunda", "Bakau", "Kanifing"],
  "West Coast": ["Brikama", "Sukuta", "Gunjur"],
  "North Bank": ["Farafenni", "Kerewan", "Barra"],
  "Lower River": ["Soma", "Mansa Konko"],
  "Central River": ["Janjanbureh", "Bansang", "Kuntaur"],
  "Upper River": ["Basse", "Fatoto"],
};
const FIRST = ["Awa", "Lamin", "Fatou", "Ebrima", "Isatou", "Modou", "Mariama", "Ousman", "Binta", "Alieu", "Haddy", "Musa"];
const LAST = ["Jallow", "Ceesay", "Sanneh", "Touray", "Njie", "Bah", "Darboe", "Camara", "Jobe", "Sowe", "Manneh", "Sarr"];
const MODELS = ["Classic", "Pro", "Plus", "Basic"];

const lines = readFileSync(SOURCE, "utf8").trimEnd().split("\n");
const header = lines[0].split(",");
const col = (name) => header.indexOf(name);
const at = {
  id: col("Order ID"),
  date: col("Order Date"),
  region: col("Region"),
  segment: col("Segment"),
  category: col("Category"),
  subCategory: col("Sub-Category"),
  sales: col("Sales"),
  profit: col("Profit"),
  quantity: col("Quantity"),
};

// Products: a few per sub-category, priced from that sub-category's average unit price
const unitPrices = new Map();
for (let i = 1; i < lines.length; i++) {
  const row = lines[i].split(",");
  const key = `${row[at.category]},${row[at.subCategory]}`;
  const total = unitPrices.get(key) ?? { sales: 0, quantity: 0 };
  total.sales += Number(row[at.sales]);
  total.quantity += Number(row[at.quantity]);
  unitPrices.set(key, total);
}
const products = [];
const productsBySubCategory = new Map();
for (const [key, total] of [...unitPrices].sort()) {
  const [category, subCategory] = key.split(",");
  const ids = [];
  for (let m = 0; m < PRODUCTS_PER_SUB_CATEGORY; m++) {
    const id = `P-${String(products.length + 1).padStart(3, "0")}`;
    const price = (total.sales / total.quantity) * (0.7 + 0.2 * m);
    products.push([id, `${subCategory} ${MODELS[m]}`, subCategory, category, price.toFixed(2)]);
    ids.push(id);
  }
  productsBySubCategory.set(subCategory, ids);
}

// Customers: each has one segment and one city, so orders pick a customer of the row's segment
// and region and the lookup never contradicts the order
const customers = [];
const customersBy = new Map(); // "segment|region" -> ids
const segments = [...new Set(lines.slice(1).map((l) => l.split(",")[at.segment]))].sort();
for (let i = 0; i < CUSTOMERS; i++) {
  const id = `C-${String(i + 1).padStart(4, "0")}`;
  const segment = segments[i % segments.length];
  const [region] = REGIONS[Math.floor(i / segments.length) % REGIONS.length];
  const city = pickOne(CITIES[region]);
  customers.push([id, `${pickOne(FIRST)} ${pickOne(LAST)}`, segment, city, region]);
  const key = `${segment}|${region}`;
  customersBy.set(key, [...(customersBy.get(key) ?? []), id]);
}

const orders = ["Order ID,Order Date,Customer ID,Product ID,Region,Quantity,Sales,Profit"];
for (let i = 1; i < lines.length; i++) {
  const row = lines[i].split(",");
  const customer = pickOne(customersBy.get(`${row[at.segment]}|${row[at.region]}`));
  const product = pickOne(productsBySubCategory.get(row[at.subCategory]));
  orders.push(
    [row[at.id], row[at.date], customer, product, row[at.region], row[at.quantity], row[at.sales], row[at.profit]].join(","),
  );
}

const csv = (head, rows) => [head, ...rows.map((r) => r.join(","))].join("\n") + "\n";
mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/orders.csv`, orders.join("\n") + "\n");
writeFileSync(`${OUT}/customers.csv`, csv("Customer ID,Customer Name,Segment,City,Home Region", customers));
writeFileSync(`${OUT}/products.csv`, csv("Product ID,Product Name,Sub-Category,Category,List Price", products));
writeFileSync(`${OUT}/regions.csv`, csv("Region,Manager,Division,Sales Target", REGIONS));
console.log(`Wrote ${orders.length - 1} orders, ${customers.length} customers, ${products.length} products, ${REGIONS.length} regions to ${OUT}`);
