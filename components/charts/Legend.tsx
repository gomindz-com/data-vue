// Legend for two or more series. Text stays in text colors; the swatch carries identity.

export default function Legend({
  title,
  names,
  colorOf,
}: {
  title: string;
  names: string[];
  colorOf: (name: string) => string;
}) {
  return (
    <div className="space-y-1.5 text-sm">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
        {names.map((n) => (
          <li key={n} className="flex items-center gap-1.5">
            <span className="size-2.5 shrink-0 rounded-sm" style={{ background: colorOf(n) }} />
            <span className="max-w-40 truncate">{n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
