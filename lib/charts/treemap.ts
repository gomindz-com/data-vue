// Squarified treemap layout (Bruls, Huizing & van Wijk): rectangles sized by value, kept as
// close to square as the space allows so their areas can be compared.

export type TreemapItem = { name: string; value: number };
export type TreemapRect = TreemapItem & { x: number; y: number; w: number; h: number };

// The worst (most stretched) aspect ratio in a row laid along a side of this length
function worstRatio(areas: number[], side: number): number {
  const sum = areas.reduce((a, b) => a + b, 0);
  const largest = Math.max(...areas);
  const smallest = Math.min(...areas);
  return Math.max((side * side * largest) / (sum * sum), (sum * sum) / (side * side * smallest));
}

// items: positive values, any order. Returns one rectangle per item, largest first.
export function squarify(items: TreemapItem[], width: number, height: number): TreemapRect[] {
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0) return [];
  const scale = (width * height) / total; // px² per unit of value

  const out: TreemapRect[] = [];
  let x = 0;
  let y = 0;
  let w = width;
  let h = height;
  let row: TreemapItem[] = [];

  // Lay the row along the shorter side, then shrink the free space past it
  function placeRow() {
    const areas = row.map((item) => item.value * scale);
    const sum = areas.reduce((a, b) => a + b, 0);
    if (w >= h) {
      const rowWidth = sum / h;
      let top = y;
      row.forEach((item, i) => {
        const itemHeight = areas[i] / rowWidth;
        out.push({ ...item, x, y: top, w: rowWidth, h: itemHeight });
        top += itemHeight;
      });
      x += rowWidth;
      w -= rowWidth;
    } else {
      const rowHeight = sum / w;
      let left = x;
      row.forEach((item, i) => {
        const itemWidth = areas[i] / rowHeight;
        out.push({ ...item, x: left, y, w: itemWidth, h: rowHeight });
        left += itemWidth;
      });
      y += rowHeight;
      h -= rowHeight;
    }
    row = [];
  }

  for (const item of sorted) {
    const side = Math.min(w, h);
    const current = row.map((r) => r.value * scale);
    const withItem = [...current, item.value * scale];
    if (row.length === 0 || worstRatio(withItem, side) <= worstRatio(current, side)) {
      row.push(item);
    } else {
      placeRow();
      row.push(item);
    }
  }
  if (row.length > 0) placeRow();
  return out;
}
