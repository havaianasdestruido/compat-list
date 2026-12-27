# Compat List

A static [Docusaurus](https://docusaurus.io/) documentation site for every entry in [MDN browser-compat-data](https://github.com/mdn/browser-compat-data).

The site turns the official BCD JSON into a searchable compatibility atlas with:

- **A page for every feature and grouping entry** in all 12 BCD collections.
- **Browser and runtime support tables** covering every browser in the dataset, including mobile browsers, webviews, Node.js, Deno, and Bun.
- **Complete release histories** for all 17 browsers and runtimes.
- **An interactive comparison workspace** for adding features, selecting any browsers, filtering support states, and inspecting raw statements.
- **Raw BCD JSON on every feature page**, plus downloadable dataset, feature, search, and browser indexes.
- **Static HTML output** suitable for GitHub Pages; there is no runtime API or backend.

## Local development

Requires Node.js 20 or newer (Node.js 22 is used in CI).

```bash
npm ci
npm run dev
```

Open the local Docusaurus preview. The development command regenerates the documentation and static data before starting.

```bash
npm run build    # generate, build, and validate the production site
npm run preview  # serve the production build on port 3000
```

`npm run build` writes the deployable site to `build/`, generates a sitemap containing every static feature URL, and then verifies that every feature report, browser page, collection page, stylesheet, sitemap, and data download exists.

## Main routes

| Route | Purpose |
| --- | --- |
| `/` | Searchable landing page and featured support checks |
| `/explore/` | Filterable index of every feature and grouping entry |
| `/compare/` | Multi-feature, multi-browser support matrix |
| `/browsers/` | Browser and runtime directory |
| `/data/` | Dataset metadata, schema guide, and downloads |
| `/docs/<collection>/` | Collection overview and top-level entries |
| `/docs/<collection>/<feature>/` | Full support report for one BCD entry |
| `/docs/browsers/<browser>/` | Release history and raw browser data |

Feature URLs are deterministic and generated from the BCD path. Grouping nodes are included as well as leaf compatibility statements, so nested entries do not get lost.

## Data generation

The pinned `@mdn/browser-compat-data` package is the only data source. `scripts/generate-data.js`:

1. Walks every feature object in every BCD collection.
2. Creates a pre-rendered HTML report for each feature/grouping node.
3. Creates collection and browser documentation pages.
4. Writes static search, feature, browser, manifest, and complete upstream JSON files.
5. Shares the site design system with the standalone reports.

Generated files under `docs/`, `src/generated/`, `static/data/`, and `static/docs/` are intentionally ignored by Git. They are recreated during `dev` and `build`; the source generator and the pinned npm dependency are committed instead. This keeps the repository small while still producing the complete static site.

Feature reports are pre-rendered HTML rather than thousands of webpack modules. Docusaurus handles the application shell, React pages, collection docs, and static-file copying. This avoids the memory cost of bundling the entire BCD dataset while preserving one static URL per entry.

### Support labels

The normalized labels are a presentation layer over the original BCD values:

- **Supported**: a full support statement.
- **Partial**: `partial_implementation` is true.
- **Not supported**: `version_added` is `false`.
- **Behind a flag**: the statement requires flags.
- **Unknown**: BCD has no statement for that browser.
- **Preview / Removed**: preview or removed-version statements are called out explicitly.

When BCD contains multiple statements for a browser, the most capable statement is used for the summary and all statements remain available in the details and raw JSON.

## GitHub Pages

The included `.github/workflows/pages.yml` deploys with GitHub Actions:

1. In the repository, open **Settings → Pages**.
2. Under **Build and deployment**, choose **GitHub Actions** as the source.
3. Push to `main`, or manually run **Deploy Docusaurus to GitHub Pages** from the Actions tab.

The workflow sets `BASE_URL` to `/<repository-name>/` and deploys the validated `build/` directory. For a project site, the resulting URL is typically `https://<owner>.github.io/<repository>/`.

For a custom domain, set `BASE_URL=/` and the appropriate `PUBLIC_URL` in the workflow, add your `CNAME` file under `static/`, and configure the DNS records with your domain provider.

## Updating the dataset

Update the exact `@mdn/browser-compat-data` version in `package.json`, run `npm install`, and commit the lockfile change. The next build regenerates every page and index from the new snapshot.

BCD data is provided by MDN under CC0-1.0. See the upstream repository for data governance and contribution guidelines.
