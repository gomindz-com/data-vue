"use client";

// The pill's dropdown: an aggregation for measures, a date part or value for dates, and
// Discrete or Continuous for either. Each section is its own radio group.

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
export type MenuSection = {
  label: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
};
export type Menu = { title: string; sections: MenuSection[] };

// A to Z is the natural order (no sort); the measure sorts are Tableau's computed sort
export const SORTS: Option[] = [
  { value: "a-z", label: "A to Z" },
  { value: "z-a", label: "Z to A" },
  { value: "desc", label: "By measure, largest first" },
  { value: "asc", label: "By measure, smallest first" },
];

export const SHOW_AS: Option[] = [
  { value: "discrete", label: "Discrete" },
  { value: "continuous", label: "Continuous" },
];

export const AGGS: Option[] = [
  { value: "sum", label: "Sum" },
  { value: "avg", label: "Average" },
  { value: "median", label: "Median" },
  { value: "count", label: "Count" },
  { value: "countd", label: "Count (distinct)" },
  { value: "min", label: "Minimum" },
  { value: "max", label: "Maximum" },
];

// Tableau's two date lists. Year is the same either way, so it's listed once.
export const DATE_PARTS: Option[] = [
  { value: "year", label: "Year" },
  { value: "quarter-part", label: "Quarter" },
  { value: "month-part", label: "Month" },
  { value: "week-part", label: "Week number" },
  { value: "day-part", label: "Day" },
  { value: "weekday-part", label: "Weekday" },
];
export const DATE_VALUES: Option[] = [
  { value: "quarter", label: "Quarter" },
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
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
        {menu.sections.map((section) => (
          <DropdownMenuGroup key={section.label}>
            <DropdownMenuLabel>{section.label}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={section.value}
              onValueChange={(v) => section.onChange(String(v))}
            >
              {section.options.map((o) => (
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
