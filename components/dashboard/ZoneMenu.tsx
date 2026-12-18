"use client";

// A zone's menu, as Tableau's: Floating (and its order), Show title (sheets), image fit, Distribute contents
// evenly (containers), Remove from dashboard, and its layout container's own items.

import { IconDots } from "@tabler/icons-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useWorkspace } from "@/store/useWorkspace";
import { isContainer, type ImageFit, type Zone } from "@/lib/dashboard/zones";
import FloatingOrderMenu from "./FloatingOrderMenu";
import { useLayout } from "./layoutContext";
import { zoneRectInLayout } from "./layoutRect";

const FIT_NAME: Record<ImageFit, string> = { fit: "Fit image", fill: "Fill", center: "Center" };

function tiledCountOf(zone: Zone): number {
  return (zone.children ?? []).filter((child) => !child.floating).length;
}

export default function ZoneMenu({
  zone,
  parent,
  label,
}: {
  zone: Zone;
  parent: Zone | null; // the container it sits in; null for a floating zone
  label: string; // e.g. "Sheet 1", "Text"
}) {
  const { dashboardId, rootId } = useLayout();
  const setFloating = useWorkspace((s) => s.setFloating);
  const editZone = useWorkspace((s) => s.editZone);
  const resizeZones = useWorkspace((s) => s.resizeZones);
  const removeZone = useWorkspace((s) => s.removeZone);
  const tiledCount = tiledCountOf(zone);

  function toggleFloating(target: Zone) {
    const rect = zoneRectInLayout(target.id);
    if (!rect) return;
    setFloating(dashboardId, target.id, !target.floating, rect);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${label}: zone menu`}
        className="grid size-6 place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <IconDots className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuCheckboxItem
          checked={zone.floating}
          closeOnClick
          onClick={() => toggleFloating(zone)}
        >
          Floating
        </DropdownMenuCheckboxItem>
        {zone.floating && <FloatingOrderMenu zone={zone} />}
        {zone.kind === "worksheet" && (
          <DropdownMenuCheckboxItem
            checked={zone.showTitle}
            closeOnClick
            onClick={() => editZone(dashboardId, zone.id, { showTitle: !zone.showTitle })}
          >
            Show title
          </DropdownMenuCheckboxItem>
        )}
        {zone.kind === "image" && zone.image && (
          <DropdownMenuRadioGroup
            value={zone.image.fit}
            onValueChange={(fit: ImageFit) => {
              if (zone.image) editZone(dashboardId, zone.id, { image: { ...zone.image, fit } });
            }}
          >
            {(Object.keys(FIT_NAME) as ImageFit[]).map((fit) => (
              <DropdownMenuRadioItem key={fit} value={fit} closeOnClick>
                {FIT_NAME[fit]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        )}
        {isContainer(zone) && (
          <DropdownMenuItem
            disabled={tiledCount < 2}
            onClick={() => resizeZones(dashboardId, zone.id, Array(tiledCount).fill(1))}
          >
            Distribute contents evenly
          </DropdownMenuItem>
        )}
        {parent && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Layout container</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-56">
              <DropdownMenuItem
                disabled={tiledCountOf(parent) < 2}
                onClick={() =>
                  resizeZones(dashboardId, parent.id, Array(tiledCountOf(parent)).fill(1))
                }
              >
                Distribute contents evenly
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={parent.id === rootId}
                onClick={() => toggleFloating(parent)}
              >
                Float container
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                disabled={parent.id === rootId}
                onClick={() => removeZone(dashboardId, parent.id)}
              >
                Remove container
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => removeZone(dashboardId, zone.id)}>
          Remove from dashboard
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
