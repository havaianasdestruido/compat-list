#!/usr/bin/env node
/**
 * Generates every page of the site from `@mdn/browser-compat-data`.
 *
 * Run with `npm run generate` (also wired into `npm start` / `npm run build`).
 * Output is written to `generated/` (docs content) and `static/data/` (JSON/CSV
 * used by the client-side Explorer). Nothing here is hand-edited: change the
 * generators, not the output.
 *
 * Environment:
 *   BCD_LIMIT=<n>   only emit n entries per namespace (fast local smoke builds)
 *   BCD_SKIP=<a,b>  skip generator groups (features, html, browsers, compare, timeline,
 *                   stats, baseline, collections, reference, static)
 *   SITE_BASE=/x/   base url baked into the static HTML pages (must match the Docusaurus
 *                   `baseUrl` when the site is published under a sub path)
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildModel, bcdTimestamp, bcdVersion, NAMESPACES} from './lib/model.mjs';
import {entryPageUrl, groupUrl, slugOf} from './lib/render.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'generated');
const staticDir = path.join(root, 'static', 'data');
const quiet = process.argv.includes('--quiet');
const limit = Number.parseInt(process.env.BCD_LIMIT ?? '', 10) || 0;
// Must match `baseUrl` in docusaurus.config.ts (kept as an env override for local tests).
const baseUrl = process.env.SITE_BASE ?? '/compat-list/';
const skip = new Set((process.env.BCD_SKIP ?? '').split(',').map((name) => name.trim()).filter(Boolean));

const started = Date.now();
const timings = [];
const reserved = new Map();
const collisions = [];

console.log(`browser-compat-data ${bcdVersion} (timestamp ${bcdTimestamp})`);
if (limit) console.log(`BCD_LIMIT=${limit} — partial generation for smoke testing`);

const model = buildModel();
if (limit) applyLimit(model, limit);

// ---------------------------------------------------------------- url pre-pass
// Every entry URL must be known before any page is written, because pages link to
// each other (parent, siblings, sub-features) while they are being rendered.
const urlOf = new Map();
for (const group of model.groups.values()) {
  urlOf.set(group.key, groupUrl(group));
  for (const entry of group.entries) {
    const url = reserve(entryPageUrl(entry, group), entry.key);
    entry.__url = url;
    urlOf.set(entry.key, url);
  }
}

// Groups whose root entry is itself a feature page keep their support matrix one level
// down (<group url>matrix/). An entry can legitimately be named `matrix` (there is
// `api.XRRay.matrix`), so those URLs are reserved after the entries and de-duplicated.
const matrixOf = new Map();
for (const group of model.groups.values()) {
  if (!group.rootEntry) continue;
  // The group "page" of a root-entry group is the root entry's own (possibly suffixed) URL.
  const groupPage = group.rootEntry.__url ?? groupUrl(group);
  urlOf.set(group.key, groupPage);
  matrixOf.set(group.key, reserve(`${groupPage}matrix/`, `matrix:${group.key}`));
}

/** Register a URL, adding -2/-3/… when another page already claimed it. */
function reserve(url, key) {
  let clean = url.endsWith('/') ? url : `${url}/`;
  if (reserved.has(clean)) {
    const base = clean.replace(/\/$/, '');
    let n = 2;
    while (reserved.has(`${base}-${n}/`)) n++;
    collisions.push([clean, reserved.get(clean), key ?? 'page']);
    clean = `${base}-${n}/`;
  }
  reserved.set(clean, key ?? 'page');
  return clean;
}

// --quiet: used by `npm run typecheck`, which only needs the JSON outputs
const say = quiet ? () => {} : (...args) => console.log(...args);
console.log = quiet ? () => {} : console.log;

const ctx = {
  root,
  out,
  staticDir,
  baseUrl,
  model,
  reserved,
  entriesBySourceFile: indexBySourceFile(model),
  urlOf: (key) => urlOf.get(key) ?? '/features/',
  matrixUrl: (key) => matrixOf.get(key) ?? '/features/',
  reserve,
  log: (...args) => say(' ', ...args),
  indexRows: [],
};

// The Explorer index covers every entry, whether its page is Docusaurus markdown or
// static HTML, so the rows are built here right after the URL pre-pass.
for (const group of model.groups.values()) {
  for (const entry of group.entries) ctx.indexRows.push(rowFor(entry, entry.__url));
}

fs.rmSync(out, {recursive: true, force: true});
fs.mkdirSync(out, {recursive: true});
fs.mkdirSync(staticDir, {recursive: true});

const steps = [
  ['features', () => import('./gen/features.mjs').then((m) => m.generateFeatures(model, ctx))],
  ['html', () => import('./gen/static-html.mjs').then((m) => m.generateStaticHtml(ctx))],
  ['browsers', () => import('./gen/browsers.mjs').then((m) => m.generateBrowsers(model, ctx))],
  ['compare', () => import('./gen/compare.mjs').then((m) => m.generateCompare(model, ctx))],
  ['timeline', () => import('./gen/timeline.mjs').then((m) => m.generateTimeline(model, ctx))],
  ['stats', () => import('./gen/stats.mjs').then((m) => m.generateStats(model, ctx))],
  ['baseline', () => import('./gen/baseline.mjs').then((m) => m.generateBaseline(model, ctx))],
  // stats + baseline are table-heavy: converted to static HTML so Docusaurus never compiles them
  ['mdexport', () => import('./gen/md-export.mjs').then((m) => m.exportMarkdownPages(ctx))],
  ['collections', () => import('./gen/collections.mjs').then((m) => m.generateCollections(model, ctx))],
  // static exports depend on the index rows produced while writing entry pages
  ['static', () => import('./gen/static-data.mjs').then((m) => m.default(ctx))],
  ['reference', () => import('./gen/reference.mjs').then((m) => m.generateReference(model, ctx))],
];

const report = {};
for (const [name, run] of steps) {
  if (skip.has(name)) {
    console.log(`- ${name}: skipped`);
    continue;
  }
  const t0 = Date.now();
  report[name] = (await run()) ?? {};
  const ms = Date.now() - t0;
  timings.push({name, ms});
  console.log(`- ${name}: done in ${(ms / 1000).toFixed(1)}s`);
}

// ---------------------------------------------------------------- sidebars data
fs.writeFileSync(
  path.join(out, 'manifest.json'),
  JSON.stringify(
    {
      bcdVersion,
      bcdTimestamp,
      generatedAt: new Date().toISOString(),
      pages: reserved.size,
      entries: model.entries.size,
      baseUrl,
      groups: model.groups.size,
      namespaces: NAMESPACES,
      limit,
      collisions: collisions.length,
      report,
      timings,
    },
    null,
    2,
  ),
);

// ---------------------------------------------------------------- slug normalisation
// Generators write the absolute URL (so every cross-link is exact); Docusaurus resolves doc
// slugs relative to each instance's routeBasePath, so the section prefix is removed here.
const SECTIONS = ['features', 'browsers', 'compare', 'timeline', 'collections', 'reference'];
let rewritten = 0;
for (const section of SECTIONS) {
  const dir = path.join(out, section);
  if (!fs.existsSync(dir)) continue;
  for (const file of walkMd(dir)) {
    const content = fs.readFileSync(file, 'utf8');
    const next = content.replace(
      /^slug:\s*"\/([^/"]+)(\/[^"]*)?"$/m,
      (match, head, rest) => (head === section ? `slug: "${rest ?? '/'}"` : match),
    );
    if (next !== content) {
      fs.writeFileSync(file, next);
      rewritten++;
    }
  }
}
console.log(`normalised ${rewritten} doc slugs (relative to their routeBasePath)`);

function* walkMd(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walkMd(full);
    else if (/\.mdx?$/.test(entry.name)) yield full;
  }
}

if (collisions.length && !quiet) {
  console.warn(`! ${collisions.length} URL collisions resolved:`);
  for (const [url, a, b] of collisions.slice(0, 15)) console.warn(`   ${url} <- ${a} | ${b}`);
}

console.log(
  `generated ${reserved.size} pages in ${((Date.now() - started) / 1000).toFixed(1)}s ` +
    `(model: ${model.entries.size} entries, ${model.groups.size} groups)`,
);

function indexBySourceFile(model) {
  const map = new Map();
  for (const entry of model.entries.values()) {
    const key = entry.sourceFile ?? entry.ns;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(entry);
  }
  return map;
}

/** Compact row used by the client-side Explorer index. */
function rowFor(entry, url) {
  return {
    k: entry.key,
    ns: entry.ns,
    g: entry.groupKey,
    n: entry.name,
    u: url,
    s: entry.supportString,
    d: entry.depth,
    x: `${entry.status.experimental ? 1 : 0}${entry.status.deprecated ? 1 : 0}${
      entry.status.standard_track === false ? 1 : 0
    }${entry.hasStatus ? 0 : 1}`,
    b: entry.baseline.available ? entry.baseline.date : '',
    f: entry.firstSupport ? `${entry.firstSupport.browser}:${entry.firstSupport.date}` : '',
    t: entry.featureGroups.join(','),
    c: entry.coreSupport.join(''),
    sp: entry.subfeatures.length,
  };
}

function applyLimit(model, count) {
  const keep = new Map();
  for (const ns of model.namespaces) keep.set(ns, 0);
  const drop = [];
  for (const entry of model.entries.values()) {
    const seen = keep.get(entry.ns);
    if (seen >= count) drop.push(entry.key);
    else keep.set(entry.ns, seen + 1);
  }
  for (const key of drop) model.entries.delete(key);
  for (const group of model.groups.values()) {
    group.entries = group.entries.filter((entry) => model.entries.has(entry.key));
    if (group.rootEntry && !model.entries.has(group.rootEntry.key)) group.rootEntry = null;
    for (const entry of group.entries) {
      entry.subfeatures = entry.subfeatures.filter((child) => model.entries.has(child.key));
    }
  }
  for (const [key, group] of [...model.groups]) {
    if (!group.entries.length) model.groups.delete(key);
  }
}
