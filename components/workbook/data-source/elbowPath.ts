// Tableau's relationship line: straight out of the parent, a rounded turn onto a vertical trunk
// shared by its children, a rounded turn back, straight into the child. The commands stay the
// same for a straight line (zero radius), so a moving line can animate between the two.
const TRUNK = 24;
const RADIUS = 10;

export function elbowPath(x1: number, y1: number, x2: number, y2: number): string {
  const trunk = x1 + Math.min(TRUNK, Math.max((x2 - x1) / 2, 0));
  const radius = Math.min(RADIUS, Math.abs(y2 - y1) / 2, Math.abs(trunk - x1));
  const direction = y2 >= y1 ? 1 : -1;
  return [
    `M ${x1} ${y1}`,
    `H ${trunk - radius}`,
    `Q ${trunk} ${y1} ${trunk} ${y1 + direction * radius}`,
    `V ${y2 - direction * radius}`,
    `Q ${trunk} ${y2} ${trunk + radius} ${y2}`,
    `H ${x2}`,
  ].join(" ");
}
