---
id: intro
title: Introduction
slug: /intro
description: What this site is, where the data comes from and how it is organised.
---

# Introduction

**Compat List** publishes the complete [MDN browser-compat-data](https://github.com/mdn/browser-compat-data)
(BCD) data set as a browsable website. Every single entry of the data set gets its own page, and every page shows
the compatibility information of all tracked browsers and JavaScript runtimes.

The site is generated at build time: the data is read from the `@mdn/browser-compat-data` npm package, aggregated
by a Docusaurus plugin and rendered into static HTML. There is no backend, no database and no tracking — it can be
hosted on GitHub Pages, S3, Netlify or any static file server.

## What is on the site

| Area | What you find there |
| --- | --- |
| **Feature pages** (`/compat/…`) | One page per BCD node: support matrix for 17 browsers, release dates, flags, prefixes, removed ranges, sub-features, raw JSON. |
| **Browser profiles** (`/browsers/…`) | Release history (version → date → engine), coverage per category, how much of the platform each browser implements. |
| **Search** (`/search`) | Fuzzy search across all identifiers, with a three-state support summary per hit. |
| **Tools** (`/tools/…`) | Feature comparison matrix, “can I use this in version X”, and browser-vs-browser diff. |
| **Statistics** (`/stats`) | Dataset wide numbers: entries per category, coverage per browser, experimental/deprecated shares. |
| **JSON API** (`/api/…`) | The exact same data as static JSON, one document per entry. See [JSON API](./json-api.md). |

## Identifiers

BCD uses dot separated identifiers. This site keeps them verbatim, so a page URL *is* the identifier:

```
/compat/api.AbortController.abort_event
/compat/css.properties.display
/compat/javascript.builtins.Array.at
/compat/http.headers.Set-Cookie
```

That makes URLs greppable, stable and easy to generate from scripts:

```
https://<your-site>/compat/<dot.path>
https://<your-site>/api/entry/<dot.path>.json
```

Identifiers that only group other identifiers (for example `css.properties`) still get a page, which lists
everything it contains.

## Data source and freshness

* Data: [`@mdn/browser-compat-data`](https://www.npmjs.com/package/@mdn/browser-compat-data), licensed CC0.
* The exact version and publication date of the snapshot are shown on the [statistics page](/stats) and in
  `/api/index.json` (see the [JSON API](./json-api.md)).
* Updating the data is a matter of bumping the dependency and rebuilding — see the README.

## Next steps

* [Reading the data](./reading-the-data.md) — how to interpret the tables.
* [Support states](./support-states.md) — what “partial”, “prefixed” and “behind a flag” mean.
* [Methodology](./methodology.md) — how coverage percentages are computed.
* [JSON API](./json-api.md) — use the data from your own tools.
