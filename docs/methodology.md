---
id: methodology
title: Methodology
slug: /methodology
description: How coverage, timelines and category applicability are computed.
---

# Methodology

The site is a faithful rendering of browser-compat-data; the only thing it adds is aggregation. This page documents
those aggregations so numbers can be reproduced.

## Entries and identifier groups

* An **entry** is a node with a `__compat` object — 21 477 of them in the current snapshot.
* An **identifier group** (container) is a node without `__compat`, for example `css.properties`. They get a page
  that lists their members.

## Applicable browsers

BCD does not track every browser for every category: `css.*` has no data for Node.js, `javascript.*` has no data
for Safari on iOS in the traditional sense, and so on. A browser is considered *tracked* for a category when the
category contains a support statement for it in **at least 5% of its entries**. Browsers that are not tracked are
shown as `n/a` and are excluded from both numerator and denominator of every percentage on the site.

## Current state of a statement

For each browser the statements are version ranges. The displayed state is the one of the **open range** — the
statement without `version_removed`. If every range has been closed, the feature counts as *removed*, which is
grouped with “not supported” in coverage numbers. Ranges that carry `flags`, `prefix`, `alternative_name` or
`partial_implementation` are grouped as “partial” even though the feature is technically usable.

State derivation, in order:

1. `version_added: false` → not supported
2. `version_added: null` → unknown
3. `version_added: "preview"` → preview only
4. `flags` present → behind a flag
5. `prefix` / `alternative_name` → prefixed
6. `partial_implementation` → partial
7. otherwise → supported

## Release dates

`browsers.<browser>.releases.<version>.release_date` is joined onto every statement, after stripping a leading
`≤`. If the version is not in the release table (newer patch releases, vendor specific versions) no date is shown and
the timeline entry falls back to version ordering.

## Timelines

Browsers are sorted by the release date of the first version that shipped the feature (statements of the open range,
plus older ranges when the open range is a removal). Ranges without a date sort after dated ones, by version number.

## Coverage per browser

For a browser *b*:

```
full(b) = |{ entries e : state(e, b) = supported and b tracked for category(e) }|
partial(b) = |{ e : state ∈ {partial, prefixed, flagged, preview} }|
none(b) = |{ e : state ∈ {no, removed} }|
unknown(b) = |{ e : state = unknown }|
```

Percentages on the site are always `full / (full + partial + none + unknown)`.

## Search ranking

The search index is a flat array of `[path, category, mask, flags]`. A query is split on whitespace; every token must
appear somewhere in the identifier (case-insensitive). Ranking rewards matches of the last path segment (the feature
name), exact segment matches, prefix matches, and penalises deep paths slightly, so `at` finds `Array.at` before
unrelated nested identifiers.

## Determinism

The build has no randomness and no clock dependency in rendered content: the same `@mdn/browser-compat-data`
version always produces byte-identical pages (apart from the `generatedAt` field in `/api/index.json`).
