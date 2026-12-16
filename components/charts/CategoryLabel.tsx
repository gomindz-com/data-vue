// A vertical bar's category under the axis: flat, wrapped onto two lines, or rotated 40°,
// as the shared label layout decides.

import { wrapTwo, type CategoryAxis } from "@/lib/charts/format";
import { axisText } from "./parts";

export default function CategoryLabel({
  x,
  y,
  text,
  fullText,
  mode,
}: {
  x: number; // centre of the category's slot
  y: number; // top of the label area (the bottom of the plot)
  text: string;
  fullText: string; // shown on hover when the label is cut short
  mode: CategoryAxis["mode"];
}) {
  const rotate = mode === "rotate";
  let transform = `translate(${x},${y + 18})`;
  if (rotate) transform = `translate(${x},${y + 10}) rotate(-40)`;

  let lines = [text];
  if (mode === "wrap") lines = wrapTwo(text);

  return (
    <text
      {...axisText}
      fill="var(--chart-ink)"
      transform={transform}
      textAnchor={rotate ? "end" : "middle"}
      dominantBaseline={rotate ? "middle" : "auto"}
    >
      <title>{fullText}</title>
      {lines.map((line, k) => (
        <tspan key={k} x={0} dy={k === 0 ? 0 : 14}>
          {line}
        </tspan>
      ))}
    </text>
  );
}
