---
slug: "/navigation"
title: "Every view in the site"
description: "A tour of all the generated page types and the questions each one answers."
sidebar_position: 4
---

# Every view in the site

The dataset can be sliced many ways. Each section answers a different question; all of them are
generated from the same model, so the numbers always agree.

## 1. Entry pages — `/features/<namespace>/<group>/<entry>/`

One page for every `__compat` object in the data. Contents:

- **At a glance** — namespace, group, depth, how many browsers support it, core-family states, derived
  Baseline dates, the earliest supporting browser.
- **Browser support** — one row per tracked browser: state, `version_added`, release date,
  `version_last`, `version_removed`, and every qualifier (`prefix`, `alternative_name`, flags with
  their values, `impl_url`).
- **Direct sub-features** — the entries nested under this one, with their support states.
- **Support statement details** — the full statement list, notes included (this section appears only
  when the data holds something the summary table cannot show).
- **Related entries** — super-feature, siblings, other entries in the same source file, collections.
- **Where this data comes from** — spec URLs, MDN URL, source file on GitHub, data version.
- **Raw JSON** — the untouched `__compat` object for that entry.

## 2. Group pages — `/features/<namespace>/<group>/`

The support matrix of a folder of the data: one row per entry, one column per browser, plus counts of
experimental/deprecated/non-standard entries, flag usage, Baseline readiness and the first/latest year
in which anything in the group was supported. Groups over 200 entries paginate.

## 3. Namespace hubs — `/features/<namespace>/`

Totals, support rate per browser and the alphabetical list of all groups with their entry counts.

## 4. Browsers — `/browsers/<id>/`

Identity fields (`name`, `type`, `upstream`, `accepts_flags`, `pref_url`, `preview_name`,
`accepts_webextensions`), release-channel summary, support totals per namespace, the entries this
browser shipped first, head-to-head counts against every other browser, and the complete release table
with dates, engines and release-notes links.

## 5. Compare — `/compare/<a>-vs-<b>/`

For all 136 unordered browser pairs: how many entries both support, only one supports, neither supports,
how many are missing statements, which browser shipped first and by how long, the per-namespace split,
and example lists (150 entries each way) with links into the entry pages. The hub adds the full
17 × 17 difference matrix and per-namespace leader tables.

## 6. Timelines — `/timeline/<browser>/<version>/`

For each release of each browser: the entries for which that version was the first to provide support,
broken down by namespace, plus per-year listings.

## 7. Statistics — `/stats/*`

Field coverage (how often each key of the schema is filled in), support matrix per namespace × browser,
and browsable listings for experimental, deprecated, non-standard, flagged, partial, prefixed, removed,
preview-only, single-browser and everything-supported buckets, plus first-shipped, shipping-lag,
coverage-gap and by-year analyses.

## 8. Baseline — `/baseline/<year>/`

Derived availability per year, with the family that was the blocker.

## 9. Collections — `/collections/<name>/`

One page per `web-features:*` tag used inside the data — MDN's curated feature groups, aggregated.

## 10. Explorer — `/explorer/`

Client-side filtering over all entries; filters live in the URL, so any view is linkable. Other pages
link here with presets, e.g. `/explorer/?browser=safari&state=n`.

## 11. Reference — `/reference/*`

Data dictionary, namespace layout, browser ids, downloadable files and how the site is produced.
