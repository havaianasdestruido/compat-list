/**
 * Feature pages: **one page per BCD entry**, plus a support-matrix page for every group,
 * a hub page per namespace and the /features hub.
 */

import fs from 'node:fs';
import path from 'node:path';
import {BROWSER_IDS, GROUP_PAGE_SIZE, NAMESPACE_LABELS, STATES, bcdTimestamp, bcdVersion} from '../lib/model.mjs';
import {breadcrumb, cell, fm, table} from '../lib/md.mjs';
import {groupUrl, isSupportive, slugOf, stateCountsTable, tallyEntries} from '../lib/render.mjs';

const NAMESPACE_INTRO = {
  api: 'Interfaces, constructors, methods, properties and events exposed to web pages and workers by the browser.',
  css: 'CSS at-rules, properties, selectors and value types.',
  html: 'HTML elements, their attributes and global behaviours.',
  http: 'HTTP request and response headers, status codes and methods.',
  javascript: 'JavaScript language syntax plus the built-in objects defined by the specification.',
  manifests: 'Web App Manifest members.',
  mathml: 'MathML elements and attributes.',
  mediatypes: 'Media (MIME) types and the formats browsers can decode.',
  svg: 'SVG elements and attributes.',
  webassembly: 'WebAssembly instructions, proposals and JavaScript API integration.',
  webdriver: 'WebDriver classic and BiDi protocol commands.',
  webextensions: 'Browser extension APIs and manifest keys.',
};

export function generateFeatures(model, ctx) {
  const featuresDir = path.join(ctx.out, 'features');
  fs.mkdirSync(featuresDir, {recursive: true});

  const groups = [...model.groups.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
  let matrixPages = 0;

  for (const group of groups) {
    const dir = path.join(featuresDir, ...group.key.split('/').map(slugOf));
    fs.mkdirSync(dir, {recursive: true});
    const url = groupUrl(group);
    const big = group.entries.length > GROUP_PAGE_SIZE;

    const entries = group.entries;
    const pages = Math.ceil(entries.length / GROUP_PAGE_SIZE);

    // Group pages (support matrices) are static HTML: scripts/gen/static-html.mjs.
    // Only the namespace hubs and the /features hub are Docusaurus pages, because they
    // hold the prose and the navigation that benefits from the docs theme and sidebar.
  }

  // ---- namespace hubs ----------------------------------------------------------
  for (const ns of model.namespaces) {
    const nsGroups = groups.filter((group) => group.ns === ns);
    fs.mkdirSync(path.join(featuresDir, ns), {recursive: true});
    ctx.reserve(`/features/${slugOf(ns)}/`);
    fs.writeFileSync(path.join(featuresDir, ns, '000-hub.md'), namespaceHub(ns, nsGroups, ctx));
  }

  ctx.reserve('/features/');
  fs.writeFileSync(path.join(featuresDir, '000-home.md'), featuresHub(groups, ctx));

  ctx.log(`features: ${groups.length} group pages + ${matrixPages} matrix pages (+ namespace hubs)`);
  return {groups: groups.length, matrixPages};
}

// =============================================================================
// Entry pages are NOT generated here: they are plain static HTML written by
// scripts/gen/static-html.mjs, which keeps the webpack module graph small enough
// to build 21k+ pages in CI. Everything an entry page needs (support table,
// statement details, sub-features, raw JSON) lives there.
// =============================================================================

// ===================================================== container / matrix pages
export function legend() {
  return `:::info How to read these tables
${Object.values(STATES)
  .map((state) => `${state.badge} ${state.label}`)
  .join(' · ')}.
Status bits: 🧪 experimental · ♻️ deprecated · ⛔ non-standard · ✅ standard track. Full legend: [How to read the data](/guides/legend/).
:::`;
}

function firstYear(entries) {
  const years = entries.map((entry) => entry.firstSupport?.date?.slice(0, 4)).filter(Boolean);
  return years.length ? [...years].sort()[0] : 'n/a';
}

function lastYear(entries) {
  const years = entries.map((entry) => entry.firstSupport?.date?.slice(0, 4)).filter(Boolean);
  return years.length ? [...years].sort().slice(-1)[0] : 'n/a';
}

export function groupStats(entries) {
  const byState = tallyEntries(entries);
  let supportedAll = 0;
  let supportedNone = 0;
  let baseline = 0;
  let withFlags = 0;
  for (const entry of entries) {
    if (entry.coreSupport.every((code) => code === 'y')) supportedAll++;
    if (entry.coreSupport.every((code) => !isSupportive(code))) supportedNone++;
    if (entry.baseline.available) baseline++;
    if (BROWSER_IDS.some((id) => entry.support[id].flags.length)) withFlags++;
  }
  return {byState, supportedAll, supportedNone, baseline, withFlags, total: entries.length};
}

// ============================================================== namespace hubs
function namespaceHub(ns, groups, ctx) {
  const entries = groups.flatMap((group) => group.entries);
  const stats = groupStats(entries);
  const label = NAMESPACE_LABELS[ns] ?? ns;
  const sorted = [...groups].sort((a, b) =>
    groupLabel(a).localeCompare(groupLabel(b)),
  );
  return [
    fm({
      title: `${label} — ${entries.length} entries`,
      description: `Every ${label} entry of MDN browser-compat-data with per-browser support data for ${BROWSER_IDS.length} browsers.`,
      sidebar_label: label,
      slug: `/features/${slugOf(ns)}`,
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Compatibility data', '/features/']]),
    '',
    NAMESPACE_INTRO[ns] ?? '',
    '',
    table(
      ['Metric', 'Value'],
      [
        ['Entries (one page each)', entries.length.toLocaleString('en-US')],
        ['Groups', String(groups.length)],
        ['Browsers tracked', String(BROWSER_IDS.length)],
        ['Experimental', String(entries.filter((e) => e.status.experimental).length)],
        ['Deprecated', String(entries.filter((e) => e.status.deprecated).length)],
        ['Non-standard', String(entries.filter((e) => e.status.standard_track === false).length)],
        ['Baseline available (derived)', String(stats.baseline)],
        ['Needs a flag somewhere', String(stats.withFlags)],
        ['First support seen in', `${firstYear(entries)} → latest ${lastYear(entries)}`],
        [
          'Pages generated for this namespace',
          (entries.length + groups.length + 1).toLocaleString('en-US'),
        ],
      ],
    ),
    '',
    '## Support by browser',
    '',
    stateCountsTable(stats.byState, stats.total),
    '',
    `## Groups (${groups.length})`,
    '',
    'Alphabetical. Each group page carries the support matrix of its entries.',
    '',
    table(
      ['Group', 'Entries', 'Baseline ready', 'All core families'],
      sorted.map((group) => [
        `[${cell(groupLabel(group))}](${groupUrl(group)})`,
        String(group.entries.length),
        String(group.entries.filter((e) => e.baseline.available).length),
        String(group.entries.filter((e) => e.coreSupport.every((code) => code === 'y')).length),
      ]),
    ),
    '',
    legend(),
    '',
  ].join('\n');
}

function groupLabel(group) {
  return group.key.split('/').slice(1).join('.') || group.ns;
}

function featuresHub(groups, ctx) {
  const perNamespace = new Map();
  for (const group of groups) {
    if (!perNamespace.has(group.ns)) perNamespace.set(group.ns, []);
    perNamespace.get(group.ns).push(group);
  }
  const total = groups.reduce((sum, group) => sum + group.entries.length, 0);
  return [
    fm({
      title: 'Compatibility data — every entry',
      description: `${total.toLocaleString('en-US')} pages, one for every entry of MDN browser-compat-data, covering ${BROWSER_IDS.length} browsers.`,
      sidebar_label: 'All namespaces',
      slug: '/features',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    `Every entry of MDN browser-compat-data gets its own page: **${total.toLocaleString('en-US')} entries** across **${perNamespace.size} namespaces**. Each page carries everything the data stores for that entry — per-browser support statements, versions, release dates, flags, prefixes, notes, implementation tracks, status, specifications and the raw JSON.`,
    '',
    table(
      ['Namespace', 'Entries', 'Groups', 'Pages', 'What it covers'],
      [...perNamespace.entries()].map(([ns, nsGroups]) => {
        const entries = nsGroups.reduce((sum, group) => sum + group.entries.length, 0);
        return [
          `[**${NAMESPACE_LABELS[ns] ?? ns}**](/features/${slugOf(ns)}/)`,
          entries.toLocaleString('en-US'),
          String(nsGroups.length),
          (entries + nsGroups.length + 1).toLocaleString('en-US'),
          NAMESPACE_INTRO[ns] ?? '',
        ];
      }),
    ),
    '',
    '## Fastest ways in',
    '',
    `- **[Explorer](/explorer/)** — filter all ${total.toLocaleString('en-US')} entries by browser, support state, year, group or web-features collection.`,
    '- **[Browsers](/browsers/)** — one page per browser, including its full release history.',
    '- **[Compare](/compare/)** — a page for every browser pair plus the full difference matrix.',
    '- **[Timeline](/timeline/)** — which features each browser version added, per release and per year.',
    '- **[Stats](/stats/)** — support rates, cross-browser lag, flags, prefixes, removals, field coverage.',
    '- **[Baseline](/baseline/)** — derived availability windows for the four core families.',
    '- **[Collections](/collections/)** — entries grouped by MDN `web-features` tags.',
    '- **[Data dictionary](/reference/data-dictionary/)** — every field of the BCD schema explained.',
    '',
    legend(),
    '',
  ].join('\n');
}
