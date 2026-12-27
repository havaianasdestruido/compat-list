---
id: reading-the-data
title: Reading the data
slug: /reading-the-data
description: How to interpret the support tables, release dates and coverage numbers on every page.
---

# Reading the data

## The header

Every feature page starts with breadcrumbs (`api › AbortController › abort_event`), the identifier itself and a row
of status badges:

* **Standard track** — the feature is part of a specification that is on a standards track.
  If BCD marks it as `standard_track: false` you see **Non-standard** instead.
* **Experimental** — the specification or the implementation is still subject to change.
* **Deprecated** — the feature is discouraged and may be removed.
* Tags such as `web-features:aborting` are shown as grey chips; they come straight from the data set.

The links at the end of the header point to the MDN documentation, the specification, the JSON file in the BCD
repository, the JSON API document for this entry and the JSON schema.

## The coverage card

```
15/17  tracked browsers with full support
```

* **Full** support means the current implementation needs no prefix, no flag and is not marked as partial.
* **Partial / flagged / prefixed** groups every case where a caveat applies.
* **Not supported** and **Unknown** are counted separately; “unknown” usually means the data set has no
  information for that browser (`version_added: null`) or the browser is not tracked for this category at all.

The sentence below the bar names the browser and version that shipped the feature first, and the last browser to
adopt it.

:::note
Browsers that BCD does not track for a given category are shown as `n/a` and excluded from the counts. Server
runtimes such as Node.js are, for example, not tracked for CSS properties.
:::

## The support table

The table lists every tracked browser, grouped in desktop browsers, mobile browsers and JavaScript runtimes:

| Column | Meaning |
| --- | --- |
| **Status** | The state of the current implementation (see [support states](./support-states.md)). |
| **Added** | The version that introduced the feature, plus the release date of that version, joined from the BCD release tables. |
| **Removed** | The version that removed the feature again, if any. |
| **Details** | Partial implementation notes, prefixes, alternative names, flags (with the value to set) and the upstream notes. If the data set contains several version ranges, they are listed under “n support ranges”. |

Release dates come from `browsers.<browser>.releases`, so “Chrome 66” resolves to `17 Apr 2018`. If a version is
recorded as `≤37` or `preview`, no date is shown.

## Timeline

The timeline sorts the browsers by the release date of the first version that shipped the feature, which is usually
the best proxy for “who implemented it first”.

## Sub-features

Most entries have children — methods of an interface, values of a CSS property, events, options of a manifest key,
and so on. The sub-feature table shows the support summary of each child as 17 tiny bars (one per browser, in the
order of the support table) plus a `full/applicable` counter.

## Raw data

The last section of each page reveals the unmodified `__compat` object from the data set, so you can verify anything
the site renders. The same document is available as JSON — see the [JSON API](./json-api.md).
