// A chart that assembles itself while the file opens: bars rise left to right as steps finish.
// One transform transition per bar and nothing that loops, so it costs next to nothing to draw.
const HEIGHTS = [38, 55, 46, 66, 58, 74, 62, 84, 70, 90, 78, 100, 86, 94, 80, 96];

export default function LoadingArt({ fraction }: { fraction: number }) {
  const risen = Math.round(HEIGHTS.length * fraction);

  return (
    <div aria-hidden className="mx-auto flex h-28 w-full max-w-lg items-end gap-2 border-b">
      {HEIGHTS.map((height, i) => (
        <div
          key={i}
          className="flex-1 origin-bottom rounded-t-[3px] transition-[transform,background-color] duration-500 ease-out"
          style={{
            height: `${height}%`,
            transform: i < risen ? "scaleY(1)" : "scaleY(0.06)",
            backgroundColor: i < risen ? "var(--brand)" : "var(--muted)",
            transitionDelay: `${(i % 6) * 40}ms`,
          }}
        />
      ))}
    </div>
  );
}
