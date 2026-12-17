"use client";

import { IconCheck, IconFileSpreadsheet, IconFileText, IconJson } from "@tabler/icons-react";
import type { ImportProgress } from "@/lib/useImportFile";
import { cn } from "@/lib/utils";
import LiveSeconds, { formatSeconds } from "./LiveSeconds";
import LoadingArt from "./LoadingArt";
import ProgressBar, { type Step } from "./ProgressBar";

const MB = 1024 * 1024;
// Above this, warn that reading takes a while so a long pause doesn't look like a hang
const LARGE_FILE = 20 * MB;

function formatSize(bytes: number) {
  if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const FILE_ICONS: Record<string, typeof IconJson> = { json: IconJson, csv: IconFileText };

export default function OpenProgress({ progress }: { progress: ImportProgress }) {
  const { stage, fileName, fileSize, stageStarts } = progress;

  // DuckDB reads CSV at very roughly 10 MB/s in the browser; the bar only uses this to pace itself
  const readSeconds = Math.min(60, Math.max(2, fileSize / (10 * MB)));
  const isSaved = progress.source === "saved";
  let readLabel = "Reading rows and detecting field types";
  if (isSaved) readLabel = "Loading the saved tables";
  const allSteps: Step[] = [
    { stage: "fetching", label: "Fetching sample", weight: 1, expectSeconds: 1 },
    { stage: "starting", label: "Starting the data engine", weight: 2, expectSeconds: 3 },
    {
      stage: "reading",
      label: readLabel,
      weight: 6,
      expectSeconds: readSeconds,
    },
    { stage: "opening", label: "Opening the workbook", weight: 1, expectSeconds: 2 },
  ];
  // Files picked from disk skip the fetch step
  const steps = progress.source === "sample" ? allSteps : allSteps.slice(1);
  const current = steps.findIndex((s) => s.stage === stage);

  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  const FileIcon = FILE_ICONS[extension] ?? IconFileSpreadsheet;

  // How much of the chart has risen: finished steps, plus most of the live one
  const fraction = stage === "opening" ? 1 : (current + 0.6) / steps.length;

  return (
    <div role="status" aria-live="polite" className="w-full max-w-lg space-y-8">
      <LoadingArt fraction={fraction} />

      <div className="flex items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
          <FileIcon className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold tracking-tight">{fileName}</p>
          {isSaved ? (
            <p className="text-xs text-muted-foreground">Saved in this browser</p>
          ) : (
            <p className="font-mono text-xs text-muted-foreground uppercase">
              {extension}
              {fileSize > 0 && ` · ${formatSize(fileSize)}`}
            </p>
          )}
        </div>
        <span className="font-mono text-sm text-muted-foreground tabular-nums">
          <LiveSeconds since={progress.startedAt} />
        </span>
      </div>

      <ProgressBar steps={steps} current={current} />

      <ol className="space-y-0.5">
        {steps.map((step, i) => {
          const started = stageStarts[step.stage];
          const next = steps[i + 1] ? stageStarts[steps[i + 1].stage] : undefined;
          const isDone = i < current;
          const isLive = i === current;
          let detail = "";
          if (isLive && step.stage === "reading" && fileSize > LARGE_FILE) {
            detail = "Large file: this can take a little while";
          }
          if (step.stage === "opening" && progress.rowCount !== undefined) {
            detail = `${progress.rowCount.toLocaleString()} rows · ${progress.fieldCount} fields`;
          }

          return (
            <li
              key={step.stage}
              className={cn(
                "flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors",
                isLive && "bg-brand/[0.07]",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border",
                  isDone && "border-brand bg-brand text-brand-foreground",
                  isLive && "border-brand",
                )}
              >
                {isDone && <IconCheck className="size-3" stroke={3} />}
                {isLive && <span className="size-2 rounded-full bg-brand" />}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block text-sm",
                    isLive && "font-medium",
                    !isDone && !isLive && "text-muted-foreground",
                  )}
                >
                  {step.label}
                </span>
                {detail && <span className="block text-xs text-muted-foreground">{detail}</span>}
              </span>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {isDone && started && next && formatSeconds(next - started)}
                {isLive && started && <LiveSeconds since={started} />}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
