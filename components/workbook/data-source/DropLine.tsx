import { elbowPath } from "./elbowPath";
import type { DropTarget } from "./useDropTarget";

// The line from the table a drop will connect to, following the pointer while dragging. Over the
// card itself there's no line, only the card's highlight.
export default function DropLine({ target }: { target: DropTarget }) {
  const { from, to } = target;
  if (to.x <= from.x) return null;
  return (
    <svg className="pointer-events-none absolute inset-0 size-full overflow-visible">
      <path
        d={elbowPath(from.x, from.y, to.x, to.y)}
        fill="none"
        strokeWidth={2}
        strokeDasharray="5 4"
        className="stroke-brand"
      />
      <circle cx={to.x} cy={to.y} r={4} className="fill-brand" />
    </svg>
  );
}
