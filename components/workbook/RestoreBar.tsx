import type { ImportStage } from "@/lib/useImportFile";

// How far along each step leaves the bar; the width eases between them so it never sits still
const REACHED: Record<ImportStage, number> = {
  fetching: 0,
  starting: 30,
  reading: 75,
  opening: 100,
};

// A refresh brings the workbook back quietly: just a bar, no file details or steps
export default function RestoreBar({ stage }: { stage: ImportStage }) {
  const percent = REACHED[stage];
  return (
    <div className="grid min-h-dvh place-items-center bg-background">
      <div
        role="progressbar"
        aria-label="Restoring your workbook"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-1 w-64 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-brand transition-[width] duration-[1500ms] ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
