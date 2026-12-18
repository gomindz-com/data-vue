"use client";

// Tableau's Layout pane box settings: inner and outer padding, border, background, corner radius

import { useWorkspace } from "@/store/useWorkspace";
import type { Zone, ZoneBorder } from "@/lib/dashboard/zones";
import { useLayout } from "../layoutContext";
import { ColorField, NumberField } from "./fields";

const DEFAULT_BORDER: ZoneBorder = { style: "solid", width: 1, color: "#9ca3af" };

export default function BoxFields({ zone }: { zone: Zone }) {
  const { dashboardId } = useLayout();
  const editZone = useWorkspace((s) => s.editZone);
  const border = zone.border ?? DEFAULT_BORDER;

  return (
    <div className="grid gap-3">
      <section className="grid grid-cols-2 gap-1.5">
        <NumberField
          label="Inner padding"
          value={zone.padding.inner}
          onCommit={(inner) =>
            editZone(dashboardId, zone.id, { padding: { ...zone.padding, inner } })
          }
        />
        <NumberField
          label="Outer padding"
          value={zone.padding.outer}
          onCommit={(outer) =>
            editZone(dashboardId, zone.id, { padding: { ...zone.padding, outer } })
          }
        />
      </section>

      <section className="grid gap-1.5">
        <label className="flex items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">Border</span>
          <select
            aria-label="Border style"
            value={zone.border?.style ?? "none"}
            onChange={(e) => {
              const style = e.target.value;
              if (style === "none") editZone(dashboardId, zone.id, { border: undefined });
              if (style === "solid" || style === "dashed") {
                editZone(dashboardId, zone.id, { border: { ...border, style } });
              }
            }}
            className="h-7 rounded-md border bg-background px-1 text-xs"
          >
            <option value="none">None</option>
            <option value="solid">Solid</option>
            <option value="dashed">Dashed</option>
          </select>
        </label>
        {zone.border && (
          <div className="grid grid-cols-2 items-end gap-1.5">
            <NumberField
              label="Border width"
              value={border.width}
              min={1}
              onCommit={(width) => editZone(dashboardId, zone.id, { border: { ...border, width } })}
            />
            <ColorField
              label="Border colour"
              value={border.color}
              onCommit={(color) => editZone(dashboardId, zone.id, { border: { ...border, color } })}
            />
          </div>
        )}
      </section>

      <section className="flex items-center gap-2">
        <div className="flex-1">
          <ColorField
            label="Background"
            value={zone.background ?? "#ffffff"}
            onCommit={(background) => editZone(dashboardId, zone.id, { background })}
          />
        </div>
        {zone.background && (
          <button
            type="button"
            className="text-xs text-muted-foreground underline"
            onClick={() => editZone(dashboardId, zone.id, { background: undefined })}
          >
            None
          </button>
        )}
      </section>

      <NumberField
        label="Corner radius"
        value={zone.cornerRadius ?? 0}
        onCommit={(cornerRadius) => editZone(dashboardId, zone.id, { cornerRadius })}
      />
    </div>
  );
}
