/**
 * One page per browser tracked by browser-compat-data, plus the /browsers hub.
 * Every field of `browsers/*.json` is reproduced: identity, engine, release channels,
 * flag support, upstream relationships and the complete release history.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  BROWSERS,
  BROWSER_IDS,
  CORE_FAMILIES,
  NAMESPACE_LABELS,
  STATES,
  bcdTimestamp,
  bcdVersion,
} from '../lib/model.mjs';
import {breadcrumb, cell, fm, jsonDetails, table} from '../lib/md.mjs';
import {groupStats, legend} from './features.mjs';
import {isSupportive, slugOf, stateCountsTable} from '../lib/render.mjs';

const TYPE_LABELS = {
  desktop: 'Desktop',
  mobile: 'Mobile',
  server: 'Runtime / server',
  xr: 'Extended reality',
};

const TYPE_ORDER = ['desktop', 'mobile', 'xr', 'server'];

export function generateBrowsers(model, ctx) {
  const dir = path.join(ctx.out, 'browsers');
  fs.mkdirSync(dir, {recursive: true});

  const entries = [...model.entries.values()];

  // "who shipped it first" per browser, and per browser/year
  const firstByBrowser = new Map();
  for (const id of BROWSER_IDS) firstByBrowser.set(id, []);
  for (const entry of entries) {
    if (entry.firstSupportBrowser) firstByBrowser.get(entry.firstSupportBrowser)?.push(entry);
  }

  let written = 0;
  for (const id of BROWSER_IDS) {
    const browser = BROWSERS[id];
    ctx.reserve(`/browsers/${slugOf(id)}/`);
    fs.writeFileSync(path.join(dir, `${id}.md`), browserPage(id, browser, entries, firstByBrowser, ctx));
    written++;
  }

  ctx.reserve('/browsers/');
  fs.writeFileSync(path.join(dir, '000-hub.md'), hubPage(entries, firstByBrowser, ctx));
  ctx.log(`browsers: ${written} browser pages + hub`);
  return {written};
}

function browserPage(id, browser, entries, firstByBrowser, ctx) {
  const own = entries.filter((entry) => entry.support[id].hasData);
  const stats = groupStats(own);
  const supportive = entries.filter((entry) => isSupportive(entry.support[id].code));
  const firsts = firstByBrowser.get(id) ?? [];
  const perNamespace = [];
  for (const ns of new Set(own.map((entry) => entry.ns))) {
    const subset = own.filter((entry) => entry.ns === ns);
    const yes = subset.filter((entry) => isSupportive(entry.support[id].code));
    perNamespace.push([
      `[${NAMESPACE_LABELS[ns] ?? ns}](/features/${slugOf(ns)}/)`,
      String(subset.length),
      String(yes.length),
      `${((yes.length / (subset.length || 1)) * 100).toFixed(1)}%`,
      String(subset.filter((entry) => entry.support[id].flags.length).length),
      String(subset.filter((entry) => entry.support[id].code === 'r').length),
    ]);
  }

  const byYear = {};
  for (const entry of firsts) {
    const year = entry.firstSupport.date.slice(0, 4);
    byYear[year] = (byYear[year] ?? 0) + 1;
  }

  const channels = browser.releases.filter((release) =>
    ['current', 'beta', 'nightly', 'planned', 'esr'].includes(release.status),
  );

  const peers = BROWSER_IDS.filter((other) => other !== id);
  const ahead = peers
    .map((other) => ({
      other,
      count: supportive.filter((entry) => !isSupportive(entry.support[other].code) && entry.support[other].hasData).length,
    }))
    .sort((a, b) => b.count - a.count);
  const behind = peers
    .map((other) => ({
      other,
      count: entries.filter(
        (entry) => !isSupportive(entry.support[id].code) && isSupportive(entry.support[other].code),
      ).length,
    }))
    .sort((a, b) => b.count - a.count);

  const parts = [
    fm({
      title: browser.name,
      description: `${browser.name} in MDN browser-compat-data ${bcdVersion}: ${browser.releases.length} releases, ${supportive.length} of ${entries.length} entries supported, full release history and comparisons.`,
      sidebar_label: browser.name,
      slug: `/browsers/${slugOf(id)}`,
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Browsers', '/browsers/']]),
    '',
    `**${TYPE_LABELS[browser.type] ?? browser.type}** · engine${browser.engines.length > 1 ? 's' : ''}: ${
      browser.engines.join(', ') || 'not recorded'
    } · ${browser.current ? `current release ${browser.current.version} (${browser.current.date})` : 'no current release recorded'}`,
    '',
    '## Identity and capabilities',
    '',
    table(
      ['Field in the data', 'Value'],
      [
        ['Browser id (`browsers.json` key)', `\`${id}\``],
        ['`name`', browser.name],
        ['`type`', `${browser.type} (${TYPE_LABELS[browser.type] ?? '?'})`],
        ['`upstream`', browser.upstream ? `[${BROWSERS[browser.upstream].name}](/browsers/${slugOf(browser.upstream)}/)` : 'none (it is an upstream browser)'],
        ['`downstream` browsers', browser.downstream.length ? browser.downstream.map((other) => `[${BROWSERS[other].name}](/browsers/${slugOf(other)}/)`).join(', ') : 'none'],
        ['`accepts_flags`', String(browser.acceptsFlags)],
        ['`pref_url`', browser.prefUrl ? `\`${browser.prefUrl}\`` : 'none'],
        ['`preview_name`', browser.previewName ? browser.previewName : 'none'],
        ['`accepts_webextensions`', String(browser.acceptsWebExtensions)],
        ['Releases recorded', String(browser.releases.length)],
        ['First release', browser.firstDate ?? 'unknown'],
        ['Latest release recorded', browser.releases.length ? browser.releases[browser.releases.length - 1].version : '—'],
      ],
    ),
    '',
    '## Release channels',
    '',
    table(
      ['Version', 'Status', 'Release date', 'Engine', 'Engine version', 'Release notes'],
      channels.length
        ? channels.map((release) => [
            `[${release.version}](/timeline/${slugOf(id)}/${slugOf(release.version)}/)`,
            release.status,
            release.date ?? 'planned',
            release.engine ?? '—',
            release.engineVersion ?? '—',
            release.releaseNotes ? `[notes](${release.releaseNotes})` : '—',
          ])
        : [['—', 'no non-retired releases recorded', '—', '—', '—', '—']],
    ),
    '',
    '## Support summary',
    '',
    table(
      ['Metric', 'Value'],
      [
        ['Entries with a statement for this browser', `${own.length} of ${entries.length}`],
        ['Any support (full, partial, flagged or preview)', `${supportive.length} (${pct(supportive.length, entries.length)})`],
        ['Fully supported', `${stats.byState[id]?.y ?? 0} (${pct(stats.byState[id]?.y ?? 0, entries.length)})`],
        ['Partial implementations', `${stats.byState[id]?.p ?? 0}`],
        ['Behind a flag or preference', `${stats.byState[id]?.f ?? 0}`],
        ['Preview releases only', `${stats.byState[id]?.v ?? 0}`],
        ['Removed support', `${stats.byState[id]?.r ?? 0}`],
        ['Explicitly not supported', `${stats.byState[id]?.n ?? 0}`],
        ['Unknown', `${stats.byState[id]?.u ?? 0}`],
        ['No statement in the data', `${stats.byState[id]?.['-'] ?? 0}`],
        ['Features this browser shipped first', String(firsts.length)],
      ],
    ),
    '',
    '## Support state distribution (all entries)',
    '',
    stateCountsTable({[id]: stats.byState[id]}, own.length || 1),
    '',
    '## Support per namespace',
    '',
    table(
      ['Namespace', 'Entries with data', 'Supported', 'Support rate', 'Behind a flag', 'Removed'],
      perNamespace,
    ),
    '',
    `## Features first shipped by ${browser.name}`,
    '',
    firsts.length
      ? `**${firsts.length}** entries list ${browser.name} as the first browser in the dataset to support them.`
      : 'No entry lists this browser as the first to ship it.',
    '',
    table(
      ['Year', 'Entries first supported'],
      Object.entries(byYear)
        .sort((a, b) => (a[0] < b[0] ? -1 : 1))
        .map(([year, count]) => [`[${year}](/timeline/${slugOf(id)}/year/${year}/)`, String(count)]),
    ),
    '',
    `## Head-to-head with other browsers`,
    '',
    `- **${browser.name} supports it, they do not:** ${ahead.slice(0, 6).map(({other, count}) => `[${BROWSERS[other].name}](/compare/${pairSlug(id, other)}/) (${count})`).join(' · ') || 'none'}`,
    '',
    `- **They support it, ${browser.name} does not:** ${behind.slice(0, 6).map(({other, count}) => `[${BROWSERS[other].name}](/compare/${pairSlug(id, other)}/) (${count})`).join(' · ') || 'none'}`,
    '',
    `- Open the full ${BROWSER_IDS.length} × ${BROWSER_IDS.length} difference matrix on the [Compare hub](/compare/).`,
    '',
    '## Release history',
    '',
    `All ${browser.releases.length} releases recorded in the data, oldest first.`,
    '',
    table(
      ['#', 'Version', 'Date', 'Status', 'Engine', 'Engine version', 'Release notes'],
      browser.releases.map((release) => [
        release.index ?? '—',
        `[${release.version}](/timeline/${slugOf(id)}/${slugOf(release.version)}/)`,
        release.date ?? '—',
        release.status ?? '—',
        release.engine ?? '—',
        release.engineVersion ?? '—',
        release.releaseNotes ? `[release notes](${release.releaseNotes})` : '—',
      ]),
    ),
    '',
    jsonDetails(`Raw JSON for ${browser.name}`, browser.raw),
    '',
    legend(),
    '',
    '---',
    '',
    otherBrowsersNav(id),
    '',
  ];
  return parts.join('\n');
}

function otherBrowsersNav(id) {
  const lines = BROWSER_IDS.filter((other) => other !== id).map(
    (other) => `[${BROWSERS[other].name}](/browsers/${slugOf(other)}/)`,
  );
  return `**Other browsers in the data:** ${lines.join(' · ')}`;
}

function pct(part, total) {
  return `${((part / (total || 1)) * 100).toFixed(1)}%`;
}

export function pairSlug(a, b) {
  const [x, y] = [a, b].sort();
  return `${x}-vs-${y}`;
}

function hubPage(entries, firstByBrowser, ctx) {
  const rows = [];
  for (const id of BROWSER_IDS) {
    const browser = BROWSERS[id];
    const own = entries.filter((entry) => entry.support[id].hasData);
    const supportive = entries.filter((entry) => isSupportive(entry.support[id].code));
    rows.push([
      `[**${browser.name}**](/browsers/${slugOf(id)}/)`,
      TYPE_LABELS[browser.type] ?? browser.type,
      browser.engines.join(', ') || '—',
      browser.current?.version ?? '—',
      browser.current?.date ?? '—',
      String(browser.releases.length),
      browser.firstDate ?? '—',
      browser.upstream ? `[${BROWSERS[browser.upstream].name}](/browsers/${slugOf(browser.upstream)}/)` : '—',
      browser.acceptsFlags ? '✅ flags' : '—',
      browser.acceptsWebExtensions ? '✅' : '—',
      String(own.length),
      String(supportive.length),
      pct(supportive.length, entries.length),
      String((firstByBrowser.get(id) ?? []).length),
    ]);
  }

  const coreRows = CORE_FAMILIES.map((family) => [
    family.label,
    family.members.map((member) => `[${BROWSERS[member].name}](/browsers/${slugOf(member)}/)`).join(' + '),
    String(
      entries.filter((entry) =>
        family.members.every((member) => entry.support[member].code === 'y'),
      ).length,
    ),
  ]);

  return [
    fm({
      title: `Browsers (${BROWSER_IDS.length})`,
      description: `Every browser tracked by MDN browser-compat-data ${bcdVersion}: ${BROWSER_IDS.length} browsers, their release history and their support rates across ${entries.length.toLocaleString('en-US')} entries.`,
      sidebar_label: 'All browsers',
      slug: '/browsers',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    `Browser-compat-data stores compatibility for **${BROWSER_IDS.length} browsers and runtimes**. Each has a page with its identity fields, complete release history, support rates and head-to-head differences.`,
    '',
    table(
      ['Browser', 'Type', 'Engine(s)', 'Current', 'Current date', 'Releases', 'First release', 'Upstream', 'Flags', 'Extensions', 'Entries with data', 'Supported', 'Support rate', 'Shipped first'],
      rows,
    ),
    '',
    '## Core families used for Baseline',
    '',
    'Baseline-style availability is derived from these families (desktop **and** mobile must both support an entry):',
    '',
    table(['Family', 'BCD browsers', 'Entries fully supported by the family'], coreRows),
    '',
    '## Groups by type',
    '',
    ...TYPE_ORDER.map((type) => {
      const ids = BROWSER_IDS.filter((id) => BROWSERS[id].type === type);
      if (!ids.length) return '';
      return `### ${TYPE_LABELS[type]} (${ids.length})\n\n${ids
        .map((id) => `[${BROWSERS[id].name}](/browsers/${slugOf(id)}/)`)
        .join(' · ')}\n`;
    }),
    legend(),
    '',
  ]
    .filter(Boolean)
    .join('\n');
}
