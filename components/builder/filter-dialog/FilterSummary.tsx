// The summary at the foot of the General tab, as Tableau's: what every tab of the filter does

import type { ValuesFilter } from "@/lib/spec";

const MATCH_WORDS = {
  contains: "Contains",
  starts: "Starts with",
  ends: "Ends with",
  exact: "Exactly matches",
};

export default function FilterSummary({ draft, total }: { draft: ValuesFilter; total: number }) {
  let selection = `Selected ${draft.values.length} of ${total} values`;
  if (draft.mode === "exclude") selection = `Excluded ${draft.values.length} of ${total} values`;

  let wildcard = "All";
  if (draft.wildcard && draft.wildcard.pattern !== "") {
    const { match, pattern, exclude } = draft.wildcard;
    wildcard = `${MATCH_WORDS[match]} "${pattern}"`;
    if (exclude) wildcard = `Excludes values that ${MATCH_WORDS[match].toLowerCase()} "${pattern}"`;
  }

  let condition = "None";
  if (draft.condition) {
    const { by, agg, op, value } = draft.condition;
    condition = `${agg.toUpperCase()}(${by}) ${op} ${value.toLocaleString()}`;
  }

  let limit = "None";
  if (draft.top) {
    const { direction, n, by, agg } = draft.top;
    let word = "Top";
    if (direction === "bottom") word = "Bottom";
    limit = `${word} ${n} by ${agg.toUpperCase()}(${by})`;
  }

  const rows: [string, string][] = [
    ["Field", draft.field],
    ["Selection", selection],
    ["Wildcard", wildcard],
    ["Condition", condition],
    ["Limit", limit],
  ];
  return (
    <dl
      aria-label="Filter summary"
      className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1 border-t pt-3 text-xs"
    >
      {rows.map(([term, text]) => (
        <div key={term} className="contents">
          <dt className="text-muted-foreground">{term}</dt>
          <dd className="truncate">{text}</dd>
        </div>
      ))}
    </dl>
  );
}
