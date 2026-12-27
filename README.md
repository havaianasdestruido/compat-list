# BCD Compat

A Docusaurus documentation site for **every entry in [MDN browser-compat-data](https://github.com/mdn/browser-compat-data)**.

The current GitHub source contains **21,482 compatibility entries**. The build creates a real static page for each one, including nested APIs, methods, properties, events, attributes, CSS values, WebExtension APIs, and other sub-features.

## What the site includes

- **One page per BCD entry** with a complete all-browser support table.
- Current support, added/removed versions, partial implementations, flags, prefixes, alternative names, notes, and support history.
- MDN and specification links, tags, status, source file, and the complete raw `__compat` object.
- **17 browser pages** with metadata, every published release, engine information, release notes, and compatibility coverage.
- Global search with category, browser, and support-status filters.
- Side-by-side comparison of any two features across all browsers.
- Category and per-browser statistics, coverage bars, and release-history links.
- Downloadable full BCD JSON plus compact search and comparison indexes for other tools.

## Quick start

```bash
npm ci
npm start
```

`npm start` first prepares a shallow checkout of the BCD GitHub repository in `.cache/bcd-source`, generates the static feature HTML, browser docs, and JSON indexes, and then starts Docusaurus. The default local URL includes the project Pages base path:

```text
http://localhost:3000/compat-list/
```

To build the production site:

```bash
npm run build
```

The output is the static `build/` directory. No server, database, API, or runtime BCD download is needed to host it. Run `npm run validate` afterward to verify that every feature and browser page exists in the artifact.

### Faster sample builds

For development of the UI, generate a small subset and build that directly:

```bash
npm run generate -- --sample=20
npx docusaurus build
```

The default (non-sample) build always generates the complete dataset.

## Data source and offline builds

The generator prefers the GitHub source checkout because the npm package's pre-merged `data.json` can lag the GitHub main branch. It reads all public BCD JSON folders directly, preserves `source_file`, and merges nested entries without dropping special keys.

- `.cache/bcd-source/` is a build-time cache and is never committed. Delete that cache (or use a fresh CI runner) to fetch newer GitHub data.
- Set `BCD_SOURCE_DIR=/path/to/browser-compat-data` to use an existing checkout.
- Set `BCD_REQUIRE_SOURCE=1` in CI to fail instead of falling back to the npm package.
- If GitHub is unavailable during a local build, the generator can use the installed `@mdn/browser-compat-data` npm package as a fallback.

The source dataset is [CC0](https://github.com/mdn/browser-compat-data/blob/main/LICENSE). Browser release metadata and compatibility statements remain attributable to MDN BCD.

## Generated files

These directories are intentionally ignored by Git and recreated at build time:

```text
generated/browsers/       # browser metadata and release docs (Docusaurus MDX)
static/features/<slug>/   # one standalone static HTML page per feature
static/bcd/search-index.json
static/bcd/comparison-index.json  # all current cells for the comparison matrix
static/bcd/full-data.json
static/bcd/browsers.json
static/bcd/stats.json
static/bcd/manifest.json
```

`src/plugins/bcd/lib/support.js` normalizes BCD support statements. `src/plugins/bcd/lib/mirror.js` applies BCD's upstream release/engine version mapping, mirror-note handling, and `version_last` transforms while leaving the raw source object untouched. Support arrays are interpreted in BCD's documented order: the first, most relevant statement describes current support; later statements describe older versions or history.

Feature pages are emitted as standalone static HTML (`static/features/<slug>/index.html`) to keep the production build small enough for GitHub Actions. Docusaurus provides the application shell, browser documentation, search, comparison, and statistics pages; all feature content is still generated from the complete BCD source at build time.

## GitHub Pages

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) provides:

1. A production build on pull requests to `main`.
2. A static artifact upload for every build.
3. Deployment through GitHub Actions after a push to `main` or a manual workflow dispatch.

In the repository settings, open **Settings → Pages → Build and deployment → Source → GitHub Actions**. The workflow uses the official `configure-pages`, `upload-pages-artifact`, and `deploy-pages` actions, so no Jekyll build or server component is required.

For a normal project site, the workflow sets the base URL to `/<repository-name>/` (for this repository, `/compat-list/`). All internal links and JSON fetches use Docusaurus's base-URL handling.

For a custom domain or a root-hosted site, set these environment variables when building:

```bash
BCD_BASE_URL=/ npm run build
# or, for a custom base path:
BCD_BASE_URL=/my-docs/ BCD_SITE_URL=https://example.com npm run build
```

If you use a custom domain, add its `CNAME` file under `static/` through your deployment configuration.

## Useful routes

| Route | Purpose |
| --- | --- |
| `/features` | Category index for every BCD entry |
| `/features/<slug>` | Static support page for one entry |
| `/browsers` | Browser index and coverage |
| `/browsers/<id>` | Browser metadata and complete release table |
| `/search` | Search and filter all entries |
| `/compare` | Compare two features and browser coverage |
| `/stats` | Category and browser statistics |
| `/bcd/full-data.json` | Download the merged source dataset |

## Project structure

```text
scripts/prepare-bcd-source.js  # cached GitHub source checkout
scripts/generate-bcd.js        # static HTML, browser docs, indexes, and statistics
scripts/validate-generated.js  # verifies every page in the final artifact
src/pages/                    # home, feature index, search, comparison, and statistics
src/components/               # shared data loading and support badges
src/plugins/bcd/lib/support.js # BCD support normalization
src/plugins/bcd/lib/mirror.js  # BCD upstream release/engine mirror transforms
docusaurus.config.js          # static site and docs plugin configuration
.github/workflows/pages.yml   # GitHub Pages build and deployment
```
