import type { ImportStage } from "@/lib/useImportFile";

export type Step = { stage: ImportStage; label: string; weight: number; expectSeconds: number };

// One segment per step, sized by how long it usually takes. The live segment eases toward
// 92% over the expected time (transform only, so no layout work per frame) and never claims done: only the next step fills it.
export default function ProgressBar({ steps, current }: { steps: Step[]; current: number }) {
  return (
    <div className="flex h-2.5 gap-1" aria-hidden>
      {steps.map((step, i) => (
        <div
          key={step.stage}
          className="relative overflow-hidden rounded-full bg-muted"
          style={{ flexGrow: step.weight, flexBasis: 0 }}
        >
          {i < current && <div className="absolute inset-0 bg-brand" />}
          {i === current && (
            <div
              className="absolute inset-0 origin-left overflow-hidden rounded-full bg-brand motion-reduce:[animation:none!important] motion-reduce:scale-x-50"
              style={{
                animation: `progress-creep ${step.expectSeconds}s cubic-bezier(0.1, 0.6, 0.2, 1) forwards`,
              }}
            >
              <div
                className="absolute inset-0 bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.45),transparent)]"
                style={{ animation: "progress-shimmer 1.2s linear infinite" }}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
