/**
 * Writes the generated static assets for a build:
 *
 *   /api/entry/<path>.json        full view model (including the raw BCD source)
 *   /api/browsers/<id>.json       browser profile (releases + coverage)
 *   /api/browser-features/<id>.json  compact per browser feature list
 *   /api/search-index.json        compact index used by search & autocomplete
 *   /api/paths.json               every BCD identifier published by the site
 *   /api/stats.json               aggregated dataset statistics
 *   /api/index.json               small manifest describing the API
 *
 * Everything is written into the *output* directory (never into `static/`) so
 * that ~21k generated files never end up in git.
 */
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const {BROWSER_IDS, BROWSERS, CATEGORIES} = require('./model');
const {buildBrowserViewModel, buildBrowserSlices, buildStatsViewModel} = require('./site');
const {buildEntryViewModel} = require('./viewmodel');

async function pool(items, limit, worker) {
  let index = 0;
  const runners = new Array(Math.min(limit, items.length)).fill(0).map(async () => {
    while (index < items.length) {
      const current = index;
      index += 1;
      await worker(items[current], current);
    }
  });
  await Promise.all(runners);
}

async function writeJson(filePath, data) {
  await fsp.mkdir(path.dirname(filePath), {recursive: true});
  await fsp.writeFile(filePath, JSON.stringify(data));
}

function stripRaw(viewModel) {
  if (!viewModel) return viewModel;
  const {raw, rawChildren, ...rest} = viewModel;
  return rest;
}

/**
 * @param {object} bcd
 * @param {string} outDir directory that will be served as the site root
 * @param {object} overview result of site.getOverview()
 * @param {number} concurrency
 */
async function writeApi(bcd, outDir, overview, concurrency = 24) {
  const apiDir = path.join(outDir, 'api');
  const stats = buildStatsViewModel(bcd);
  const started = Date.now();

  // Small files first: they are read instantly by the UI.
  await fsp.mkdir(path.join(apiDir, 'entry'), {recursive: true});
  await fsp.mkdir(path.join(apiDir, 'browsers'), {recursive: true});
  await fsp.mkdir(path.join(apiDir, 'browser-features'), {recursive: true});

  await Promise.all([
    writeJson(
      path.join(apiDir, 'search-index.json'),
      overview.searchEntries.map(([p, , category, mask, flags]) => [p, category, mask, flags]),
    ),
    writeJson(path.join(apiDir, 'paths.json'), overview.paths),
    writeJson(path.join(apiDir, 'stats.json'), stats),
    writeJson(path.join(apiDir, 'index.json'), {
      name: 'browser-compat-data explorer API',
      generatedAt: new Date().toISOString(),
      bcd: stats.meta,
      counts: stats.counts,
      browsers: BROWSERS.map(({id, name, group}) => ({id, name, group})),
      categories: CATEGORIES.map(({id, label}) => ({id, label})),
      endpoints: {
        entry: '/api/entry/<dot.path>.json',
        browser: '/api/browsers/<browser>.json',
        browserFeatures: '/api/browser-features/<browser>.json',
        searchIndex: '/api/search-index.json',
        paths: '/api/paths.json',
        stats: '/api/stats.json',
      },
    }),
  ]);

  await Promise.all(
    BROWSER_IDS.map(async (browserId) => {
      const profile = buildBrowserViewModel(bcd, browserId);
      await writeJson(path.join(apiDir, 'browsers', `${browserId}.json`), profile);
    }),
  );

  const slices = buildBrowserSlices(bcd, new Map(overview.paths.map((p, i) => [p, i])));
  await Promise.all(
    BROWSER_IDS.map(async (browserId) => {
      const profile = buildBrowserViewModel(bcd, browserId);
      const releases = profile.releases.map((r) => [r.version, r.date, r.status]);
      await writeJson(path.join(apiDir, 'browser-features', `${browserId}.json`), {
        browser: browserId,
        name: profile.name,
        releases,
        features: slices[browserId],
      });
    }),
  );

  await pool(overview.paths, concurrency, async (entryPath) => {
    const viewModel = buildEntryViewModel(bcd, entryPath, {includeRaw: true});
    if (!viewModel) return;
    await writeJson(path.join(apiDir, 'entry', `${entryPath}.json`), viewModel);
  });

  return {durationMs: Date.now() - started, files: overview.paths.length + BROWSER_IDS.length * 2 + 5};
}

module.exports = {writeApi, writeJson, pool, stripRaw};
