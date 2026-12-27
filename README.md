# Compat List

A statically hosted [Docusaurus](https://docusaurus.io/) documentation website generated directly from [`@mdn/browser-compat-data`](https://github.com/mdn/browser-compat-data).

## What's Included

- **One page per entry** — Every `__compat` entry in `@mdn/browser-compat-data` (17,783 entries across 11 categories) gets its own dedicated Markdown page with metadata, status flags, MDN/spec links, full 16-browser support table, parent/child links, and collapsible raw JSON.
- **Individual browser pages** — Dedicated pages for all 16 browsers and runtimes with metadata, support summaries by category, and complete release history.
- **Cross-browser comparisons** — Static comparison tables (overall, by category, and by engine).
- **Interactive Feature Explorer (`/explore`)** — Search and filter every entry by category, status, browser, and support state (supported, partial, unsupported, unknown, flagged, prefixed).
- **Interactive Browser Compare Tool (`/compare`)** — Compare any two browsers side by side and inspect features supported in both, only in A, only in B, or neither.
- **GitHub Pages ready** — `.github/workflows/deploy.yml` generates all docs from `@mdn/browser-compat-data`, builds the static site, and deploys to GitHub Pages automatically on pushes to `main`.

## Local Development

```bash
npm install
npm run generate   # generates docs/ and static/data/ from @mdn/browser-compat-data
npm start          # starts Docusaurus dev server
```

## Production Build

```bash
npm run generate
npm run build
```

Generated documentation files (`docs/entries`, `docs/browsers`, `docs/comparisons`, `docs/categories`, `docs/intro.md`, `static/data`) are gitignored so the repository stays lightweight; they are built automatically in CI for GitHub Pages.
