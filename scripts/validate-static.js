const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const buildDir = path.join(root, 'build');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src', 'generated', 'manifest.json'), 'utf8'));
const features = JSON.parse(fs.readFileSync(path.join(root, 'static', 'data', 'features.json'), 'utf8'));
const bcd = require('@mdn/browser-compat-data');
const missing = [];

// Independently walk the upstream objects and compare IDs with the generated
// index. This catches skipped grouping nodes as well as missing leaf pages.
const expectedIds = new Set();
const isObject = (value) => value && typeof value === 'object' && !Array.isArray(value);
function walkUpstream(section, keyPath, node) {
  expectedIds.add([section, ...keyPath].join('/'));
  for (const [key, value] of Object.entries(node)) {
    if (!key.startsWith('__') && isObject(value)) walkUpstream(section, [...keyPath, key], value);
  }
}
for (const [section, collection] of Object.entries(bcd)) {
  if (section === 'browsers' || section.startsWith('__') || !isObject(collection)) continue;
  for (const [key, node] of Object.entries(collection)) {
    if (isObject(node)) walkUpstream(section, [key], node);
  }
}
const actualIds = new Set(features.map((feature) => feature.id));
for (const id of expectedIds) if (!actualIds.has(id)) missing.push(`missing upstream feature: ${id}`);
for (const id of actualIds) if (!expectedIds.has(id)) missing.push(`unexpected generated feature: ${id}`);

function outputPath(url) {
  const clean = url.split(/[?#]/)[0].replace(/^\/+/, '');
  if (clean.endsWith('/')) return path.join(buildDir, clean, 'index.html');
  return path.join(buildDir, clean);
}

function check(url, label) {
  const file = outputPath(url);
  if (!fs.existsSync(file)) missing.push(`${label}: ${url} -> ${path.relative(root, file)}`);
}

const featureUrls = new Set();
for (const feature of features) {
  if (featureUrls.has(feature.url)) missing.push(`duplicate feature URL: ${feature.url}`);
  featureUrls.add(feature.url);
  check(feature.url, 'feature');
}
for (const browser of manifest.browsers) check(browser.url, 'browser');
for (const section of manifest.sections) check(section.url, 'section');
for (const file of ['bcd.json', 'features.json', 'search-index.json', 'browsers.json', 'manifest.json']) {
  check(`/data/${file}`, 'data');
}
check('/docs-standalone.css', 'stylesheet');
check('/img/logo.svg', 'logo');
check('/favicon.svg', 'favicon');
check('/sitemap.xml', 'sitemap');
check('/robots.txt', 'robots');

// Docusaurus Link adds trailing slashes to internal routes. JSON files must
// remain file URLs, so guard the app-rendered pages against that regression.
const appHtmlFiles = [
  'index.html', '404.html', 'explore/index.html', 'compare/index.html',
  'browsers/index.html', 'data/index.html', 'docs/index.html',
  'docs/about/index.html', 'docs/metadata/index.html', 'docs/browsers/index.html',
  ...manifest.sections.map((section) => `docs/${section.id}/index.html`),
];
for (const relativeFile of appHtmlFiles) {
  const file = path.join(buildDir, relativeFile);
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  for (const match of html.matchAll(/href="([^"]+\.json\/[^"]*)"/g)) {
    missing.push(`JSON link has a trailing slash in ${relativeFile}: ${match[1]}`);
  }
}

if (missing.length) {
  console.error(`Static validation failed: ${missing.length} missing output files.`);
  console.error(missing.slice(0, 30).join('\n'));
  process.exit(1);
}

const htmlCount = features.length;
console.log(`Static validation passed: ${htmlCount.toLocaleString('en-US')} feature reports, ${manifest.browserCount} browser pages, and all data downloads exist in build/.`);
