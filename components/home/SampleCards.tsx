"use client";

import { Badge } from "@/components/ui/badge";
import { SAMPLES } from "@/lib/samples";
import { useImportFile } from "@/lib/useImportFile";
import { cn } from "@/lib/utils";
import SampleThumbnail from "./SampleThumbnail";

export default function SampleCards() {
  const { importSample, loading } = useImportFile();

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {SAMPLES.map((s) => (
        <button
          key={s.file}
          type="button"
          disabled={loading}
          onClick={() => importSample(s.file)}
          className={cn(
            "group overflow-hidden rounded-xl border bg-card text-left transition outline-none",
            "hover:border-brand/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50",
            loading && "opacity-60"
          )}
        >
          <div className="aspect-[16/8] border-b bg-muted/50 px-6 py-5 transition-colors group-hover:bg-brand/5">
            <SampleThumbnail kind={s.kind} />
          </div>
          <div className="space-y-1 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{s.title}</span>
              <Badge variant="outline">
                {s.file.split(".").pop()?.toUpperCase()}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">{s.description}</p>
          </div>
        </button>
      ))}
    </div>
  );
}
