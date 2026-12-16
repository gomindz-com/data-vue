"use client";

// The pill's dropdown: an aggregation for measures, a date part or value for dates

import { IconChevronDown } from "@tabler/icons-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Option = { value: string; label: string };
export type Menu = {
  title: string;
  groups: { label: string; options: Option[] }[];
  value: string;
  onChange: (value: string) => void;
};

export const AGGS: Option[] = [
  { value: "sum", label: "Sum" },
  { value: "avg", label: "Average" },
  { value: "count", label: "Count" },
];

// Tableau's two date lists. Year is the same either way, so it's listed once.
export const DATE_PARTS: Option[] = [
  { value: "year", label: "Year" },
  { value: "quarter-part", label: "Quarter" },
  { value: "month-part", label: "Month" },
  { value: "day-part", label: "Day" },
];
export const DATE_VALUES: Option[] = [
  { value: "quarter", label: "Quarter" },
  { value: "month", label: "Month" },
  { value: "day", label: "Day" },
];

export default function PillMenu({
  menu,
  label,
  triggerClassName,
  children,
}: {
  menu: Menu;
  label: string;
  triggerClassName: string;
  children: React.ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={triggerClassName}
        aria-label={`${label}: ${menu.title.toLowerCase()}`}
      >
        {children}
        <IconChevronDown className="size-3.5 opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44">
        {menu.groups.map((group) => (
          <DropdownMenuGroup key={group.label}>
            <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={menu.value}
              onValueChange={(v) => menu.onChange(String(v))}
            >
              {group.options.map((o) => (
                <DropdownMenuRadioItem key={o.value} value={o.value} closeOnClick>
                  {o.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
