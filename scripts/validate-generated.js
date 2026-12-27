#!/usr/bin/env node
/** Validate that the generated static artifact contains every BCD entry. */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
const manifest = readJson('static/bcd/manifest.json');
const search = readJson('static/bcd/search-index.json');
const comparison = readJson('static/bcd/comparison-index.json');
const browsers = readJson('static/bcd/browsers.json');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(manifest.featureCount === search.length, `Manifest/search count mismatch: ${manifest.featureCount} vs ${search.length}`);
assert(manifest.featureCount === comparison.length, `Manifest/comparison count mismatch: ${manifest.featureCount} vs ${comparison.length}`);
assert(new Set(search.map((entry) => entry.id)).size === search.length, 'Duplicate IDs in search index');
assert(new Set(search.map((entry) => entry.slug)).size === search.length, 'Duplicate slugs in search index');

const missing = [];
for (const entry of search) {
  const sourcePage = path.join(ROOT, 'static', 'features', entry.slug, 'index.html');
  const builtPage = path.join(ROOT, 'build', 'features', entry.slug, 'index.html');
  if (!fs.existsSync(sourcePage)) missing.push(`source:${entry.id}`);
  if (!fs.existsSync(builtPage)) missing.push(`build:${entry.id}`);
}
for (const id of Object.keys(browsers)) {
  if (!fs.existsSync(path.join(ROOT, 'build', 'browsers', id, 'index.html'))) missing.push(`browser:${id}`);
}
assert(missing.length === 0, `Missing generated pages (${missing.length}): ${missing.slice(0, 10).join(', ')}`);
assert(fs.existsSync(path.join(ROOT, 'build', 'bcd', 'full-data.json')), 'Missing full-data.json in build');
assert(fs.existsSync(path.join(ROOT, 'build', '.nojekyll')), 'Missing .nojekyll in build');

console.log(`Validated ${search.length} feature pages and ${Object.keys(browsers).length} browser pages in build/.`);
console.log(`BCD version ${manifest.version}; source ${manifest.sourceType}${manifest.sourceCommit ? ` at ${manifest.sourceCommit}` : ''}.`);
