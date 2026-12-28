---
title: "Introduction"
description: "What this site is, where the data comes from and how it is organised."
sidebar_label: Introduction
sidebar_position: 1
slug: "/"
---

# BCD Atlas: every browser-compat-data entry, on its own page

This site is a generated reference for [MDN browser-compat-data](https://github.com/mdn/browser-compat-data),
the CC0-licensed dataset behind MDN Web Docs' compatibility tables. It takes the release of the
dataset installed in this repository and turns it into documentation:

- **one page for every entry** of the data (`api.*`, `css.*`, `html.*`, `http.*`, `javascript.*`,
  `mathml.*`, `svg.*`, `webassembly.*`, `webextensions.*`, `manifests.*`, `webdriver.*`,
  `mediatypes.*`);
- **one page per group** (an interface, a CSS section, a namespace folder) holding a support matrix;
- **one page per browser** with its whole release history;
- **one page per browser pair** — 136 head-to-head comparisons;
- **one page per release and per year** for every browser (what it added, when);
- **one page per `web-features` collection** (1,238 curated feature groups);
- statistics, derived Baseline availability, a data dictionary and JSON/CSV exports.

Nothing here is a copy of MDN's own pages: every number and table is computed from the JSON data by
[`scripts/`](https://github.com/havaianasdestruido/compat-list/tree/main/scripts) at build time.

## Where to start

| You want to… | Go to |
| --- | --- |
| look up one feature | [Compatibility data](/features/) → namespace → group → entry page |
| ask "which browsers support this?" | [Explorer](/explorer/) — filter by browser, state, year, collection |
| read one browser's story | [Browsers](/browsers/) |
| compare two browsers | [Compare](/compare/) — every pair has a page |
| see what a release shipped | [Timelines](/timeline/) |
| know if a feature is safe to use everywhere | [Baseline (derived)](/baseline/) |
| understand a field in the JSON | [Data dictionary](/reference/data-dictionary/) |
| reuse the numbers | [Data files](/reference/data-files/) (JSON + CSV) |

## The dataset in numbers

The installed data (`@mdn/browser-compat-data`) is a single JSON bundle:

- **12 feature namespaces** plus `browsers` and `__meta`;
- **17 browsers and runtimes**, including server-side ones (Node.js, Deno, Bun);
- **21,477 entries** carrying a `__compat` record;
- **293,423 individual support statements**, some of which are arrays of statements — support that
  arrived, was removed, or existed twice.

Every entry page reproduces *all* of it, and ends with the raw JSON of that entry, so the
documentation never hides a field behind an opinionated summary.

## How the site is built

```mermaid
flowchart LR
  A["npm package\n@mdn/browser-compat-data"] --> B["scripts/lib/model.mjs\nnormalise + derive"]
  B --> C["scripts/gen/*.mjs"]
  C --> D["generated/  markdown"]
  C --> E["build-static/  HTML"]
  C --> F["static/data/  JSON + CSV"]
  D --> G["docusaurus build"]
  G --> H["build/"]
  E --> I["scripts/assemble.mjs"]
  H --> I
  I --> J["GitHub Pages"]
```

The site is generated in two tiers, because 26k pages cannot all go through a bundler:

- **Docusaurus (markdown → React)** carries the pages worth routing through a docs theme:
  the guides, the namespace and group hubs, the browser pages, the comparison hub, the
  timelines, and the reference pages.
- **Static HTML** carries the bulk: one page per entry (21,477), per release and per year
  (1,980), per browser pair (136), per group matrix, and one page per `web-features`
  collection (1,238). `scripts/assemble.mjs` merges that tree into `build/` afterwards, and
  the pages share the site's colour tokens, navbar and dark-mode switch. They contain no
  JavaScript of their own, so they also work with scripting disabled.

Nothing is committed: `npm run build` regenerates the markdown, the HTML tree and the data
exports, then Docusaurus builds and the trees are merged. CI does exactly the same thing, so
the repository stays a few hundred kilobytes while the published site holds 26k pages.

- [Legend](/guides/legend/) — what every glyph and column means.
- [Methodology](/guides/methodology/) — how derived values (dates, Baseline, first-shipped) are computed.
- [Regenerating the site](/guides/regenerating/) — running it locally, options, CI.
