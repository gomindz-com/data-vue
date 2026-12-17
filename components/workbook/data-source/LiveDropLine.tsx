import type { Ref } from "react";

type Props = { lineRef: Ref<SVGPathElement>; dotRef: Ref<SVGCircleElement> };

// The drag line while dragging. useDropTarget draws it straight into these elements each frame,
// so following the pointer doesn't re-render the canvas.
export default function LiveDropLine({ lineRef, dotRef }: Props) {
  return (
    <svg className="pointer-events-none absolute inset-0 size-full overflow-visible">
      <path
        ref={lineRef}
        fill="none"
        strokeWidth={2}
        strokeDasharray="5 4"
        className="stroke-brand"
        style={{ display: "none" }}
      />
      <circle ref={dotRef} r={4} className="fill-brand" style={{ display: "none" }} />
    </svg>
  );
}
