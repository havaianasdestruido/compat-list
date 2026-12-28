# BCD Atlas — every browser-compat-data entry, on its own page

A [Docusaurus](https://docusaurus.io/) documentation site generated from
[MDN browser-compat-data](https://github.com/mdn/browser-compat-data): **26,360 pages** covering
**21,477 compatibility entries**, **293,423 support statements**, **17 browsers and runtimes**,
**1,980 browser releases** and **1,238 `web-features` collections** — built statically and hosted
on GitHub Pages at <https://pato.is-a.dev/compat-list/>.

Nothing on the site is hand-written except the guides: every table, count and date is computed from
the installed `@mdn/browser-compat-data` release by the generators in [`scripts/`](scripts/).

## What the site answers

| Question | Where |
| --- | --- |
| Does browser X support feature Y, since when, behind which flag? | entry page, `/features/<ns>/<path>/` |
| Which browsers support this, and what exactly does the data say? | same page: full support table, statement details, raw JSON |
| How do two browsers compare, overall and per namespace? | `/compare/<a>-vs-<b>/` — all 136 pairs |
| What does one browser support, and what did it ship when? | `/browsers/<id>/`, `/timeline/<browser>/<version>/` |
| What is in a CSS section / an interface / a namespace? | group matrix `/features/<ns>/<group>/`, hub `/features/<ns>/` |
| Is it safe to use everywhere today? | derived Baseline pages, `/baseline/<year>/`, per-entry dates |
| What is experimental, deprecated, non-standard, prefixed, flagged, removed? | `/stats/*` listings and field coverage |
| Filter the whole dataset interactively | `/explorer/` (filters live in the URL, so views are linkable) |
| What does each field in the JSON mean? | `/reference/data-dictionary/` |
| Reuse the numbers | `/data/index.json`, `/data/features.csv`, `/data/browsers.json`, `/reference/data-files/` |

## Quick start

```bash
npm install
npm start        # generate, then serve at http://localhost:3000/compat-list/
npm run build    # generate → docusaurus build → merge static HTML → build/
npm run serve    # serve build/
npm run check-links   # validate every internal link in build/
npm run typecheck
```

The build takes about a minute end to end and needs no API keys, no Algolia and no network access
beyond npm.

## How it is generated

```text
@mdn/browser-compat-data  (data.json, installed from npm)
        │
        ▼  scripts/lib/model.mjs      normalise entries, derive support states + dates + Baseline
        ▼  scripts/gen/*.mjs
   ┌────┴───────────────┬──────────────────┬─────────────────┐
   ▼                    ▼                  ▼                 ▼
generated/         build-static/      static/data/      manifest/summary
markdown pages     static HTML pages  JSON + CSV        JSON used by the landing page
   │                    │
   ▼                    │
docusaurus build ───────┴──▶ scripts/assemble.mjs ──▶ build/ ──▶ GitHub Pages
```

Two tiers on purpose: compiling 26k pages through MDX and webpack costs gigabytes of heap and tens
of minutes, so the high-volume families (entry, group matrix, release, year, collection and
browser-pair pages) are written as plain HTML by
[`scripts/gen/static-html.mjs`](scripts/gen/static-html.mjs) and merged into the build afterwards.
They use the same colour tokens, navbar and dark-mode key as the Docusaurus pages
([`scripts/lib/html.mjs`](scripts/lib/html.mjs)), and they are valid without JavaScript. The
markdown tier keeps the guides, the hubs, the browser and timeline pages, the comparison hub, and
the reference pages.

Generated output is never committed — `generated/`, `build-static/` and `static/data/` are
git-ignored, so CI regenerates everything on each deploy.

### Layout

- `scripts/lib/` — data model (`model.mjs`), markdown helpers (`md.mjs`), shared page blocks
  (`render.mjs`), HTML shell + tables (`html.mjs`), markdown→HTML converter (`md2html.mjs`),
  shared indexes (`maps.mjs`)
- `scripts/gen/` — one module per page family
- `docs/` — the handwritten guides (intro, legend, methodology, navigation tour, FAQ, limitations,
  regenerating, licenses)
- `src/pages/` — landing page and the client-side Explorer
- `sidebars/` — one sidebar per docs instance
- `.github/workflows/deploy.yml` — build + link validation + Pages deploy

## Deploying to your own GitHub Pages

1. Fork or copy this repository.
2. In `docusaurus.config.ts` set `url` to your Pages domain and `baseUrl` to `/<repo>/`
   (or `/` for a user site at the apex).
3. Mirror the base path for the HTML tier: `SITE_BASE=/compat-list/` is read by
   `scripts/generate.mjs` — keep it identical to `baseUrl` (the default is `/compat-list/`).
4. Enable Pages with **source: GitHub Actions** (this repository is already configured that way);
   the workflow uploads `build/` as the Pages artifact. No `gh-pages` branch is used.
5. Push to `main`. The workflow builds, validates internal links and deploys.

## Data fidelity

Every field present in an entry's `__compat` object is rendered: `mdn_url`, `source_file`,
`spec_url`, `status`, `tags`, `description`, and for each browser `version_added`, `version_last`,
`version_removed`, `partial_implementation`, `prefix`, `alternative_name`, `flags[]`,
`impl_url[]`, `notes[]` — including *arrays* of statements, where support arrived, changed or was
removed. Each entry page ends with the untouched JSON for that entry. `npm run check-links` proves
the cross-links between both page tiers resolve.

Derived values (release dates, "first supported by", Baseline availability, shipping lag) follow
documented rules in [the methodology guide](docs/03-methodology.md); where BCD stores nothing the
site says so instead of guessing.

## Licenses

- Compatibility data: [MDN browser-compat-data](https://github.com/mdn/browser-compat-data),
  **CC0-1.0**, by MDN Web Docs. Dataset version and timestamp appear in every page footer.
- Generator, theme, pages in this repository: **Apache-2.0** (see `LICENSE`).
- Not affiliated with MDN, Mozilla or Docusaurus.
