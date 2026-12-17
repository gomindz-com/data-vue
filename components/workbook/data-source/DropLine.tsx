import type { DropTarget } from "./useDropTarget";

// The line from the table a drop will connect to, following the pointer while dragging
export default function DropLine({ target }: { target: DropTarget }) {
  const { from, to } = target;
  const bend = Math.max(Math.abs(to.x - from.x) / 2, 24);
  return (
    <svg className="pointer-events-none absolute inset-0 size-full overflow-visible">
      <path
        d={`M ${from.x} ${from.y} C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`}
        fill="none"
        strokeWidth={2}
        strokeDasharray="5 4"
        className="stroke-dimension"
      />
      <circle cx={to.x} cy={to.y} r={4} className="fill-dimension" />
    </svg>
  );
}
