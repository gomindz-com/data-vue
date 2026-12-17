import { IconLink, IconX } from "@tabler/icons-react";
import { DialogTitle } from "@/components/ui/dialog";

type Props = { title: string; isNew: boolean; onClose: () => void };

export default function RelationshipHeader({ title, isNew, onClose }: Props) {
  return (
    <header className="flex items-start gap-3 px-5 pt-5">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-dimension-muted text-dimension">
        <IconLink className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          {isNew ? "New relationship" : "Edit relationship"}
        </p>
        <DialogTitle className="truncate text-base leading-normal font-semibold">
          {title}
        </DialogTitle>
      </div>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="ml-auto grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <IconX className="size-4" />
      </button>
    </header>
  );
}
