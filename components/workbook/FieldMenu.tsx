"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconChevronDown } from "@tabler/icons-react";
import { toast } from "sonner";
import FieldTypeIcon from "@/components/data/FieldTypeIcon";
import { useWorkspace } from "@/store/useWorkspace";
import type { FieldRef } from "@/lib/dataSource";
import type { Field, FieldType } from "@/lib/types";

const TYPES: { value: FieldType; label: string }[] = [
  { value: "number", label: "Number" },
  { value: "text", label: "Text" },
  { value: "date", label: "Date" },
  { value: "boolean", label: "Boolean" },
];

// variant "full": icon, name and chevron; "icon": just the type icon and chevron (grid headers)
export default function FieldMenu({
  field,
  fieldRef,
  variant = "full",
  onFormat,
}: {
  field: Field;
  fieldRef: FieldRef; // the table and column it changes
  variant?: "full" | "icon";
  onFormat?: () => void; // given where the field can have a format: adds "Format…"
}) {
  const updateField = useWorkspace((s) => s.updateField);

  async function changeField(patch: Partial<Pick<Field, "type" | "role">>) {
    try {
      await updateField(fieldRef, patch);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not change ${field.name}`);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${field.name}: change type, role or format`}
        className={
          variant === "icon"
            ? "flex w-full items-center gap-1 rounded px-1 py-0.5 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 aria-expanded:bg-muted"
            : "flex w-full items-center gap-1.5 px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted aria-expanded:bg-muted"
        }
      >
        <FieldTypeIcon field={field} />
        {variant === "full" && <span className="font-medium">{field.name}</span>}
        <IconChevronDown className="ml-auto size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Data type</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={field.type}
            onValueChange={(v) => changeField({ type: v as FieldType })}
          >
            {TYPES.map((t) => (
              <DropdownMenuRadioItem key={t.value} value={t.value} closeOnClick>
                {t.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          <DropdownMenuLabel>Use as</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={field.role}
            onValueChange={(v) => changeField({ role: v as Field["role"] })}
          >
            <DropdownMenuRadioItem value="dimension" closeOnClick>
              Dimension
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="measure" closeOnClick>
              Measure
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>

        {onFormat && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onFormat}>Format…</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
