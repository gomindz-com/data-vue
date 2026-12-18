// Tableau's dashboard model: a tree of zones. Containers (horizontal, vertical) lay their tiled
// children out by weight, a share of the container; floating zones sit at px positions on top.

// The version-1 dashboard shape, kept only so fromRows can convert old saves
export type OldDashboardRow = {
  id: string;
  height: number; // px
  tiles: { sheetId: string; width: number }[]; // widths sum to 1
};

export type DashboardSize =
  | { mode: "fixed"; width: number; height: number }
  | { mode: "range"; min: [number, number]; max: [number, number] }
  | { mode: "automatic" };

export type ZoneKind = "horizontal" | "vertical" | "worksheet" | "text" | "image" | "blank";

export type Zone = {
  id: string;
  kind: ZoneKind;
  floating: boolean;
  x: number; // px, floating zones only
  y: number;
  width: number;
  height: number;
  weight: number; // tiled: share of the parent container; siblings sum to 1
  padding: { inner: number; outer: number };
  border?: { style: "solid" | "dashed"; width: number; color: string };
  background?: string;
  cornerRadius?: number;
  showTitle: boolean;
  children?: Zone[]; // containers only
  kept?: boolean; // a container the user added: it stays when empty and is never merged away
  ref?: string; // worksheet: sheet id
  text?: string;
  textStyle?: { size: number; bold: boolean };
  image?: { src: string; fit: ImageFit };
};

export type ImageFit = "fit" | "fill" | "center";

// What the zone menu, the Layout pane and the text and image editors may change
export type ZonePatch = Partial<
  Pick<
    Zone,
    "showTitle" | "text" | "textStyle" | "image" | "padding" | "border" | "background" | "cornerRadius"
  >
>;

export type ZoneBorder = NonNullable<Zone["border"]>;

export type ZoneRect = { x: number; y: number; width: number; height: number };

// How a new item lands: tiled at a target (null: the end of the layout), or floating at a point
export type Placement =
  | { kind: "tiled"; target: ZoneTarget | null }
  | { kind: "floating"; x: number; y: number };

export type ZoneSide = "left" | "right" | "top" | "bottom";

// Where a zone lands: inside a container at an index, or on one side of a zone
export type ZoneTarget =
  | { kind: "into"; containerId: string; index: number }
  | { kind: "beside"; zoneId: string; side: ZoneSide };

let zoneCount = 0;

export function newZoneId(): string {
  zoneCount += 1;
  return `zone-${zoneCount}`;
}

// After a restore: move the counter past every zone id the workbook already holds
export function continueZoneIdsAfter(roots: Zone[]) {
  const visit = (zone: Zone) => {
    const n = Number(zone.id.slice(zone.id.lastIndexOf("-") + 1));
    if (Number.isInteger(n)) zoneCount = Math.max(zoneCount, n);
    for (const child of zone.children ?? []) visit(child);
  };
  for (const root of roots) visit(root);
}

export function makeZone(kind: ZoneKind, extra: Partial<Zone> = {}): Zone {
  const zone: Zone = {
    id: newZoneId(),
    kind,
    floating: false,
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    weight: 1,
    padding: { inner: 0, outer: 4 },
    showTitle: kind === "worksheet",
  };
  if (kind === "horizontal" || kind === "vertical") zone.children = [];
  return { ...zone, ...extra };
}

export function isContainer(zone: Zone): boolean {
  return zone.kind === "horizontal" || zone.kind === "vertical";
}

// Old dashboards: each row becomes a horizontal container in one vertical root. Row heights (px)
// and tile widths become weights, so the layout keeps its proportions.
export function fromRows(rows: OldDashboardRow[]): Zone {
  const children = rows.map((row) => {
    const tiles = row.tiles.map((tile) =>
      makeZone("worksheet", { ref: tile.sheetId, weight: tile.width }),
    );
    return makeZone("horizontal", { weight: row.height, children: tiles });
  });
  return normalize(makeZone("vertical", { children }));
}

export function sheetIdsInZone(zone: Zone): string[] {
  const ids: string[] = [];
  if (zone.kind === "worksheet" && zone.ref) ids.push(zone.ref);
  for (const child of zone.children ?? []) ids.push(...sheetIdsInZone(child));
  return ids;
}

export function findZone(root: Zone, id: string): Zone | null {
  if (root.id === id) return root;
  for (const child of root.children ?? []) {
    const found = findZone(child, id);
    if (found) return found;
  }
  return null;
}

function parentOf(root: Zone, id: string): Zone | null {
  for (const child of root.children ?? []) {
    if (child.id === id) return root;
    const found = parentOf(child, id);
    if (found) return found;
  }
  return null;
}

// A copy of the tree with one zone replaced by change(zone)
function updateZone(root: Zone, id: string, change: (zone: Zone) => Zone): Zone {
  if (root.id === id) return change(root);
  if (!root.children) return root;
  return { ...root, children: root.children.map((child) => updateZone(child, id, change)) };
}

// Tidies a tree after an edit: empty containers go, a container with one tiled child gives its
// place to that child, a container inside one of the same direction merges into it, and each
// container's tiled weights sum to 1 again. The root and containers the user added (kept) stay.
export function normalize(zone: Zone): Zone {
  if (!zone.children) return zone;
  const kept: Zone[] = [];
  for (const child of zone.children) {
    let next = normalize(child);
    const nested = next.children ?? [];
    const tidy = isContainer(next) && !next.kept;
    if (tidy && nested.length === 0) continue;
    if (tidy && !next.floating && nested.length === 1) {
      next = { ...nested[0], weight: next.weight };
    }
    if (!next.floating && !next.kept && next.kind === zone.kind && next.children) {
      for (const grandchild of next.children) {
        kept.push({ ...grandchild, weight: grandchild.weight * next.weight });
      }
      continue;
    }
    kept.push(next);
  }

  let total = 0;
  for (const child of kept) {
    if (!child.floating) total += child.weight;
  }
  const children = kept.map((child) => {
    if (child.floating || total <= 0) return child;
    return { ...child, weight: child.weight / total };
  });
  return { ...zone, children };
}

// Puts a zone in place without tidying, so ids the target names still exist mid-move
function insertRaw(root: Zone, zone: Zone, target: ZoneTarget): Zone {
  if (target.kind === "into") {
    return updateZone(root, target.containerId, (container) => {
      const children = [...(container.children ?? [])];
      if (zone.floating) return { ...container, children: [...children, zone] };
      // The newcomer takes an equal share; the others shrink in proportion
      const tiledCount = children.filter((child) => !child.floating).length;
      const share = 1 / (tiledCount + 1);
      const shrunk = children.map((child) => {
        if (child.floating) return child;
        return { ...child, weight: child.weight * (1 - share) };
      });
      shrunk.splice(target.index, 0, { ...zone, weight: share });
      return { ...container, children: shrunk };
    });
  }

  let axis: ZoneKind = "vertical";
  if (target.side === "left" || target.side === "right") axis = "horizontal";
  const after = target.side === "right" || target.side === "bottom";

  // Beside the whole layout: the root turns to the drop's direction, its old tiled content
  // wrapped in one container, and the newcomer takes a share on that side
  if (target.zoneId === root.id) {
    const tiled = (root.children ?? []).filter((child) => !child.floating);
    const floating = (root.children ?? []).filter((child) => child.floating);
    let content = tiled;
    if (root.kind !== axis) content = [makeZone(root.kind, { children: tiled })];
    const share = 1 / (content.length + 1);
    const shrunk = content.map((child) => ({ ...child, weight: child.weight * (1 - share) }));
    const newcomer = { ...zone, weight: share };
    let ordered = [newcomer, ...shrunk];
    if (after) ordered = [...shrunk, newcomer];
    return { ...root, kind: axis, children: [...ordered, ...floating] };
  }

  const beside = findZone(root, target.zoneId);
  const parent = parentOf(root, target.zoneId);
  if (!beside || !parent || beside.floating) return root;

  // Same direction as the parent: split the zone's share in two, as Tableau does
  if (parent.kind === axis) {
    return updateZone(root, parent.id, (container) => {
      const children = [...(container.children ?? [])];
      const index = children.findIndex((child) => child.id === beside.id);
      const half = beside.weight / 2;
      children[index] = { ...beside, weight: half };
      let at = index;
      if (after) at = index + 1;
      children.splice(at, 0, { ...zone, weight: half });
      return { ...container, children };
    });
  }
  // Across the parent's direction: wrap the zone and the newcomer in a new container
  return updateZone(root, beside.id, (old) => {
    let pair = [
      { ...zone, weight: 0.5 },
      { ...old, weight: 0.5 },
    ];
    if (after) pair = [pair[1], pair[0]];
    return makeZone(axis, { weight: old.weight, children: pair });
  });
}

export function insertZone(root: Zone, zone: Zone, target: ZoneTarget): Zone {
  return normalize(insertRaw(root, zone, target));
}

function without(zone: Zone, id: string): Zone {
  if (!zone.children) return zone;
  const children = zone.children.filter((child) => child.id !== id);
  return { ...zone, children: children.map((child) => without(child, id)) };
}

// Default size of a new floating item, as in Tableau: text is a short strip
export function floatingSize(kind: ZoneKind): { width: number; height: number } {
  if (kind === "text") return { width: 300, height: 60 };
  return { width: 400, height: 300 };
}

export function placeZone(root: Zone, zone: Zone, placement: Placement): Zone {
  if (placement.kind === "floating") {
    const size = floatingSize(zone.kind);
    const floating = { ...zone, floating: true, x: placement.x, y: placement.y, ...size };
    return insertZone(root, floating, { kind: "into", containerId: root.id, index: 0 });
  }
  let target = placement.target;
  if (!target) target = { kind: "into", containerId: root.id, index: root.children?.length ?? 0 };
  return insertZone(root, { ...zone, floating: false }, target);
}

// Tiled to floating at the rect it was drawn at, or floating back to the end of the layout
export function setFloating(root: Zone, id: string, floating: boolean, rect: ZoneRect): Zone {
  const zone = findZone(root, id);
  if (!zone || zone.id === root.id || zone.floating === floating) return root;
  const rest = without(root, id);
  if (floating) {
    const moved = { ...zone, ...rect, floating: true };
    return normalize({ ...rest, children: [...(rest.children ?? []), moved] });
  }
  const tiled = { ...zone, floating: false };
  const end = { kind: "into" as const, containerId: root.id, index: rest.children?.length ?? 0 };
  return normalize(insertRaw(rest, tiled, end));
}

export type FloatingMove = "front" | "forward" | "backward" | "back";

// Floating items draw in the root's child order, last on top. A move shifts one floating item
// among the other floating items only; tiled children keep their places.
export function reorderFloating(root: Zone, id: string, move: FloatingMove): Zone {
  const children = root.children ?? [];
  const floatingIds = children.filter((child) => child.floating).map((child) => child.id);
  const from = floatingIds.indexOf(id);
  if (from === -1) return root;

  const last = floatingIds.length - 1;
  let to = from;
  if (move === "front") to = last;
  if (move === "forward") to = Math.min(from + 1, last);
  if (move === "backward") to = Math.max(from - 1, 0);
  if (move === "back") to = 0;
  if (to === from) return root;

  const order = floatingIds.filter((floatingId) => floatingId !== id);
  order.splice(to, 0, id);
  const byId = new Map(children.map((child) => [child.id, child]));
  let next = 0;
  const reordered = children.map((child) => {
    if (!child.floating) return child;
    const placed = byId.get(order[next]) as Zone;
    next += 1;
    return placed;
  });
  return { ...root, children: reordered };
}

export function setRect(root: Zone, id: string, rect: ZoneRect): Zone {
  return updateZone(root, id, (zone) => ({ ...zone, ...rect }));
}

export function editZone(root: Zone, id: string, patch: ZonePatch): Zone {
  return updateZone(root, id, (zone) => ({ ...zone, ...patch }));
}

// Every zone showing the sheet goes, as when the sheet is deleted
export function withoutSheet(root: Zone, sheetId: string): Zone {
  const strip = (zone: Zone): Zone => {
    if (!zone.children) return zone;
    const children = zone.children.filter((child) => child.ref !== sheetId);
    return { ...zone, children: children.map(strip) };
  };
  return normalize(strip(root));
}

// A container's tiled children get new weights (one per tiled child, in order)
export function resizeChildren(root: Zone, containerId: string, weights: number[]): Zone {
  const container = findZone(root, containerId);
  const tiled = (container?.children ?? []).filter((child) => !child.floating);
  if (tiled.length !== weights.length) return root;
  for (const weight of weights) {
    if (!(weight > 0)) return root;
  }
  return normalize(
    updateZone(root, containerId, (zone) => {
      let next = 0;
      const children = (zone.children ?? []).map((child) => {
        if (child.floating) return child;
        const weight = weights[next];
        next += 1;
        return { ...child, weight };
      });
      return { ...zone, children };
    }),
  );
}

// The removed zone's share goes to its siblings in proportion
export function removeZone(root: Zone, id: string): Zone {
  if (root.id === id) return root;
  return normalize(without(root, id));
}

export function moveZone(root: Zone, id: string, target: ZoneTarget): Zone {
  const zone = findZone(root, id);
  if (!zone || zone.id === root.id) return root;
  // A zone can't land beside or inside itself
  const targetId = target.kind === "into" ? target.containerId : target.zoneId;
  if (findZone(zone, targetId)) return root;
  return normalize(insertRaw(without(root, id), zone, target));
}
