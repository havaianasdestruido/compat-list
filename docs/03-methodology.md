---
slug: "/methodology"
title: "Methodology"
description: "How every derived value on this site is computed from browser-compat-data."
sidebar_position: 3
---

# Methodology

The site adds no facts of its own; it only derives a handful of convenience values. Each of them is
listed here with its exact rule, so you can reproduce any number from the raw data.

## 1. Pages, one per entry

A page exists for every object in the data that has a `__compat` key — 21,477 of them in the current
release. Nodes that are pure containers (`css/properties`, `css/at-rules`, …) get a group page
instead, which contains the support matrix of everything below it.

URLs come from the data path: `api/Element.json` → `api.Element.append` becomes
`/features/api/element/append/`. Path segments are lowercased and stripped of characters that are not
URL friendly (`@@iterator` → `iterator`, `()` → removed). If two paths collapse to the same URL the
later one gets a `-2` suffix; the generator reports these collisions in its build log.

## 2. Support state per browser

The raw value of `support[browser]` is either one statement or an array of statements. Rule:

1. take the statements in the stored order;
2. the **effective statement** is the last one without `version_removed`, falling back to the last one;
3. map it to a state: `false` → ❌, `null`/absent → ❓, `"preview"` → 🧪, `version_removed` → 🚫,
   `flags[]` → ⚑, `partial_implementation` → 🟠, otherwise ✅;
4. every statement — including the ones that were superseded — is reproduced in the
   *Support statement details* section of the entry page.

## 3. Release dates

`Released` = `browsers[browser].releases[version_added].release_date`. A `version_added` that does not
appear in the release list yields no date (this happens for a handful of pre-release or legacy values).
Version ordering uses `releases[].index` when available and falls back to a numeric comparison.

## 4. "First supported by"

Among the browsers that support an entry (✅ 🟠 ⚑ 🧪), the one whose first supporting release date is
earliest. Browsers without a statement are ignored, so an early date may reflect better documentation
rather than a real market first.

## 5. Baseline (derived — not official)

:::caution
These pages approximate Baseline; they are not the W3C's curated data.
:::

- Core families: **Chrome** (`chrome` + `chrome_android`), **Edge** (`edge`), **Firefox**
  (`firefox` + `firefox_android`), **Safari** (`safari` + `safari_ios`).
- A family is *available* for an entry when **all** of its members have state ✅ (full support, no
  flags, not partial, not removed) with a dated release.
- The entry becomes *newly available* on the latest of those four family dates; the year of that date
  is the Baseline year shown on entry, group, collection and timeline pages.
- *Widely available* = newly available + **30 months** (the interval W3C uses for High Baseline).
- The official definition additionally requires support in the two latest versions of each core browser
  and applies to curated `web-features` groups rather than individual entries — so expect differences,
  especially for entries supported long ago or only recently.

## 6. Shipping lag

For each pair of core families, the gap in calendar months between their family availability dates,
over entries where both are known. Averages and medians on [Statistics → lag](/stats/lag/) use
`months = |dateA − dateB| / 30.44 days`.

## 7. Groups

A group is the second path segment of a data path (`api/Element`, `css/properties`). One exception:
when a root folder is itself a container of many sub-namespaces (`webextensions/api/*`), the third
segment is used, producing groups such as `webextensions/api/storage`. Groups over 200 entries are
paginated.

## 8. What is deliberately *not* derived

No support scores, no "recommended" flags, no invented descriptions. Where the data is silent the site
says so (`∅ No statement`, `No status data`, `none recorded in BCD`).
