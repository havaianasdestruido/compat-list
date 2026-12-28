---
slug: "/legend"
title: "Legend"
description: "Every support state, status bit and column used across the site."
sidebar_position: 2
---

# Legend

Support states come from a browser's **effective statement** — the last one in the array that has no
`version_removed`. Everything the data stores is still shown on the entry page.

## Support states

| Glyph | State | BCD meaning |
| --- | --- | --- |
| ✅ | Supported | `version_added` is a version, no flags, `partial_implementation` not set. |
| 🟠 | Partial support | `partial_implementation: true` — part of the specification is missing. |
| ⚑ | Behind a flag | The statement has one or more entries in `flags` (a `preference` or `runtime_flag`). |
| 🧪 | Preview only | `version_added: "preview"` — only ships in the browser's preview channel. |
| 🚫 | Removed | `version_removed` is set on the effective statement. |
| ❌ | Not supported | `version_added: false`. |
| ❓ | Unknown | `version_added: null` (no conclusion reached by MDN). |
| ∅ | No statement | The entry has no support statement for that browser at all — *not* the same as ❌. |

## Status bits

| Glyph | Meaning |
| --- | --- |
| 🧪 | `status.experimental: true` |
| ♻️ | `status.deprecated: true` |
| ⛔ | `status.standard_track: false` (non-standard) |
| ✅ | standard track, not experimental, not deprecated |
| — | the entry stores no `status` object |

## Columns of the entry-page support table

| Column | Source in the data |
| --- | --- |
| Browser | `browsers[id].name`, linked to that browser's page |
| Support | derived state (see above) |
| Since version | `support[browser].version_added` of the effective statement |
| Released | `browsers[id].releases[version_added].release_date` |
| Last version | `support[browser].version_last` |
| Removed in | `support[browser].version_removed` |
| Qualifiers | `prefix`, `alternative_name`, `flags[]`, `impl_url[]`, partial implementations |

## Version numbers in wide matrices

Group, collection, timeline and statistics pages compress each browser column to one glyph so the
table stays readable. Versions are shown only for Chrome, Edge, Firefox, Safari, Internet Explorer,
Node.js, Deno and Bun — e.g. `✅81`. Open the entry page for the complete row of data.

## Browsers tracked

`chrome`, `edge`, `firefox`, `safari`, `opera`, `samsunginternet_android`, `chrome_android`,
`firefox_android`, `opera_android`, `webview_android`, `safari_ios`, `webview_ios`, `oculus`, `ie`,
`nodejs`, `deno`, `bun` — the display order used everywhere on this site, including the compact
`s` field of the JSON exports. The full vocabulary lives in [Browser identifiers](/reference/browser-ids/).
