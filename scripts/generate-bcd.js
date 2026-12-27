#!/usr/bin/env node
/**
 * Generate the static Docusaurus content and browser-side data from BCD.
 *
 * The source of truth is the BCD GitHub checkout prepared by
 * scripts/prepare-bcd-source.js, with the published npm package as an offline
 * fallback. Generated directories are intentionally ignored by Git; CI runs
 * this script before every build so the site contains the complete dataset.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {spawnSync} = require('child_process');
const {compareVersions} = require('compare-versions');
let bcd;
let bcdSource = 'npm';
const {
  BROWSER_ORDER,
  computeCells,
} = require('../src/plugins/bcd/lib/support');
const {resolveSupport} = require('../src/plugins/bcd/lib/mirror');

const ROOT = path.resolve(__dirname, '..');
const BASE_URL = process.env.BCD_BASE_URL || '/compat-list/';
const GENERATED = path.join(ROOT, 'generated');
const FEATURE_DOCS = path.join(GENERATED, 'features');
const BROWSER_DOCS = path.join(GENERATED, 'browsers');
const STATIC_FEATURES = path.join(ROOT, 'static', 'features');
const STATIC_BCD = path.join(ROOT, 'static', 'bcd');

const DATA_FOLDERS = [
  'api',
  'css',
  'html',
  'http',
  'javascript',
  'manifests',
  'mathml',
  'mediatypes',
  'svg',
  'webassembly',
  'webdriver',
  'webextensions',
];

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// This is the same merge operation used by BCD's own index.js. Keeping it here
// lets us read the GitHub JSON files directly instead of relying on the npm
// package's pre-merged data.json (which can lag the GitHub main branch).
function mergePlain(target, source, feature = '') {
  for (const [key, value] of Object.entries(source)) {
    if (Object.prototype.hasOwnProperty.call(target, key)) {
      if (key === '__compat') throw new Error(`Duplicate BCD compat entry at ${feature}${key}`);
      if (isPlainObject(target[key]) && isPlainObject(value)) {
        mergePlain(target[key], value, `${feature}${feature ? '.' : ''}${key}`);
      } else {
        target[key] = value;
      }
    } else {
      target[key] = value;
    }
  }
}

function addSourceFiles(node, sourceFile) {
  if (!node || typeof node !== 'object') return;
  if (!Array.isArray(node) && node.__compat) node.__compat.source_file = sourceFile;
  for (const [key, value] of Object.entries(node)) {
    if (key !== '__compat' && value && typeof value === 'object') {
      addSourceFiles(value, sourceFile);
    }
  }
}

function jsonFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const filePath = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...jsonFiles(filePath));
    else if (entry.isFile() && entry.name.endsWith('.json')) files.push(filePath);
  }
  return files.sort();
}

function loadGithubBcd(sourceDir) {
  const packageJson = JSON.parse(fs.readFileSync(path.join(sourceDir, 'package.json'), 'utf8'));
  let sourceCommit = null;
  try {
    sourceCommit = spawnSync('git', ['-C', sourceDir, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).stdout.trim() || null;
  } catch {
    // A source directory supplied without .git is still valid input.
  }
  const result = {
    __meta: {
      version: packageJson.version || 'unknown',
      timestamp: null,
      sourceCommit,
    },
    browsers: {},
  };
  for (const folder of [...DATA_FOLDERS, 'browsers']) {
    for (const filePath of jsonFiles(path.join(sourceDir, folder))) {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const sourceFile = path.relative(sourceDir, filePath).split(path.sep).join('/');
      addSourceFiles(raw, sourceFile);
      mergePlain(result, raw);
    }
  }
  return result;
}

function loadBcd() {
  const sourceDir = process.env.BCD_SOURCE_DIR
    ? path.resolve(process.env.BCD_SOURCE_DIR)
    : path.join(ROOT, '.cache', 'bcd-source');
  if (fs.existsSync(path.join(sourceDir, 'package.json')) && fs.existsSync(path.join(sourceDir, 'api'))) {
    bcdSource = 'github';
    return loadGithubBcd(sourceDir);
  }
  bcdSource = 'npm';
  // eslint-disable-next-line global-require, import/no-dynamic-require
  return require('@mdn/browser-compat-data');
}

const STATUS_LABELS = {
  yes: 'Supported',
  partial: 'Partial',
  flag: 'Behind a flag',
  no: 'Not supported',
  removed: 'Removed',
  unknown: 'Unknown',
  mirror: 'Mirrored',
};
const STATUS_ORDER = ['yes', 'partial', 'flag', 'no', 'removed', 'unknown', 'mirror'];

const sampleArg = process.argv.find((arg) => arg === '--sample' || arg.startsWith('--sample='));
const sampleCount = sampleArg
  ? Number(sampleArg.includes('=') ? sampleArg.split('=')[1] : 250) || 250
  : null;

function resetDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"'{}]/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
    '{': '&#123;',
    '}': '&#125;',
  }[char]));
}

function display(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) return value.map(display).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

// BCD notes often contain a small amount of HTML. For the readable table we
// use plain text; the complete, untouched notes remain in the raw JSON block.
function plainText(value) {
  return display(value)
    .replace(/<\/?(?:code|a|strong|em|span|div|p|br|ul|li|ol)[^>]*>/gi, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function externalLink(url, label) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
    return `<span>${escapeHtml(display(url))}</span>`;
  }
  return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label || url)}</a>`;
}

function sourceLink(sourceFile) {
  if (!sourceFile) return '<span>—</span>';
  return externalLink(
    `https://github.com/mdn/browser-compat-data/blob/main/${sourceFile}`,
    sourceFile,
  );
}

function versionText(value) {
  if (value === true) return 'Yes';
  if (value === false) return 'No';
  return display(value);
}

function statusLabel(cell) {
  if (cell.status === 'yes' && cell.versionAdded === 'preview') return 'Preview';
  return STATUS_LABELS[cell.status] || cell.status;
}

function statusBadge(cell) {
  const status = STATUS_ORDER.includes(cell.status) ? cell.status : 'unknown';
  return `<span class="bcd-status bcd-status-${status}">${escapeHtml(statusLabel(cell))}</span>`;
}

function browserName(id) {
  return bcd.browsers[id]?.name || id;
}

function statementText(statement, index) {
  const bits = [`${index + 1}. added ${versionText(statement.version_added)}`];
  if (statement.version_removed !== undefined) {
    bits.push(`removed ${versionText(statement.version_removed)}`);
  }
  if (statement.version_last !== undefined) {
    bits.push(`last ${versionText(statement.version_last)}`);
  }
  if (statement.partial_implementation) bits.push('partial');
  if (statement.prefix) bits.push(`prefix ${statement.prefix}`);
  if (statement.alternative_name) bits.push(`alternative ${statement.alternative_name}`);
  if (statement.flags?.length) {
    bits.push(`flags ${statement.flags.map((flag) => `${flag.type || ''} ${flag.name || ''}`.trim()).join(', ')}`);
  }
  if (statement.notes) bits.push(plainText(statement.notes));
  return bits.join('; ');
}

function cellDetails(cell) {
  const parts = [];
  if (cell.mirrored) parts.push(`Mirrored from ${browserName(cell.mirrorOf)}`);
  if (cell.partial) parts.push('Partial implementation');
  if (cell.prefix) parts.push(`Prefix: ${cell.prefix}`);
  if (cell.alternativeName) parts.push(`Alternative name: ${cell.alternativeName}`);
  if (cell.flags.length) {
    parts.push(`Flags: ${cell.flags.map((flag) => `${flag.type || ''} ${flag.name || ''}${flag.details ? ` (${flag.details})` : ''}`.trim()).join(', ')}`);
  }
  if (cell.notes.length) parts.push(...cell.notes.map(plainText));
  if (cell.statements.length > 1) {
    parts.push(`History: ${cell.statements.map(statementText).join(' | ')}`);
  }
  return parts.length ? escapeHtml(parts.join(' ')) : '<span>—</span>';
}

function renderSupportTable(cells) {
  const rows = BROWSER_ORDER.map((id) => {
    const cell = cells[id];
    return `<tr class="bcd-row-${escapeHtml(cell.status)}">
      <th scope="row">${escapeHtml(browserName(id))}<br /><code>${escapeHtml(id)}</code></th>
      <td>${statusBadge(cell)}</td>
      <td>${escapeHtml(versionText(cell.versionAdded))}</td>
      <td>${escapeHtml(versionText(cell.versionRemoved))}</td>
      <td>${cellDetails(cell)}</td>
    </tr>`;
  }).join('\n');
  return `<table class="bcd-support-table">
  <thead><tr><th>Browser</th><th>Current support</th><th>Added</th><th>Removed</th><th>Details and history</th></tr></thead>
  <tbody>${rows}</tbody>
</table>`;
}

function renderMetadata(record) {
  const compat = record.compat;
  const status = compat.status || {};
  const statusBits = [
    status.experimental ? 'Experimental' : null,
    status.deprecated ? 'Deprecated' : null,
    status.standard_track === false ? 'Not standard track' : null,
  ].filter(Boolean);
  const specs = Array.isArray(compat.spec_url) ? compat.spec_url : [compat.spec_url];
  const tags = Array.isArray(compat.tags) ? compat.tags : (compat.tags ? [compat.tags] : []);
  return `<table class="bcd-meta-table"><tbody>
    <tr><th>BCD path</th><td><code>${escapeHtml(record.id)}</code></td></tr>
    <tr><th>Category</th><td><code>${escapeHtml(record.category)}</code></td></tr>
    <tr><th>Source file</th><td>${sourceLink(record.sourceFile)}</td></tr>
    <tr><th>MDN</th><td>${externalLink(compat.mdn_url, compat.mdn_url || 'Not provided')}</td></tr>
    <tr><th>Specification</th><td>${specs.filter(Boolean).map((url) => externalLink(url)).join('<br />') || '<span>—</span>'}</td></tr>
    <tr><th>Tags</th><td>${tags.length ? tags.map((tag) => `<code>${escapeHtml(tag)}</code>`).join(' ') : '<span>—</span>'}</td></tr>
    <tr><th>Status</th><td>${statusBits.length ? escapeHtml(statusBits.join(' · ')) : 'Stable / standard track'}</td></tr>
  </tbody></table>`;
}

function frontMatter(title, description, slug) {
  return `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\nslug: "/${slug}"\n---\n`;
}

function rawDetails(value, label) {
  // Keep the complete object without pretty-printing 21k pages into hundreds
  // of megabytes. The downloadable full JSON and compact indexes remain available.
  const json = JSON.stringify(value) || 'null';
  return `<details class="bcd-raw-data">
<summary>${escapeHtml(label)}</summary>
<pre><code>${escapeHtml(json)}</code></pre>
</details>`;
}

function renderFeature(record, cells) {
  const counts = Object.fromEntries(STATUS_ORDER.map((status) => [status, 0]));
  for (const id of BROWSER_ORDER) counts[cells[id].status] = (counts[cells[id].status] || 0) + 1;
  const usable = counts.yes + counts.partial + counts.flag;
  const actions = `<p class="bcd-actions"><Link to="/search">Search all features</Link> · <Link to="/compare?feature=${escapeHtml(record.slug)}">Compare this feature</Link> · <Link to="/browsers">Browser guide</Link></p>`;
  return `${frontMatter(record.id, `Browser compatibility for ${record.id}`, record.slug)}
import Link from '@docusaurus/Link';

<h1>${escapeHtml(record.id)}</h1>

<p class="bcd-lead">Browser compatibility data for <code>${escapeHtml(record.id)}</code>, including every browser and every support statement published by MDN browser-compat-data.</p>

${actions}

<p><strong>At a glance:</strong> ${usable} of ${BROWSER_ORDER.length} browsers support this feature (including partial or flagged support). ${counts.partial} partial, ${counts.flag} behind a flag, ${counts.no + counts.removed} unsupported or removed, and ${counts.unknown + counts.mirror} unknown.</p>

<h2>Browser support</h2>

${renderSupportTable(cells)}

<h2>Metadata</h2>

${renderMetadata(record)}

${rawDetails(record.compat, 'Raw BCD compatibility object (complete data)')}

${actions}
`;
}

function withBaseUrl(to) {
  const base = BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`;
  if (to === '/') return base;
  const match = to.match(/^([^?#]*)(.*)$/);
  let pathname = match[1];
  const suffix = match[2];
  // Directory indexes make clean URLs work on GitHub Pages and static servers.
  if (!pathname.endsWith('/') && !path.extname(pathname)) pathname += '/';
  const relativePath = pathname.startsWith('/') ? pathname.slice(1) : pathname;
  return `${base}${relativePath}${suffix}`;
}

function renderStaticFeature(record, cells) {
  // Reuse the exact same body as the MDX renderer, then replace its small
  // set of internal Link components with ordinary static anchors. This keeps
  // the HTML and JSON representations of a feature in sync.
  const markdown = renderFeature(record, cells);
  const linkPattern = new RegExp('<Link to="([^"]+)">([^<]+)</' + 'Link>', 'g');
  const body = markdown.slice(markdown.indexOf('<h1>'))
    .replace(linkPattern, (match, to, label) => (
      `<a href="${escapeHtml(withBaseUrl(to))}">${label}</a>`
    ));
  const title = `${record.id} · BCD Compat`;
  const description = `Browser compatibility for ${record.id}, with support in every MDN BCD browser.`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="icon" href="${escapeHtml(withBaseUrl('/img/favicon.svg'))}" />
  <link rel="stylesheet" href="${escapeHtml(withBaseUrl('/bcd-static.css'))}" />
</head>
<body class="bcd-static-body">
  <header class="bcd-static-header">
    <div class="bcd-static-header-inner">
      <a class="bcd-static-brand" href="${escapeHtml(withBaseUrl('/'))}">BCD Compat</a>
      <nav aria-label="Main navigation">
        <a href="${escapeHtml(withBaseUrl('/features'))}">Features</a>
        <a href="${escapeHtml(withBaseUrl('/browsers'))}">Browsers</a>
        <a href="${escapeHtml(withBaseUrl('/search'))}">Search</a>
        <a href="${escapeHtml(withBaseUrl('/compare'))}">Compare</a>
        <a href="${escapeHtml(withBaseUrl('/stats'))}">Stats</a>
      </nav>
    </div>
  </header>
  <main class="bcd-page">
    <p><a href="${escapeHtml(withBaseUrl('/features'))}">← All features</a></p>
    ${body}
  </main>
  <footer class="bcd-static-footer">
    <span>Data: <a href="https://github.com/mdn/browser-compat-data">MDN browser-compat-data</a> ${escapeHtml(bcd.__meta?.version || '')}</span>
    <a href="${escapeHtml(withBaseUrl('/bcd/full-data.json'))}" download>Download full JSON</a>
  </footer>
</body>
</html>
`;
}

function collectRecords() {
  const records = [];
  const seen = new Set();

  function walk(node, pathParts, inheritedSource) {
    if (!node || typeof node !== 'object') return;
    let sourceFile = inheritedSource;
    if (!Array.isArray(node) && node.__compat) {
      sourceFile = node.__compat.source_file || sourceFile;
      const id = pathParts.join('.');
      if (seen.has(id)) throw new Error(`Duplicate BCD feature path: ${id}`);
      seen.add(id);
      records.push({
        id,
        path: [...pathParts],
        category: pathParts[0],
        name: pathParts[pathParts.length - 1],
        compat: node.__compat,
        sourceFile: sourceFile || '',
      });
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === '__compat') continue;
      if (value && typeof value === 'object') walk(value, [...pathParts, key], sourceFile);
    }
  }

  for (const folder of DATA_FOLDERS) {
    if (bcd[folder]) walk(bcd[folder], [folder], null);
  }
  records.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return records;
}

function baseSlug(record) {
  const value = record.path.join('-')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return value || 'feature';
}

function assignSlugs(records) {
  const groups = new Map();
  for (const record of records) {
    const slug = baseSlug(record);
    record.baseSlug = slug;
    if (!groups.has(slug)) groups.set(slug, []);
    groups.get(slug).push(record);
  }
  for (const [slug, group] of groups) {
    for (const record of group) {
      record.slug = group.length === 1
        ? slug
        : `${slug}-${crypto.createHash('sha1').update(record.id).digest('hex').slice(0, 8)}`;
    }
  }
}

function emptyCounts() {
  return Object.fromEntries(STATUS_ORDER.map((status) => [status, 0]));
}

function compactCell(cell) {
  // [status, versionAdded] keeps the search index small.
  return [cell.status, cell.versionAdded ?? null];
}

function comparisonTuple(cell) {
  // The comparison index carries every field needed by the matrix without
  // duplicating each feature's raw compat object in a separate file.
  return [
    cell.status,
    cell.versionAdded ?? null,
    cell.versionRemoved ?? null,
    cell.partial,
    cell.mirrored,
    cell.mirrorOf ?? null,
  ];
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, JSON.stringify(value));
}

function renderBrowserIndex(browsers, stats) {
  const rows = BROWSER_ORDER.map((id) => {
    const browser = browsers[id];
    const browserStats = stats.browsers[id];
    const coverage = browserStats.total ? ((browserStats.supported / browserStats.total) * 100).toFixed(1) : '0.0';
    return `<tr><th scope="row"><Link to="/browsers/${escapeHtml(id)}">${escapeHtml(browser.name)}</Link></th><td><code>${escapeHtml(id)}</code></td><td>${escapeHtml(browser.type)}</td><td>${browserStats.supported} / ${browserStats.total}</td><td>${coverage}%</td></tr>`;
  }).join('\n');
  return `${frontMatter('Browsers', 'Browser metadata, releases, and compatibility coverage', '')}
import Link from '@docusaurus/Link';

<h1>Browsers</h1>

<p>Every browser tracked by MDN browser-compat-data, with release history and compatibility coverage. Select a browser for its complete release table and raw metadata.</p>

<p class="bcd-actions"><Link to="/features">All features</Link> · <Link to="/compare">Compare features and browsers</Link> · <Link to="/stats">Statistics</Link></p>

<table class="bcd-browser-table">
<thead><tr><th>Browser</th><th>ID</th><th>Type</th><th>Supported entries</th><th>Coverage</th></tr></thead>
<tbody>${rows}</tbody>
</table>
`;
}

function renderBrowserDoc(id, browser, browserStats) {
  const releases = Object.entries(browser.releases || {}).sort((a, b) => {
    try {
      return compareVersions(a[0], b[0]);
    } catch {
      return a[0].localeCompare(b[0], undefined, {numeric: true});
    }
  });
  const releaseRows = releases.map(([version, release]) => `<tr>
    <th scope="row">${escapeHtml(version)}</th>
    <td>${escapeHtml(display(release.release_date))}</td>
    <td>${escapeHtml(display(release.status))}</td>
    <td>${escapeHtml(display(release.engine))}</td>
    <td>${escapeHtml(display(release.engine_version))}</td>
    <td>${externalLink(release.release_notes, release.release_notes || '—')}</td>
  </tr>`).join('\n');
  const counts = STATUS_ORDER.map((status) => `<tr><th>${escapeHtml(STATUS_LABELS[status])}</th><td>${browserStats.counts[status] || 0}</td></tr>`).join('');
  const coverage = browserStats.total ? ((browserStats.supported / browserStats.total) * 100).toFixed(1) : '0.0';
  return `${frontMatter(browser.name, `${browser.name} browser metadata and BCD compatibility coverage`, id)}
import Link from '@docusaurus/Link';

<h1>${escapeHtml(browser.name)}</h1>

<p class="bcd-lead"><code>${escapeHtml(id)}</code> · ${escapeHtml(browser.type)} · ${escapeHtml(browserStats.supported)} of ${browserStats.total} BCD entries supported (${coverage}%).</p>

<p class="bcd-actions"><Link to="/browsers">All browsers</Link> · <Link to="/compare?browser=${escapeHtml(id)}">Compare this browser</Link> · <Link to="/stats">Statistics</Link></p>

<h2>Browser metadata</h2>

<table class="bcd-meta-table"><tbody>
  <tr><th>Name</th><td>${escapeHtml(browser.name)}</td></tr>
  <tr><th>ID</th><td><code>${escapeHtml(id)}</code></td></tr>
  <tr><th>Type</th><td>${escapeHtml(browser.type)}</td></tr>
  <tr><th>Preview channel</th><td>${escapeHtml(display(browser.preview_name))}</td></tr>
  <tr><th>Preference URL</th><td>${externalLink(browser.pref_url, browser.pref_url || '—')}</td></tr>
  <tr><th>Accepts flags</th><td>${browser.accepts_flags ? 'Yes' : 'No'}</td></tr>
  <tr><th>Accepts WebExtensions</th><td>${browser.accepts_webextensions ? 'Yes' : 'No'}</td></tr>
  <tr><th>Release count</th><td>${releases.length}</td></tr>
</tbody></table>

<h2>Compatibility coverage</h2>

<table class="bcd-meta-table"><tbody><tr><th>Supported (including partial and flagged)</th><td>${browserStats.supported} / ${browserStats.total} (${coverage}%)</td></tr>${counts}</tbody></table>

<h2>Releases</h2>

<table class="bcd-release-table">
<thead><tr><th>Version</th><th>Date</th><th>Status</th><th>Engine</th><th>Engine version</th><th>Release notes</th></tr></thead>
<tbody>${releaseRows || '<tr><td colspan="6">No releases published</td></tr>'}</tbody>
</table>

${rawDetails(browser, 'Raw BCD browser object (complete data)')}
`;
}

function main() {
  bcd = loadBcd();
  console.log(`Loaded BCD ${bcd.__meta?.version || ''} from ${bcdSource === 'github' ? 'GitHub source' : 'npm package'}…`);
  const allRecords = collectRecords();
  assignSlugs(allRecords);
  const records = sampleCount ? allRecords.slice(0, sampleCount) : allRecords;
  console.log(`Found ${allRecords.length} BCD entries; generating ${records.length}.`);

  fs.rmSync(FEATURE_DOCS, {recursive: true, force: true});
  resetDir(STATIC_FEATURES);
  resetDir(BROWSER_DOCS);
  resetDir(STATIC_BCD);

  const browsers = bcd.browsers;
  const browserStats = Object.fromEntries(BROWSER_ORDER.map((id) => [id, {
    name: browsers[id]?.name || id,
    type: browsers[id]?.type || 'unknown',
    total: 0,
    supported: 0,
    counts: emptyCounts(),
  }]));
  const categoryStats = {};
  const searchIndex = [];
  const comparisonIndex = [];

  for (let index = 0; index < records.length; index += 1) {
    const record = records[index];
    const {support: resolvedSupport, mirrorTargets} = resolveSupport(record.compat.support, browsers);
    // BCD's public build adds an explicit unsupported IE statement when Edge
    // is present (except for WebExtensions, which IE does not accept).
    if (!record.id.startsWith('webextensions.')
      && browsers.ie && !browsers.ie.accepts_webextensions
      && resolvedSupport.edge && !resolvedSupport.ie) {
      resolvedSupport.ie = {version_added: false};
    }
    const cells = computeCells({...record.compat, support: resolvedSupport}, BROWSER_ORDER, browsers);
    for (const [browser, target] of Object.entries(mirrorTargets)) {
      if (cells[browser]) {
        cells[browser].mirrored = true;
        cells[browser].mirrorOf = target;
      }
    }
    const compactSupport = {};
    const comparisonSupport = {};
    for (const id of BROWSER_ORDER) {
      const cell = cells[id];
      compactSupport[id] = compactCell(cell);
      comparisonSupport[id] = comparisonTuple(cell);
      const browserStat = browserStats[id];
      browserStat.total += 1;
      browserStat.counts[cell.status] = (browserStat.counts[cell.status] || 0) + 1;
      if (['yes', 'partial', 'flag'].includes(cell.status)) browserStat.supported += 1;
    }
    if (!categoryStats[record.category]) categoryStats[record.category] = { count: 0 };
    categoryStats[record.category].count += 1;

    comparisonIndex.push({
      id: record.id,
      slug: record.slug,
      category: record.category,
      sourceFile: record.sourceFile,
      support: comparisonSupport,
    });
    const staticFeatureDir = path.join(STATIC_FEATURES, record.slug);
    fs.mkdirSync(staticFeatureDir, {recursive: true});
    fs.writeFileSync(path.join(staticFeatureDir, 'index.html'), renderStaticFeature(record, cells));
    searchIndex.push({
      id: record.id,
      slug: record.slug,
      category: record.category,
      sourceFile: record.sourceFile,
      tags: Array.isArray(record.compat.tags) ? record.compat.tags : (record.compat.tags ? [record.compat.tags] : []),
      support: compactSupport,
    });

    if ((index + 1) % 1000 === 0 || index + 1 === records.length) {
      console.log(`  ${index + 1}/${records.length}`);
    }
  }

  for (const id of BROWSER_ORDER) {
    if (!browsers[id]) continue;
    fs.writeFileSync(path.join(BROWSER_DOCS, `${id}.md`), renderBrowserDoc(id, browsers[id], browserStats[id]));
  }
  fs.writeFileSync(path.join(BROWSER_DOCS, 'index.md'), renderBrowserIndex(browsers, { browsers: browserStats }));

  const stats = {
    version: bcd.__meta?.version || 'unknown',
    timestamp: bcd.__meta?.timestamp || null,
    featureCount: records.length,
    browserCount: BROWSER_ORDER.length,
    categories: categoryStats,
    browsers: browserStats,
  };
  const browserData = Object.fromEntries(BROWSER_ORDER.map((id) => [id, {
    id,
    ...browsers[id],
    stats: browserStats[id],
  }]));
  const manifest = {
    name: 'MDN browser-compat-data compatibility explorer',
    version: stats.version,
    sourceTimestamp: stats.timestamp,
    generatedAt: new Date().toISOString(),
    featureCount: records.length,
    browserCount: BROWSER_ORDER.length,
    source: 'https://github.com/mdn/browser-compat-data',
    sourceType: bcdSource,
    sourceCommit: bcd.__meta?.sourceCommit || null,
    sample: Boolean(sampleCount),
  };

  writeJson(path.join(STATIC_BCD, 'search-index.json'), searchIndex);
  writeJson(path.join(STATIC_BCD, 'comparison-index.json'), comparisonIndex);
  writeJson(path.join(STATIC_BCD, 'stats.json'), stats);
  writeJson(path.join(STATIC_BCD, 'browsers.json'), browserData);
  writeJson(path.join(STATIC_BCD, 'manifest.json'), manifest);
  writeJson(path.join(STATIC_BCD, 'full-data.json'), bcd);
  const staticCss = ['src/css/custom.css', 'src/css/static.css']
    .map((file) => fs.readFileSync(path.join(ROOT, file), 'utf8'))
    .join('\n');
  fs.writeFileSync(path.join(ROOT, 'static', 'bcd-static.css'), staticCss);
  fs.writeFileSync(path.join(ROOT, 'static', '.nojekyll'), '');

  console.log(`Generated ${records.length} feature pages, ${BROWSER_ORDER.length} browser pages, and static JSON data.`);
  console.log(`Output: ${path.relative(ROOT, GENERATED)} and ${path.relative(ROOT, STATIC_BCD)}`);
}

main();
