---
slug: "/limitations"
title: "Limitations"
description: "Known gaps and caveats of a fully generated reference."
sidebar_position: 6
---

# Limitations

- **The data is the source of truth.** Errors or lag in browser-compat-data appear here verbatim. Fix
  them [upstream](https://github.com/mdn/browser-compat-data) and they propagate with the next release.
- **`∅` is not "unsupported".** Absence of a statement is preserved as its own state on purpose.
- **Derived Baseline is an approximation.** It ignores the "two latest versions" rule and works on
  individual entries instead of curated feature groups.
- **Sub-features are flattened into their group.** Deeply nested entries (e.g.
  `api.Element.attributes.nameditem`) appear in the parent group's matrix with a dotted label rather
  than as their own nested folder.
- **Long lists are capped.** Sub-feature tables stop at 150 rows, release pages list up to 2,000
  entries, year summaries and collection tables 250, and comparison examples 150 per direction; each
  of those pages links onward to the Explorer or the paginated matrix. Nothing is hidden from the
  data — the raw JSON block on an entry page is always complete, and the exports carry every row.
- **Page weight.** 26k pages come to roughly 600 MB of HTML, within GitHub Pages' 1 GB soft limit but
  worth knowing about; the repository itself stays small because the output is generated in CI.
- **Timeline pages use first-support statements only.** They answer "what did version N add?", not
  "what else changed in version N" (removals and flag flips are on the entry pages).
- **URL collisions.** Slugifying `api.Crypto` and `api.crypto` produces the same string; the second one
  gets a `-2` suffix and the generator logs it.
- **Site search.** There is no full-text search engine: with 21k entry pages an index would dwarf the
  site itself. The [Explorer](/explorer/) filters over the complete dataset instead, and each namespace
  and group page is a navigable index.
