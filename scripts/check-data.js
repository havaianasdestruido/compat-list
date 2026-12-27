#!/usr/bin/env node
/**
 * Sanity checks for the generated data model.
 *
 * Run with `npm run lint:data`. Exits non-zero when something looks wrong, so
 * it can gate a build or a pull request.
 */
const assert = require('node:assert');
const bcd = require('@mdn/browser-compat-data');
const {CATEGORIES, BROWSER_IDS, BROWSERS} = require('../plugins/bcd-data/model');
const {getOverview, buildBrowserViewModel, buildStatsViewModel} = require('../plugins/bcd-data/site');
const {buildEntryViewModel} = require('../plugins/bcd-data/viewmodel');
const serverData = require('../plugins/bcd-data/server-data');
const {stripRaw} = require('../plugins/bcd-data/write-api');

const checks = [];
function check(name, fn) {
  try {
    fn();
    checks.push([name, 'ok']);
  } catch (error) {
    checks.push([name, error.message]);
  }
}

const overview = getOverview(bcd);

check('data set has entries', () => {
  assert.ok(overview.entryCount > 15000, `only ${overview.entryCount} entries`);
  assert.ok(overview.paths.length >= overview.entryCount);
});

check('every category is present', () => {
  for (const category of CATEGORIES) {
    assert.ok(bcd[category.id], `missing category ${category.id}`);
    assert.ok(overview.categoryStats[category.id].entries > 0, `no entries in ${category.id}`);
  }
});

check('all browsers have releases', () => {
  for (const id of BROWSER_IDS) {
    const releases = Object.keys(bcd.browsers?.[id]?.releases || {});
    assert.ok(releases.length > 0, `no releases for ${id}`);
    const profile = buildBrowserViewModel(bcd, id);
    assert.equal(profile.id, id);
    assert.ok(profile.coverage.length === CATEGORIES.length);
  }
});

check('view model of api.AbortController', () => {
  const vm = stripRaw(buildEntryViewModel(bcd, 'api.AbortController'));
  assert.equal(vm.path, 'api.AbortController');
  assert.equal(vm.category, 'api');
  assert.equal(vm.kind, 'entry');
  assert.ok(vm.support.chrome[0].a, 'chrome statement has no version');
  assert.ok(vm.support.safari.length >= 1);
  assert.ok(vm.summary.applicable > 10, 'applicable browser count looks wrong');
  assert.ok(vm.summary.full + vm.summary.partial + vm.summary.none + vm.summary.unknown === vm.summary.applicable);
  assert.ok(vm.children.some((child) => child.path === 'api.AbortController.abort'));
  assert.ok(!('raw' in vm));
});

check('container nodes have no support data', () => {
  const vm = buildEntryViewModel(bcd, 'css.properties');
  assert.ok(vm, 'css.properties missing');
  assert.equal(vm.kind, 'container');
  assert.equal(vm.summary, null);
  assert.ok(vm.children.length > 100);
});

check('every path resolves to a view model', () => {
  const sample = overview.paths.filter((_, index) => index % 617 === 0);
  for (const path of sample) {
    const vm = buildEntryViewModel(bcd, path);
    assert.ok(vm, `no view model for ${path}`);
    assert.equal(vm.path, path);
  }
});

check('server side data access works', () => {
  const vm = serverData.getEntry('css.properties.display');
  assert.equal(vm.path, 'css.properties.display');
  assert.ok(serverData.getBrowser('chrome').releases.length > 50);
  assert.ok(serverData.getGlobalOverview().entryCount > 0);
  assert.ok(serverData.getBcd().__meta);
});

check('payload stays small', () => {
  const sizes = overview.paths
    .filter((_, index) => index % 101 === 0)
    .map((path) => JSON.stringify(stripRaw(buildEntryViewModel(bcd, path))).length);
  const average = sizes.reduce((sum, size) => sum + size, 0) / sizes.length;
  assert.ok(average < 6000, `average payload is ${Math.round(average)} bytes`);
});

check('statistics add up', () => {
  const stats = buildStatsViewModel(bcd);
  const sum = stats.categories.reduce((total, category) => total + category.entries, 0);
  assert.equal(sum, stats.counts.entries);
  assert.equal(stats.counts.entries + stats.counts.containers, stats.counts.nodes);
  assert.equal(stats.counts.browsers, BROWSERS.length);
});

let failed = 0;
for (const [name, result] of checks) {
  if (result !== 'ok') failed += 1;
  console.log(`${result === 'ok' ? '✓' : '✗'} ${name}${result === 'ok' ? '' : ` — ${result}`}`);
}
console.log(
  `\n${overview.entryCount} entries · ${overview.paths.length} pages · ${BROWSER_IDS.length} browsers · BCD ${bcd.__meta?.version}`,
);
process.exit(failed === 0 ? 0 : 1);
