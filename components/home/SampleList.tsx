import { IconArrowRight } from "@tabler/icons-react";
import { SAMPLES } from "@/lib/samples";
import SampleThumbnail from "./SampleThumbnail";

type Props = { onPick: (fileName: string) => void; disabled: boolean };

export default function SampleList({ onPick, disabled }: Props) {
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold tracking-tight">
          Samples
        </h2>
        <span className="text-xs text-muted-foreground">Opens in one click</span>
      </div>

      <ul className="space-y-2">
        {SAMPLES.map((s) => (
          <li key={s.file}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(s.file)}
              className="group flex w-full items-center gap-4 rounded-xl border bg-card p-3 text-left transition outline-none hover:border-brand/50 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
            >
              <span className="h-14 w-20 shrink-0 rounded-lg bg-muted/60 px-2 py-1.5 transition-colors group-hover:bg-brand/5">
                <SampleThumbnail kind={s.kind} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">{s.title}</span>
                  <span className="font-mono text-[10px] text-muted-foreground uppercase">
                    {s.file.split(".").pop()}
                  </span>
                </span>
                <span className="line-clamp-2 text-xs text-muted-foreground">{s.description}</span>
              </span>
              <IconArrowRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-brand" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
