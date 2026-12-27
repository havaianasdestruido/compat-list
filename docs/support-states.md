---
id: support-states
title: Support states
slug: /support-states
description: What every support state of browser-compat-data means and how this site derives it.
---

# Support states

BCD stores, per browser, either one statement or an array of statements describing version ranges. Each statement
can carry `version_added`, `version_removed`, `version_last`, `partial_implementation`, `prefix`,
`alternative_name`, `flags` and `notes`. This site collapses that into a smaller vocabulary:

| State | Derived from | Explanation |
| --- | --- | --- |
| **Supported** | `version_added` is a version and no caveat applies | The feature works as specified. |
| **Partial support** | `partial_implementation: true` | Only parts of the feature work, or browser bugs are known. The notes explain what is missing. |
| **Prefixed / alternative name** | `prefix` or `alternative_name` | The feature is available, but only under a vendor prefixed name (`-webkit-…`) or another name (`webkitRequestAnimationFrame`). |
| **Behind a flag** | `flags` array present | The feature exists but must be enabled through a browser preference. The flag name, type and value are listed on the page. |
| **Preview build only** | `version_added: "preview"` | Only available in the vendor's preview channel (for example Safari Technology Preview). |
| **Not supported** | `version_added: false` | The browser does not implement the feature. |
| **Removed** | every statement has a `version_removed` | The browser shipped the feature once and removed it again. Both the “Added” and “Removed” columns are filled in. |
| **Unknown** | `version_added: null` | The data set does not know. This is different from “not supported”. |
| **n/a** | browser not tracked for the category | The category simply has no data for this browser (for example CSS in Node.js). |

## Which statement wins?

When several statements exist, they describe ranges over time. The state shown in tables is the one of the
**open range** — the statement without a `version_removed`. Older ranges are still visible under
“n support ranges” in the details column, and they are what the timeline uses to find the first version that
shipped the feature.

Example, from `api.AbortController` for Safari:

```json
[
  {"version_added": "12.1"},
  {"version_added": "11.1", "version_last": "12", "version_removed": "12.1",
   "partial_implementation": true, "notes": "…doesn't really abort fetch requests."}
]
```

Safari is therefore **Supported** from 12.1 on, with a partial implementation from 11.1 to 12 that the page still
documents.

## Why the distinction matters

“Chrome supports it” is almost always too coarse. A feature that is behind a flag needs a different fallback than a
feature that works with a prefix, and a partial implementation usually needs a compatibility shim rather than a
polyfill. Keeping these states apart is the whole reason this site exists.
