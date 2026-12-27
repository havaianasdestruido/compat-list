/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcd = require('@mdn/browser-compat-data');

const ROOT = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(ROOT, 'docs');
const GENERATED_SRC_DIR = path.join(ROOT, 'src', 'generated');
const STATIC_DATA_DIR = path.join(ROOT, 'static', 'data');
const STATIC_DOCS_DIR = path.join(ROOT, 'static', 'docs');
const STANDALONE_CSS_PATH = path.join(ROOT, 'static', 'docs-standalone.css');
const BASE_URL = normalizeBaseUrl(process.env.BASE_URL || '/');

const SECTION_LABELS = {
  api: 'Web APIs',
  css: 'CSS',
  html: 'HTML',
  javascript: 'JavaScript',
  svg: 'SVG',
  webextensions: 'WebExtensions',
  http: 'HTTP',
  webdriver: 'WebDriver',
  webassembly: 'WebAssembly',
  mathml: 'MathML',
  manifests: 'Web app manifests',
  mediatypes: 'Media types',
};

const SECTION_DESCRIPTIONS = {
  api: 'Browser APIs, constructors, methods, events, and their individual support statements.',
  css: 'CSS at-rules, properties, selectors, and types — including values and edge cases.',
  html: 'HTML elements and global attributes, from dialog to data attributes.',
  javascript: 'JavaScript built-ins, grammar, operators, regular expressions, and statements.',
  svg: 'SVG elements and global attributes.',
  webextensions: 'Extension APIs, manifest keys, and match patterns.',
  http: 'HTTP methods, status codes, headers, and transport behaviors.',
  webdriver: 'WebDriver classic and BiDi commands and parameters.',
  webassembly: 'WebAssembly features, instructions, types, and integrations.',
  mathml: 'MathML elements, attributes, and attribute values.',
  manifests: 'Web app manifest members and their compatibility data.',
  mediatypes: 'Media type support and image format behavior.',
};

function normalizeBaseUrl(value) {
  const withLeadingSlash = value.startsWith('/') ? value : `/${value}`;
  return withLeadingSlash.endsWith('/') ? withLeadingSlash : `${withLeadingSlash}/`;
}

function withBase(url) {
  if (/^https?:\/\//.test(url)) return url;
  return `${BASE_URL}${url.replace(/^\//, '')}`;
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodeEntities(value) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return String(value).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] === '#') {
      const radix = entity[1].toLowerCase() === 'x' ? 16 : 10;
      const number = parseInt(entity.slice(radix === 16 ? 2 : 1), radix);
      return Number.isFinite(number) ? String.fromCodePoint(number) : match;
    }
    return named[entity.toLowerCase()] ?? match;
  });
}

function plainText(value) {
  return decodeEntities(
    String(value ?? '')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]*>/g, ''),
  ).replace(/\s+/g, ' ').trim();
}

function truncate(value, length = 180) {
  const text = plainText(value);
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

function slugify(value) {
  const slug = String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return (slug || 'item').slice(0, 140);
}

function hash(value) {
  return crypto.createHash('sha1').update(value).digest('hex').slice(0, 8);
}

function yamlString(value) {
  return JSON.stringify(String(value ?? ''));
}

function frontMatter(fields) {
  return `---\n${Object.entries(fields)
    .map(([key, value]) => `${key}: ${typeof value === 'boolean' ? value : yamlString(value)}`)
    .join('\n')}\n---\n\n`;
}

function asStatements(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value.filter(isObject) : [value];
}

function statementStatus(statement) {
  if (!statement || statement.version_added === undefined || statement.version_added === null) {
    return 'unknown';
  }
  if (statement.version_added === false) return 'not';
  if (statement.version_removed) return 'removed';
  if (statement.partial_implementation) return 'partial';
  if (Array.isArray(statement.flags) && statement.flags.length) return 'flag';
  if (statement.version_added === 'preview') return 'preview';
  return 'supported';
}

function chooseStatement(statements) {
  if (!statements.length) return null;
  const score = (statement) => {
    const status = statementStatus(statement);
    if (status === 'supported') return 5;
    if (status === 'flag') return 4;
    if (status === 'partial') return 3;
    if (status === 'preview') return 2;
    if (status === 'removed') return 1;
    if (status === 'not') return 0;
    return -1;
  };
  return [...statements].sort((a, b) => score(b) - score(a))[0];
}

function versionLabel(statement) {
  if (!statement || statement.version_added === undefined || statement.version_added === null) {
    return 'Unknown';
  }
  if (statement.version_added === false) return '—';
  if (statement.version_added === 'preview') return 'Preview';
  const version = String(statement.version_added);
  if (statement.version_removed) return `${version} → removed ${statement.version_removed}`;
  return version.startsWith('≤') || version.endsWith('+') ? version : `${version}+`;
}

const STATUS_LABELS = {
  supported: 'Supported',
  partial: 'Partial',
  not: 'Not supported',
  unknown: 'Unknown',
  flag: 'Behind a flag',
  preview: 'Preview',
  removed: 'Removed',
};

function supportSummary(compat) {
  const summary = { supported: 0, partial: 0, not: 0, unknown: 0, flag: 0, preview: 0, removed: 0 };
  const support = compat && isObject(compat.support) ? compat.support : {};
  for (const browser of browserIds) {
    const statements = asStatements(support[browser]);
    const status = statements.length ? statementStatus(chooseStatement(statements)) : 'unknown';
    summary[status] = (summary[status] || 0) + 1;
  }
  return summary;
}

function notesFor(statements) {
  return statements
    .map((statement) => plainText(statement.notes))
    .filter(Boolean);
}

function flagLabel(flag) {
  if (typeof flag === 'string') return flag;
  if (isObject(flag)) {
    return [flag.name, flag.type, flag.value_to_set].filter(Boolean).join(' · ') || JSON.stringify(flag);
  }
  return String(flag);
}

function statementDetails(statement) {
  const rows = [];
  const add = (label, value) => {
    if (value !== undefined && value !== null && value !== '') {
      rows.push(`<div><strong>${escapeHtml(label)}:</strong> ${escapeHtml(plainText(value))}</div>`);
    }
  };
  add('Added', statement.version_added === false ? 'No' : statement.version_added);
  add('Removed', statement.version_removed);
  add('Last supported', statement.version_last);
  add('Partial implementation', statement.partial_implementation ? 'Yes' : '');
  add('Alternative', statement.alternative_name);
  add('Prefix', statement.prefix);
  if (statement.impl_url) {
    rows.push(`<div><strong>Implementation:</strong> <a href="${escapeHtml(statement.impl_url)}">${escapeHtml(statement.impl_url)} ↗</a></div>`);
  }
  if (Array.isArray(statement.flags) && statement.flags.length) {
    rows.push(`<div><strong>Flags:</strong> ${statement.flags.map((flag) => `<code>${escapeHtml(flagLabel(flag))}</code>`).join(', ')}</div>`);
  }
  const notes = notesFor([statement]);
  if (notes.length) rows.push(`<div><strong>Notes:</strong> ${notes.map(escapeHtml).join(' ')}</div>`);
  return rows.length ? `<div class="statement-detail">${rows.join('')}</div>` : '';
}

function browserUrl(browser) {
  return withBase(`/docs/browsers/${browser.slug}/`);
}

function supportTable(compat) {
  const support = compat && isObject(compat.support) ? compat.support : {};
  const rows = browserRecords.map((browser) => {
    const statements = asStatements(support[browser.id]);
    const primary = chooseStatement(statements);
    const status = primary ? statementStatus(primary) : 'unknown';
    const hasExtraDetails = statements.length > 1 || statements.some((statement) => Object.keys(statement).some((key) => key !== 'version_added'));
    const details = !statements.length
      ? '<span class="muted">No statement</span>'
      : hasExtraDetails
        ? `<details class="support-detail"><summary>${statements.length > 1 ? `${statements.length} statements` : 'Details'}</summary>${statements.map(statementDetails).join('')}</details>`
        : '<span class="muted">Version only</span>';
    return `<tr>
      <td><a class="browser-name" href="${browserUrl(browser)}"><span class="browser-dot browser-${escapeHtml(browser.id)}"></span>${escapeHtml(browser.name)}</a></td>
      <td><span class="support-pill support-${status}">${STATUS_LABELS[status]}</span></td>
      <td class="support-version">${escapeHtml(primary ? versionLabel(primary) : '—')}</td>
      <td>${details}</td>
    </tr>`;
  });
  return `<div class="table-scroll"><table class="support-table"><thead><tr><th>Browser / runtime</th><th>Support</th><th>Since</th><th>Details</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

function link(url, label, className = '') {
  return `<a class="${className}" href="${escapeHtml(url)}">${escapeHtml(label)}</a>`;
}

function sourceUrl(sourceFile) {
  if (!sourceFile) return '';
  return `https://github.com/mdn/browser-compat-data/blob/main/${String(sourceFile)
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/')}`;
}

function makeBrowserRecords() {
  return Object.entries(bcd.browsers || {}).map(([id, browser]) => {
    const releases = Object.entries(browser.releases || {}).sort((a, b) => {
      const ai = Number.isFinite(a[1].index) ? a[1].index : Number.MAX_SAFE_INTEGER;
      const bi = Number.isFinite(b[1].index) ? b[1].index : Number.MAX_SAFE_INTEGER;
      return ai - bi;
    });
    const latest = releases[releases.length - 1];
    return {
      id,
      name: browser.name || id,
      slug: slugify(id),
      url: `/docs/browsers/${slugify(id)}/`,
      releaseCount: releases.length,
      latestVersion: latest ? latest[0] : '—',
      latestReleaseDate: latest && latest[1].release_date ? latest[1].release_date : '—',
      engine: latest && latest[1].engine ? latest[1].engine : '—',
      acceptsFlags: Boolean(browser.accepts_flags),
      acceptsWebExtensions: Boolean(browser.accepts_webextensions),
      raw: browser,
      releases,
    };
  });
}

const browserRecords = makeBrowserRecords();
const browserIds = browserRecords.map((browser) => browser.id);
const browserById = new Map(browserRecords.map((browser) => [browser.id, browser]));
const sections = Object.keys(bcd).filter(
  (key) => key !== 'browsers' && !key.startsWith('__') && isObject(bcd[key]),
);

const entries = [];
const byId = new Map();
const usedSlugs = new Map();

function createEntry(section, keyPath, node) {
  const id = [section, ...keyPath].join('/');
  const segments = [section, ...keyPath].map(slugify);
  let slugPath = segments.join('/');
  const collisionKey = `${section}/${slugPath}`;
  if (usedSlugs.has(collisionKey) && usedSlugs.get(collisionKey) !== id) {
    segments[segments.length - 1] = `${segments[segments.length - 1]}-${hash(id)}`;
    slugPath = segments.join('/');
  }
  usedSlugs.set(`${section}/${slugPath}`, id);
  const childPairs = Object.entries(node).filter(([key, value]) => !key.startsWith('__') && isObject(value));
  const childIds = childPairs.map(([key]) => [section, ...keyPath, key].join('/'));
  const record = {
    id,
    title: keyPath.join(' / '),
    section,
    sectionLabel: SECTION_LABELS[section] || section,
    path: [section, ...keyPath],
    slug: `/${slugPath}`,
    url: `/docs/${slugPath}/`,
    hasCompat: Boolean(isObject(node.__compat)),
    childIds,
  };
  const entry = { record, node, childPairs };
  entries.push(entry);
  byId.set(id, entry);
  for (const [key, value] of childPairs) createEntry(section, [...keyPath, key], value);
}

for (const section of sections) {
  for (const [key, node] of Object.entries(bcd[section])) {
    if (isObject(node)) createEntry(section, [key], node);
  }
}

for (const entry of entries) {
  entry.record.children = entry.record.childIds
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((child) => ({ id: child.record.id, title: child.record.title, url: child.record.url }));
}

function publicRecord(entry, includeCompat = false) {
  const { record, node } = entry;
  const compat = isObject(node.__compat) ? node.__compat : null;
  const result = {
    id: record.id,
    title: record.title,
    section: record.section,
    sectionLabel: record.sectionLabel,
    path: record.path,
    url: record.url,
    description: truncate(
      compat && compat.description
        ? compat.description
        : compat
          ? `Browser compatibility data for ${record.title}.`
          : record.children.length
            ? `Grouping entry with ${record.children.length} child entries.`
            : '',
      240,
    ),
    hasCompat: record.hasCompat,
    supportSummary: supportSummary(compat),
    hasChildren: record.children.length > 0,
  };
  if (includeCompat) {
    result.compat = compat;
    result.childIds = record.childIds;
  }
  return result;
}

function renderStatusBadges(compat) {
  if (!compat || !isObject(compat.status)) return '';
  const status = compat.status;
  const badges = [];
  if (status.deprecated) badges.push('<span class="status-badge status-deprecated">Deprecated</span>');
  if (status.experimental) badges.push('<span class="status-badge status-experimental">Experimental</span>');
  if (status.standard_track) badges.push('<span class="status-badge status-standard">Standard track</span>');
  return badges.length ? `<div class="status-badges">${badges.join('')}</div>` : '';
}

function renderChildren(entry) {
  if (!entry.record.children.length) return '';
  return `<section class="feature-children"><h2>Child entries <span>${entry.record.children.length}</span></h2><div class="child-link-grid">${entry.record.children
    .map((child) => `<a href="${withBase(child.url)}"><span>${escapeHtml(child.title)}</span><small>${escapeHtml(child.id)}</small></a>`)
    .join('')}</div></section>`;
}

function rawEntryWithoutChildren(entry) {
  const raw = { ...entry.node };
  for (const [key] of entry.childPairs) delete raw[key];
  return raw;
}

function standaloneHeader() {
  return `<header class="cl-doc-header"><div class="cl-doc-header-inner"><a class="cl-doc-brand" href="${withBase('/')}"><img src="${withBase('/img/logo.svg')}" alt="" /><span>Compat List</span></a><nav class="cl-doc-nav" aria-label="Main navigation"><a href="${withBase('/explore/')}">Explore</a><a href="${withBase('/compare/')}">Compare</a><a href="${withBase('/browsers/')}">Browsers</a><a href="${withBase('/data/')}">Data & schema</a></nav><a class="cl-doc-header-search" href="${withBase('/explore/')}">Search all entries <span>/</span></a></div></header>`;
}

function standaloneFooter() {
  return `<footer class="cl-doc-footer"><div><a class="cl-doc-brand" href="${withBase('/')}"><img src="${withBase('/img/logo.svg')}" alt="" /><span>Compat List</span></a><p>Browser support, without the guesswork.</p></div><div class="cl-doc-footer-links"><a href="${withBase('/explore/')}">All features</a><a href="${withBase('/compare/')}">Compare browsers</a><a href="${withBase('/data/bcd.json')}">Raw BCD JSON</a><a href="https://github.com/mdn/browser-compat-data">MDN BCD ↗</a></div><small>Generated from MDN browser-compat-data · Static Docusaurus build</small></footer>`;
}

function renderStandaloneHtml({ title, description, content }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><meta name="description" content="${escapeHtml(description)}"/><meta name="theme-color" content="#12332f"/><title>${escapeHtml(title)} · Compat List</title><link rel="icon" href="${withBase('/favicon.svg')}" type="image/svg+xml"/><link rel="stylesheet" href="${withBase('/docs-standalone.css')}"/></head><body class="cl-standalone">${standaloneHeader()}<main class="cl-standalone-main"><div class="cl-standalone-container">${content}</div></main>${standaloneFooter()}</body></html>`;
}

function renderFeature(entry, index) {
  const { record, node } = entry;
  const compat = isObject(node.__compat) ? node.__compat : null;
  const summary = supportSummary(compat);
  const description = compat && compat.description
    ? plainText(compat.description)
    : compat
      ? `Browser compatibility data for ${record.title} in ${record.sectionLabel}.`
      : `A grouping entry in ${record.sectionLabel}. Open a child entry for its browser support statement.`;
  const breadcrumb = record.path
    .slice(1)
    .map((part, index) => {
      const isLast = index === record.path.slice(1).length - 1;
      return isLast ? escapeHtml(part) : `<span>${escapeHtml(part)}</span>`;
    })
    .join('<span class="breadcrumb-separator">/</span>');
  const actions = [
    compat && compat.mdn_url ? link(compat.mdn_url, 'MDN reference ↗', 'button button-secondary') : '',
    link(withBase(`/compare/?feature=${encodeURIComponent(record.id)}`), 'Compare this feature', 'button button-primary'),
  ].filter(Boolean).join('');
  const metadata = [];
  if (compat && compat.spec_url) {
    const specUrls = (Array.isArray(compat.spec_url) ? compat.spec_url : [compat.spec_url]).filter((url) => typeof url === 'string' && url);
    metadata.push(`<div><strong>Specification</strong><span>${specUrls.map((url, urlIndex) => `<a href="${escapeHtml(url)}">Open spec${specUrls.length > 1 ? ` ${urlIndex + 1}` : ''} ↗</a>`).join(' ')}</span></div>`);
  }
  if (compat && compat.source_file) metadata.push(`<div><strong>Source</strong><a href="${escapeHtml(sourceUrl(compat.source_file))}">${escapeHtml(compat.source_file)} ↗</a></div>`);
  if (compat && Array.isArray(compat.tags) && compat.tags.length) {
    metadata.push(`<div><strong>Tags</strong><span>${compat.tags.map((tag) => `<code>${escapeHtml(tag)}</code>`).join(' ')}</span></div>`);
  }
  const previous = entries[index - 1];
  const next = entries[index + 1];
  const raw = rawEntryWithoutChildren(entry);
  const content = `<div class="feature-page">
  <div class="feature-breadcrumb"><a href="${withBase('/docs/')}">Docs</a><span>/</span><a href="${withBase(`/docs/${record.section}/`)}">${escapeHtml(record.sectionLabel)}</a><span>/</span>${breadcrumb}</div>
  <div class="feature-kicker">${escapeHtml(record.sectionLabel)} · ${compat ? 'Compatibility entry' : 'Grouping entry'}</div>
  <h1>${escapeHtml(record.title)}</h1>
  <p class="feature-path"><code>${escapeHtml(record.path.slice(1).join('.'))}</code></p>
  <p class="feature-lead">${escapeHtml(description)}</p>
  <div class="feature-actions">${actions}</div>
  ${renderStatusBadges(compat)}
  ${compat ? `<section class="support-overview"><div><span class="eyebrow">Browser coverage</span><h2>Support at a glance</h2></div><div class="coverage-numbers"><strong>${summary.supported}</strong><span>supported</span><strong>${summary.partial}</strong><span>partial</span><strong>${summary.not}</strong><span>not supported</span></div><p class="muted">Based on ${browserIds.length} browsers and JavaScript runtimes. Select a browser for its release history.</p></section>
  ${supportTable(compat)}` : `<div class="grouping-note"><strong>No direct compatibility statement</strong><p>This node groups related BCD entries. Each child below has its own support table and raw JSON.</p></div>`}
  ${metadata.length ? `<section class="feature-metadata"><h2>References & metadata</h2>${metadata.join('')}</section>` : ''}
  ${renderChildren(entry)}
  <details class="raw-json"><summary>Raw BCD entry ${entry.childPairs.length ? '(without child entries)' : ''}</summary><p>The complete dataset, including grouping children, is available on the <a href="${withBase('/data/bcd.json')}">data download page</a>.</p><pre><code>${escapeHtml(JSON.stringify(raw, null, 2))}</code></pre></details>
  <nav class="feature-pagination" aria-label="Feature navigation">${previous ? `<a href="${withBase(previous.record.url)}">← ${escapeHtml(previous.record.title)}</a>` : '<span></span>'}${next ? `<a href="${withBase(next.record.url)}">${escapeHtml(next.record.title)} →</a>` : '<span></span>'}</nav>
</div>`;
  const filePath = path.join(STATIC_DOCS_DIR, record.slug.replace(/^\/+/, ''), 'index.html');
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, renderStandaloneHtml({
    title: record.title,
    description: truncate(description, 180),
    content,
  }));
}

function renderSection(section) {
  const sectionEntries = entries.filter((entry) => entry.record.section === section);
  const topLevel = sectionEntries.filter((entry) => entry.record.path.length === 2);
  const label = SECTION_LABELS[section] || section;
  const description = SECTION_DESCRIPTIONS[section] || `Browse every ${label} entry in browser-compat-data.`;
  const content = `<div class="section-page">
  <div class="feature-kicker">Compatibility collection</div>
  <h1>${escapeHtml(label)}</h1>
  <p class="feature-lead">${escapeHtml(description)}</p>
  <div class="section-stats"><div><strong>${sectionEntries.length}</strong><span>entries</span></div><div><strong>${topLevel.length}</strong><span>top-level groups</span></div><div><strong>${browserIds.length}</strong><span>browsers & runtimes</span></div></div>
  <div class="feature-actions">${link(withBase(`/explore/?section=${encodeURIComponent(section)}`), 'Open interactive explorer', 'button button-primary')}${link(withBase(`/compare/?section=${encodeURIComponent(section)}`), 'Compare in this collection', 'button button-secondary')}</div>
  <section class="section-index"><h2>Top-level entries <span>${topLevel.length}</span></h2><div class="child-link-grid">${topLevel
    .map((entry) => `<a href="${withBase(entry.record.url)}"><span>${escapeHtml(entry.record.title)}</span><small>${entry.record.children.length} child entries</small></a>`)
    .join('')}</div></section>
  <details class="raw-json"><summary>About this collection</summary><p>This page is generated from the <code>${escapeHtml(section)}</code> object in MDN browser-compat-data. Every nested feature and grouping node has its own page.</p></details>
</div>`;
  fs.mkdirSync(path.join(DOCS_DIR, section), { recursive: true });
  fs.writeFileSync(
    path.join(DOCS_DIR, section, 'index.md'),
    `${frontMatter({ title: label, sidebar_label: label, slug: `/${section}`, description })}${content}`,
  );
}

function renderBrowserIndex() {
  const content = `<div class="section-page"><div class="feature-kicker">Browser directory</div><h1>Browsers & runtimes</h1><p class="feature-lead">Release history, engine details, and compatibility coverage for every browser in the dataset.</p><div class="browser-card-grid">${browserRecords
    .map((browser) => `<a class="browser-card" href="${withBase(browser.url)}"><span class="browser-card-icon browser-${escapeHtml(browser.id)}">${escapeHtml(browser.name.slice(0, 1))}</span><span><strong>${escapeHtml(browser.name)}</strong><small>${browser.releaseCount} releases · latest ${escapeHtml(browser.latestVersion)}</small></span><span class="browser-card-arrow">↗</span></a>`)
    .join('')}</div><div class="feature-actions">${link(withBase('/browsers'), 'Open browser comparison directory', 'button button-primary')}${link(withBase('/data/'), 'Dataset downloads', 'button button-secondary')}</div></div>`;
  fs.mkdirSync(path.join(DOCS_DIR, 'browsers'), { recursive: true });
  fs.writeFileSync(
    path.join(DOCS_DIR, 'browsers', 'index.md'),
    `${frontMatter({ title: 'Browsers & runtimes', sidebar_label: 'Browsers & runtimes', slug: '/browsers', description: 'Browser and runtime release histories.' })}${content}`,
  );
}

function renderBrowser(browser) {
  const releases = browser.releases;
  const content = `<div class="feature-page browser-detail"><div class="feature-breadcrumb"><a href="${withBase('/docs/')}">Docs</a><span>/</span><a href="${withBase('/docs/browsers/')}">Browsers & runtimes</a><span>/</span>${escapeHtml(browser.name)}</div><div class="feature-kicker">Browser / runtime</div><h1>${escapeHtml(browser.name)}</h1><p class="feature-path"><code>${escapeHtml(browser.id)}</code></p><p class="feature-lead">${browser.releaseCount} recorded releases${browser.engine !== '—' ? ` · ${escapeHtml(browser.engine)} engine` : ''}. Explore the complete release history and compare this browser with any feature.</p><div class="feature-actions">${link(withBase(`/compare/?browsers=${encodeURIComponent(browser.id)}`), 'Compare this browser', 'button button-primary')}${link(withBase('/explore'), 'Explore features', 'button button-secondary')}</div><div class="browser-facts"><div><span>Latest recorded version</span><strong>${escapeHtml(browser.latestVersion)}</strong></div><div><span>Release date</span><strong>${escapeHtml(browser.latestReleaseDate)}</strong></div><div><span>Flags supported</span><strong>${browser.acceptsFlags ? 'Yes' : 'No'}</strong></div><div><span>WebExtensions</span><strong>${browser.acceptsWebExtensions ? 'Yes' : 'No'}</strong></div></div><section class="release-history"><h2>Release history <span>${releases.length}</span></h2><div class="table-scroll"><table class="support-table release-table"><thead><tr><th>Version</th><th>Release date</th><th>Engine</th><th>Engine version</th><th>Status</th><th>Release notes</th></tr></thead><tbody>${releases.map(([version, release]) => `<tr><td><strong>${escapeHtml(version)}</strong></td><td>${escapeHtml(release.release_date || '—')}</td><td>${escapeHtml(release.engine || '—')}</td><td>${escapeHtml(release.engine_version || '—')}</td><td>${escapeHtml(release.status || '—')}</td><td>${release.release_notes ? `<a href="${escapeHtml(release.release_notes)}">Notes ↗</a>` : '—'}</td></tr>`).join('')}</tbody></table></div></section>${browser.pref_url ? `<p class="muted">Preference page: <code>${escapeHtml(browser.pref_url)}</code></p>` : ''}<details class="raw-json"><summary>Raw browser data</summary><pre><code>${escapeHtml(JSON.stringify(browser.raw, null, 2))}</code></pre></details></div>`;
  fs.mkdirSync(path.join(DOCS_DIR, 'browsers'), { recursive: true });
  fs.writeFileSync(
    path.join(DOCS_DIR, 'browsers', `${browser.slug}.md`),
    `${frontMatter({ title: browser.name, sidebar_label: browser.name, slug: `/browsers/${browser.slug}`, description: `${browser.name} release history and compatibility metadata.` })}${content}`,
  );
}

function renderAbout() {
  const content = `<div class="section-page about-page"><div class="feature-kicker">About this atlas</div><h1>One dataset. Every entry.</h1><p class="feature-lead">Compat List turns MDN’s machine-readable browser-compat-data into a static, searchable documentation site.</p><div class="section-stats"><div><strong>${entries.length.toLocaleString('en-US')}</strong><span>feature pages</span></div><div><strong>${entries.filter((entry) => entry.record.hasCompat).length.toLocaleString('en-US')}</strong><span>support statements</span></div><div><strong>${browserIds.length}</strong><span>browsers & runtimes</span></div></div><section class="about-grid"><div><h2>What is included?</h2><p>Every feature and grouping node in the BCD <code>api</code>, <code>css</code>, <code>html</code>, <code>javascript</code>, <code>svg</code>, <code>webextensions</code>, <code>http</code>, <code>webdriver</code>, <code>webassembly</code>, <code>mathml</code>, <code>manifests</code>, and <code>mediatypes</code> collections.</p><p>Each compatibility page includes all browsers, version added/removed/last values, partial implementation flags, alternative names, notes, flags, specification links, and the original JSON.</p></div><div><h2>How support is labeled</h2><p><span class="support-pill support-supported">Supported</span> means a full support statement. <span class="support-pill support-partial">Partial</span> identifies partial implementations. <span class="support-pill support-not">Not supported</span> means <code>version_added: false</code>. <span class="support-pill support-unknown">Unknown</span> means BCD has no statement.</p><p>Multiple statements are retained in the Details disclosure; the summary chooses the most capable statement.</p></div></section><div class="feature-actions">${link(withBase('/explore'), 'Start exploring', 'button button-primary')}${link(withBase('/data'), 'Dataset & schema', 'button button-secondary')}${link('https://github.com/mdn/browser-compat-data', 'MDN BCD on GitHub ↗', 'button button-secondary')}</div><details class="raw-json"><summary>Dataset metadata</summary><pre><code>${escapeHtml(JSON.stringify(bcd.__meta || {}, null, 2))}</code></pre></details></div>`;
  fs.writeFileSync(
    path.join(DOCS_DIR, 'about.md'),
    `${frontMatter({ title: 'About the data', sidebar_label: 'About the data', slug: '/about', description: 'About this static MDN browser compatibility atlas.' })}${content}`,
  );
}

function renderMetadata() {
  const content = `<div class="section-page"><div class="feature-kicker">Upstream metadata</div><h1>Dataset metadata</h1><p class="feature-lead">Version and timestamp information from the BCD <code>__meta</code> object.</p><div class="feature-metadata"><div><strong>Package version</strong><span>${escapeHtml((bcd.__meta && bcd.__meta.version) || 'Unknown')}</span></div><div><strong>Dataset timestamp</strong><span>${escapeHtml((bcd.__meta && bcd.__meta.timestamp) || 'Unknown')}</span></div></div><details class="raw-json"><summary>Raw __meta JSON</summary><pre><code>${escapeHtml(JSON.stringify(bcd.__meta || {}, null, 2))}</code></pre></details><div class="feature-actions">${link(withBase('/data/'), 'Dataset downloads', 'button button-primary')}${link('https://github.com/mdn/browser-compat-data', 'Upstream repository ↗', 'button button-secondary')}</div></div>`;
  fs.writeFileSync(
    path.join(DOCS_DIR, 'metadata.md'),
    `${frontMatter({ title: 'Dataset metadata', sidebar_label: 'Dataset metadata', slug: '/metadata', description: 'Version and timestamp metadata from MDN browser-compat-data.' })}${content}`,
  );
}

function pickFeatured() {
  const preferred = [
    'api/AbortController',
    'css/selectors/has',
    'javascript/builtins/Array/at',
    'html/elements/dialog',
    'webassembly/instructions/add',
  ];
  const picked = preferred.map((id) => byId.get(id)).filter(Boolean);
  for (const entry of entries) {
    if (picked.length >= 5) break;
    if (entry.record.hasCompat && !picked.includes(entry)) picked.push(entry);
  }
  return picked.slice(0, 5).map((entry) => {
    const record = publicRecord(entry, true);
    return record;
  });
}

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value));
}

// Start from a clean generated tree. All files below are produced by this script.
fs.rmSync(DOCS_DIR, { recursive: true, force: true });
fs.rmSync(GENERATED_SRC_DIR, { recursive: true, force: true });
fs.rmSync(STATIC_DATA_DIR, { recursive: true, force: true });
fs.rmSync(STATIC_DOCS_DIR, { recursive: true, force: true });
fs.mkdirSync(DOCS_DIR, { recursive: true });
fs.mkdirSync(STATIC_DOCS_DIR, { recursive: true });
fs.mkdirSync(GENERATED_SRC_DIR, { recursive: true });
fs.mkdirSync(STATIC_DATA_DIR, { recursive: true });

// The index is the docs home and also provides a useful landing page for the docs plugin.
fs.writeFileSync(
  path.join(DOCS_DIR, 'index.md'),
  `${frontMatter({ title: 'Compat List docs', sidebar_label: 'Overview', slug: '/' , description: 'Browse MDN browser compatibility data.' })}<div class="section-page"><div class="feature-kicker">Static documentation</div><h1>Compat List</h1><p class="feature-lead">Every MDN browser-compat-data entry, organized by technology and browser.</p><div class="feature-actions">${link(withBase('/explore'), 'Explore all features', 'button button-primary')}${link(withBase('/compare'), 'Compare browsers', 'button button-secondary')}</div><p>Use the sidebar to browse collections, or open the interactive explorer to search all ${entries.length.toLocaleString('en-US')} entries.</p></div>`,
);

for (const section of sections) renderSection(section);
renderBrowserIndex();
for (const browser of browserRecords) renderBrowser(browser);
renderAbout();
renderMetadata();
entries.forEach(renderFeature);

const manifest = {
  version: bcd.__meta && bcd.__meta.version,
  timestamp: bcd.__meta && bcd.__meta.timestamp,
  featureCount: entries.length,
  compatCount: entries.filter((entry) => entry.record.hasCompat).length,
  browserCount: browserIds.length,
  sections: sections.map((section) => ({
    id: section,
    label: SECTION_LABELS[section] || section,
    description: SECTION_DESCRIPTIONS[section] || '',
    count: entries.filter((entry) => entry.record.section === section).length,
    url: `/docs/${section}/`,
  })),
  browsers: browserRecords.map((browser) => ({
    id: browser.id,
    name: browser.name,
    slug: browser.slug,
    url: browser.url,
    releaseCount: browser.releaseCount,
    latestVersion: browser.latestVersion,
    latestReleaseDate: browser.latestReleaseDate,
    engine: browser.engine,
    acceptsFlags: browser.acceptsFlags,
    acceptsWebExtensions: browser.acceptsWebExtensions,
  })),
  featured: pickFeatured(),
};

const searchIndex = entries.map((entry) => publicRecord(entry));
const featureData = entries.map((entry) => publicRecord(entry, true));

writeJson(path.join(GENERATED_SRC_DIR, 'manifest.json'), manifest);
writeJson(path.join(STATIC_DATA_DIR, 'manifest.json'), manifest);
writeJson(path.join(STATIC_DATA_DIR, 'search-index.json'), searchIndex);
writeJson(path.join(STATIC_DATA_DIR, 'features.json'), featureData);
writeJson(path.join(STATIC_DATA_DIR, 'browsers.json'), bcd.browsers || {});
// Keep an exact, minified copy of the upstream data for advanced use and offline queries.
const upstreamDataPath = require.resolve('@mdn/browser-compat-data');
fs.copyFileSync(upstreamDataPath, path.join(STATIC_DATA_DIR, 'bcd.json'));

// Feature reports are pre-rendered HTML so Docusaurus does not need to bundle
// thousands of Markdown modules. Share the same design system with the app.
const appCss = fs.readFileSync(path.join(ROOT, 'src', 'css', 'custom.css'), 'utf8');
const standaloneCss = fs.readFileSync(path.join(ROOT, 'src', 'css', 'standalone.css'), 'utf8');
fs.writeFileSync(STANDALONE_CSS_PATH, `${appCss}\n${standaloneCss}`);

console.log(`Generated ${entries.length} feature pages and ${browserRecords.length} browser pages.`);
console.log(`BCD version ${manifest.version || 'unknown'} · ${browserIds.length} browsers/runtimes · ${sections.length} collections.`);
console.log(`Static data written to ${path.relative(ROOT, STATIC_DATA_DIR)}/`);
