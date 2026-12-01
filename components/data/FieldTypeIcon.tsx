import {
  IconAbc,
  IconCalendar,
  IconHash,
  IconToggleLeft,
} from "@tabler/icons-react";
import type { Field } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS = {
  text: IconAbc,
  number: IconHash,
  date: IconCalendar,
  boolean: IconToggleLeft,
} as const;

export default function FieldTypeIcon({
  field,
  className,
}: {
  field: Pick<Field, "type" | "role">;
  className?: string;
}) {
  const Icon = ICONS[field.type];
  return (
    <Icon
      aria-label={field.type}
      className={cn(
        "size-4 shrink-0",
        field.role === "measure" ? "text-measure" : "text-dimension",
        className
      )}
    />
  );
}
