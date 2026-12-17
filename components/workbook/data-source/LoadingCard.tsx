import { IconLoader2 } from "@tabler/icons-react";
import DropLine from "./DropLine";
import type { DropTarget } from "./useDropTarget";

// A new table loading where it was dropped, still joined to the card it will hang from
export default function LoadingCard({ landing, name }: { landing: DropTarget; name: string }) {
  // Dropped on the card itself: it loads just to that card's right
  const { from, to } = landing;
  const at = to.x > from.x ? to : { x: from.x + 48, y: from.y };
  return (
    <>
      <DropLine target={{ ...landing, to: at }} />
      <div
        role="status"
        className="absolute flex h-12 w-[220px] -translate-y-1/2 items-center gap-2 rounded-lg border border-dashed border-brand bg-background px-3 text-sm shadow-sm animate-in fade-in-0 zoom-in-95"
        style={{ left: at.x, top: at.y }}
      >
        <IconLoader2 className="size-4 shrink-0 animate-spin text-brand" />
        <span className="truncate text-muted-foreground">Adding {name}…</span>
      </div>
    </>
  );
}
