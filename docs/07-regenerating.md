---
slug: "/regenerating"
title: "Regenerating the site"
description: "Running the generator locally, bumping the data version, and how CI deploys to GitHub Pages."
sidebar_position: 7
---

# Regenerating the site

## Local development

```bash
npm install          # Docusaurus + @mdn/browser-compat-data + @docusaurus/faster
npm start            # generate, then serve at http://localhost:3000/compat-list/
npm run build        # generate → docusaurus build → merge the static HTML tree
npm run serve        # serve the built site
npm run typecheck    # tsc over the config, sidebars and React pages
npm run check-links  # validate every internal link in build/
```

`npm start` and `npm run build` run `node scripts/generate.mjs` first. Nothing generated is
committed: `generated/` (markdown), `build-static/` (HTML) and `static/data/` (JSON/CSV) are all
git-ignored and rebuilt by CI.

| npm script | what it does |
| --- | --- |
| `generate` | `node scripts/generate.mjs` — writes `generated/`, `build-static/`, `static/data/` |
| `docusaurus` | the Docusaurus CLI, for `swizzle`/`clear`/etc. |
| `start` | generate, then `docusaurus start --host 0.0.0.0` |
| `build` | generate → `docusaurus build` → `assemble` |
| `assemble` | merge `build-static/` into `build/` (fails if a path would be overwritten) |
| `serve` | serve `build/` locally |
| `check-links` | scan every `href` in `build/` and report unresolved internal links |
| `typecheck` | `tsc --noEmit` |

## Generator options

| Variable | Effect |
| --- | --- |
| `BCD_LIMIT=40` | only 40 entries per namespace — a fast smoke build while editing generators |
| `BCD_SKIP=timeline,compare` | skip individual generator steps |
| `BCD_MD_EXPORT=stats,baseline` | markdown page families exported to HTML instead of Docusaurus |
| `SITE_BASE=/compat-list/` | base path baked into the static HTML pages |
| `NODE_OPTIONS=--max-old-space-size=4096` | only needed if the Docusaurus step runs on a big machine with the default heap |

The generator prints timings per step, the page count, and every URL collision it resolved
(for example the entry `api.XRRay.matrix` and the matrix page of the `api/XRRay` group).

## Layout

```text
scripts/
  generate.mjs          orchestration, URL pre-pass, slug normalisation, manifest
  assemble.mjs          merge build-static/ into build/ after the Docusaurus build
  check-links.mjs       internal link validator for the finished build
  lib/model.mjs         loads the BCD bundle, normalises entries, derives states
  lib/maps.mjs          release/year and collection indexes shared by the generators
  lib/md.mjs            markdown/MDX helpers (front matter, tables, badges, escaping)
  lib/md2html.mjs       the small markdown subset the generators emit → HTML
  lib/html.mjs          static page shell, support tables, matrices, CSS, JS
  lib/render.mjs        shared blocks used by the markdown generators
  gen/features.mjs      namespace hubs + /features hub (markdown)
  gen/static-html.mjs   entry, group-matrix, release, year, collection and pair pages (HTML)
  gen/md-export.mjs     exports the statistics + Baseline markdown to HTML
  gen/browsers.mjs      browser pages (markdown)
  gen/compare.mjs       comparison hub and core-four overview (markdown)
  gen/timeline.mjs      per-browser timeline overviews (markdown)
  gen/stats.mjs         statistics pages (markdown, exported to HTML)
  gen/baseline.mjs      derived Baseline pages (markdown, exported to HTML)
  gen/collections.mjs   collections hub (markdown)
  gen/reference.mjs     data dictionary, namespace layout, browser ids, exports
  gen/static-data.mjs   index.json, browsers.json, features.csv, summary.json, highlights.json
docs/                   handwritten guides (the only committed markdown)
plugin/serve-static-pages.mjs   dev-server support for build-static/
sidebars/               one sidebar per Docusaurus instance
src/                    landing page, Explorer, styles
static/img, static/bcd  logo, favicon, shared stylesheet for the static pages
```

Two tiers, one reason: compiling 26k pages through MDX/webpack needs gigabytes of heap, while
static HTML costs nothing per page. Everything is still one site with one design and one URL
scheme.

## Updating the compatibility data

```bash
npm install @mdn/browser-compat-data@latest
git add package.json package-lock.json
git commit -m "chore: bump browser-compat-data"
```

Nothing else needs editing: entry counts, dates, browsers, collections and every table are
recomputed, and the footer of each page shows the new version and timestamp. If a future release
adds fields, [Field coverage](/stats/fields/) will show them and the vocabulary lives in
`scripts/gen/reference.mjs` alongside [Data dictionary](/reference/data-dictionary/).

## Deployment

`.github/workflows/deploy.yml` runs on pushes to `main` (and on pull requests, without
deploying):

1. `actions/checkout`, `actions/setup-node` with `npm ci` caching;
2. `npm run build` — generate, Docusaurus build, merge;
3. `node scripts/check-links.mjs --max-broken=0` — the deploy fails on an unresolved internal link;
4. `actions/upload-pages-artifact` with `path: build`;
5. `actions/deploy-pages` publishes it.

The Pages settings for this repository are *source: GitHub Actions*, so no branch is pushed with
the build output. `docusaurus.config.ts` sets `url: https://pato.is-a.dev` and
`baseUrl: /compat-list/`, matching the existing Pages configuration; if you move the site to a
different path, change `baseUrl` there plus `SITE_BASE` (and the docs in this page) and rebuild.
