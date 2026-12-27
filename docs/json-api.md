---
id: json-api
title: JSON API
slug: /json-api
description: Every page has a static JSON twin — endpoints, schema and encoding details.
---

# JSON API

Besides the HTML pages, the build publishes the same data as static JSON under `/api/`. Everything is a plain
`GET` on a file, so it works on GitHub Pages, behind a CDN, from `curl`, from CI or from an AI agent without any
authentication, rate limit or CORS configuration.

:::tip
The JSON documents are meant to be consumed from the *same* origin as the site. If you need them elsewhere, fetch
them at build time and cache them — they only change when the site is rebuilt.
:::

## Endpoints

| Endpoint | Content |
| --- | --- |
| `/api/index.json` | Manifest: BCD version, publication date, counts, list of browsers, list of categories and all endpoints. |
| `/api/entry/<dot.path>.json` | Full document for one identifier — the same view model the page uses, plus the raw BCD source. |
| `/api/browsers/<browser>.json` | Browser profile: release list (version, date, status, engine) and coverage per category. |
| `/api/browser-features/<browser>.json` | Compact per-browser feature list used by the diff and lookup tools. |
| `/api/search-index.json` | `[path, category, mask, flags]` for all entries — the search index. |
| `/api/paths.json` | Ordered array of all identifiers; index used by the compact formats. |
| `/api/stats.json` | Aggregated statistics (see the [statistics page](/stats)). |

Examples:

```bash
curl -s https://<your-site>/api/entry/css.properties.display.json | jq '.summary'
curl -s https://<your-site>/api/browsers/safari.json | jq '.releases[-1]'
curl -s https://<your-site>/api/index.json | jq '.counts'
```

## The entry document

Keys are kept short because the same document is inlined in every page (that is what makes client side navigation
instant), so here is the full schema:

```jsonc
{
  "path": "api.AbortController",     // BCD identifier
  "title": "AbortController",        // last segment
  "category": "api",
  "parent": "api",
  "kind": "entry",                   // "container" for identifier groups
  "mdnUrl": "https://developer.mozilla.org/docs/Web/API/AbortController",
  "specUrl": "https://dom.spec.whatwg.org/#interface-abortcontroller",  // string or array
  "sourceFile": "api/AbortController.json",
  "status": {"standardTrack": true, "experimental": false, "deprecated": false},
  "tags": ["web-features:aborting"],

  "support": {
    // one array of statements per browser, sorted by version
    "chrome": [{"a": "66", "ad": "2018-04-17", "s": "yes", "c": 1}],
    "safari": [
      {"a": "12.1", "ad": "2019-03-25", "s": "yes", "c": 1},
      {"a": "11.1", "ad": "2018-03-29", "r": "12.1", "rd": "2019-03-25", "pi": 1,
       "n": "…doesn't really abort fetch requests.", "s": "partial"}
    ]
  },

  "summary": {
    "full": 16, "partial": 0, "none": 1, "unknown": 0,
    "applicable": 17,          // browsers tracked in this category
    "total": 17,
    "mask": "1a2b3c"           // see the mask encoding below
  },

  "children": [
    {
      "path": "api.AbortController.abort_event", "title": "abort_event",
      "kind": "entry", "mask": "…", "full": 16, "partial": 0, "applicable": 17,
      "childCount": 0, "flags": ""
    }
  ],

  "raw": { "…": "unmodified __compat object" },
  "rawChildren": {"abort_event": {"…": "unmodified __compat of each child"}}
}
```

`raw` and `rawChildren` are only present in the API files, never in the HTML payload.

### Statements

| Key | Meaning |
| --- | --- |
| `a` | `version_added` — a string, `true` (any version) or `false` (not supported) |
| `ad` | release date of `a` |
| `r` / `rd` | `version_removed` and its release date |
| `l` | `version_last` |
| `n` | notes, as HTML |
| `pi` | `1` when `partial_implementation` is set |
| `px` | vendor prefix |
| `an` | alternative name |
| `fl` | flags: `[{type, name, value, notes}]` |
| `s` | state: `yes`, `partial`, `prefixed`, `flagged`, `preview`, `no`, `removed`, `unknown` |
| `c` | `1` on the statement that decides the displayed state (the open range) |

Absent keys are `null`/`false` by definition. The timeline shown on a page is derived from these statements: the
browsers with a supported open range, sorted by `ad` (see `src/components/bcd/derive.js`).

## Compact encodings

Two formats compress 17-browser information into short strings:

### Support mask (`mask`)

The `mask` in entry summaries, children and the search index is a **base 36 number** with **2 bits per browser**,
in this exact order:

```
chrome, edge, firefox, safari, opera, oculus, ie,
chrome_android, firefox_android, safari_ios, samsunginternet_android,
opera_android, webview_android, webview_ios,
nodejs, deno, bun
```

Bit values: `0` = not supported (or removed), `1` = unknown, `2` = partial / prefixed / flagged / preview,
`3` = full support.

```js
const BROWSERS = ['chrome','edge','firefox','safari','opera','oculus','ie','chrome_android','firefox_android','safari_ios','samsunginternet_android','opera_android','webview_android','webview_ios','nodejs','deno','bun'];
const mask = parseInt(entry.summary.mask, 36);
const state = (browser) => Math.floor(mask / 2 ** (BROWSERS.indexOf(browser) * 2)) % 4;
```

### Per-browser features (`/api/browser-features/<browser>.json`)

```jsonc
{
  "browser": "chrome",
  "name": "Chrome",
  "releases": [["1", "2008-12-11", "retired"], ["159", "2025-11-04", "current"]],
  "features": [[1234, "66", 3, 0]]   // [index in /api/paths.json, version added, bits, caveat flags]
}
```

`bits` is the same 0–3 scale as above. The fourth value is a bit mask of caveats:
`2` = behind a flag, `4` = prefixed or alternative name, `8` = partial implementation, `16` = removed.

## Building a support check

```js
const paths = await (await fetch('/api/paths.json')).json();
const chrome = await (await fetch('/api/browser-features/chrome.json')).json();
const index = paths.indexOf('css.properties.color-mix');
const row = chrome.features.find(([i]) => i === index);
if (row && row[2] >= 2) console.log('usable, since Chrome', row[1]);
```

## Caching

All documents are immutable for a given build, but the file names are not hashed. Use a short cache lifetime
(`Cache-Control: max-age=3600`) or compare `/api/index.json > bcd.version` before reusing a cached copy.
