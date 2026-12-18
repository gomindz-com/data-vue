"use client";

// An image object. The file is kept in the workbook as a data URL, so it's capped at 1 MB;
// a separate file store can lift that later.

import { useState } from "react";
import { IconPhoto } from "@tabler/icons-react";
import { useWorkspace } from "@/store/useWorkspace";
import type { ImageFit, Zone } from "@/lib/dashboard/zones";

const MAX_IMAGE_BYTES = 1024 * 1024;

const FIT_CLASS: Record<ImageFit, string> = {
  fit: "object-contain",
  fill: "object-cover",
  center: "object-none",
};

export default function ImageZone({ zone, dashboardId }: { zone: Zone; dashboardId: string }) {
  const editZone = useWorkspace((s) => s.editZone);
  const [error, setError] = useState<string | null>(null);

  function pick(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      const megabytes = (file.size / MAX_IMAGE_BYTES).toFixed(1);
      setError(`Images can be up to 1 MB; this one is ${megabytes} MB.`);
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      editZone(dashboardId, zone.id, { image: { src: reader.result, fit: "fit" } });
    };
    reader.readAsDataURL(file);
  }

  if (zone.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing for next/image to optimise
      <img src={zone.image.src} alt="" className={`size-full ${FIT_CLASS[zone.image.fit]}`} />
    );
  }

  return (
    <div className="grid h-full place-items-center p-2 text-center">
      <div className="grid justify-items-center gap-1">
        <label className="flex cursor-pointer items-center gap-1.5 rounded-md border bg-background px-2 py-1 text-sm hover:bg-muted">
          <IconPhoto className="size-4 text-brand" />
          Choose image
          <input
            type="file"
            accept="image/*"
            aria-label="Choose image"
            className="sr-only"
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </label>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    </div>
  );
}
