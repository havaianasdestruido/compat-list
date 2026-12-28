/**
 * Baseline pages: derived "when was this available everywhere" analysis for the four
 * core browser families, per year, with the full entry listings.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  BROWSERS,
  BROWSER_IDS,
  CORE_FAMILIES,
  GROUP_PAGE_SIZE,
  NAMESPACE_LABELS,
  NAMESPACES,
  bcdTimestamp,
  bcdVersion,
} from '../lib/model.mjs';
import {breadcrumb, cell, fm, pagination, table} from '../lib/md.mjs';
import {groupStats, legend} from './features.mjs';
import {matrixHeader, matrixRow, slugOf} from '../lib/render.mjs';
import {badge} from '../lib/md.mjs';

const CAP = 12;

export function generateBaseline(model, ctx) {
  const dir = path.join(ctx.out, 'baseline');
  fs.mkdirSync(dir, {recursive: true});
  const entries = [...model.entries.values()];
  const ready = entries.filter((entry) => entry.baseline.available);

  const byYear = new Map();
  for (const entry of ready) {
    const year = String(entry.baseline.year);
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year).push(entry);
  }

  let written = 0;
  const years = [...byYear.keys()].sort();

  for (const year of years) {
    const list = byYear.get(year);
    const pages = Math.min(Math.ceil(list.length / GROUP_PAGE_SIZE), CAP);
    const base = `/baseline/${year}`;
    for (let page = 1; page <= pages; page++) {
      const slice = [...list]
        .sort((a, b) => (a.key < b.key ? -1 : 1))
        .slice((page - 1) * GROUP_PAGE_SIZE, page * GROUP_PAGE_SIZE);
      const slug = page === 1 ? `/baseline/${year}` : `${base}/page-${page}`;
      ctx.reserve(`${slug}/`);
      const file = path.join(dir, String(year), page === 1 ? '000-year.md' : `000-page-${page}.md`);
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(
        file,
        [
          fm({
            title: `Baseline ${year}${page > 1 ? ` — page ${page}` : ''}`,
            description: `${list.length} BCD entries became available in all four core browser families during ${year}.`,
            sidebar_label: String(year),
            slug,
            sidebar: page === 1 ? undefined : 'hidden',
            custom_edit_url: null,
            last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
          }),
          breadcrumb([['Baseline', '/baseline/']]),
          '',
          `**${list.length.toLocaleString('en-US')}** entries became available in every core family (Chrome, Edge, Firefox and Safari on desktop **and** mobile) during **${year}**.`,
          '',
          table(
            ['Metric', 'Value'],
            [
              ['Entries newly available in', list.length.toLocaleString('en-US')],
              ['Cumulative available (derived)', String(ready.filter((e) => e.baseline.year <= Number(year)).length)],
              ['Widely available (30 months later)', String(list.filter((e) => e.widelyAvailable?.startsWith(String(Number(year) + 2)) || (e.widelyAvailable && Number(e.widelyAvailable.slice(0, 4)) <= Number(year) + 3)).length)],
              ['Namespaces involved', String(new Set(list.map((entry) => entry.ns)).size)],
              ['Page', `${page} of ${pages}${Math.ceil(list.length / GROUP_PAGE_SIZE) > CAP ? ` (listing capped at ${CAP} pages)` : ''}`],
            ],
          ),
          '',
          '## Breakdown by namespace',
          '',
          table(
            ['Namespace', 'Entries'],
            NAMESPACES.map((ns) => [NAMESPACE_LABELS[ns] ?? ns, String(list.filter((entry) => entry.ns === ns).length)]).filter(
              (row) => row[1] !== '0',
            ),
          ),
          '',
          '## Entries',
          '',
          pagination({base, current: page, total: pages}),
          table(
            ['Entry', 'Available since', ...matrixHeader()],
            slice.map((entry) => [
              `[${cell(entry.key)}](${ctx.urlOf(entry.key)})`,
              entry.baseline.date,
              ...matrixRow(entry),
            ]),
          ),
          pagination({base, current: page, total: pages}),
          '',
          legend(),
        ].join('\n'),
      );
      written++;
    }
  }

  ctx.reserve('/baseline/');
  fs.writeFileSync(path.join(dir, '000-hub.md'), hub(entries, ready, byYear, years, ctx));
  written++;

  ctx.log(`baseline: ${written} pages`);
  return {written};
}

function hub(entries, ready, byYear, years, ctx) {
  const stats = groupStats(entries);
  const perNamespace = NAMESPACES.map((ns) => {
    const subset = entries.filter((entry) => entry.ns === ns);
    const yes = subset.filter((entry) => entry.baseline.available);
    return [
      `[${NAMESPACE_LABELS[ns] ?? ns}](/features/${slugOf(ns)}/)`,
      String(subset.length),
      String(yes.length),
      `${((yes.length / (subset.length || 1)) * 100).toFixed(1)}%`,
      yes.length ? yes.map((e) => e.baseline.year).sort((a, b) => a - b)[Math.floor(yes.length / 2)] : '—',
      yes.length ? Math.max(...yes.map((e) => e.baseline.year)) : '—',
    ];
  });

  const coreRows = CORE_FAMILIES.map((family) => [
    family.label,
    family.members.map((id) => `[${BROWSERS[id].name}](/browsers/${slugOf(id)}/)`).join(' + '),
    String(entries.filter((entry) => family.members.every((id) => entry.support[id].code === 'y')).length),
    String(
      entries.filter((entry) => {
        const info = entry.support[family.id];
        return info.date && entry.baseline.available && info.date === entry.baseline.date;
      }).length,
    ),
  ]);

  return [
    fm({
      title: 'Baseline availability (derived)',
      description: `When each of the ${entries.length.toLocaleString('en-US')} BCD entries became available in all four core browser families, computed from version_added and release dates.`,
      sidebar_label: 'Baseline',
      slug: '/baseline',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    `**${ready.length.toLocaleString('en-US')}** of **${entries.length.toLocaleString('en-US')}** entries (${((ready.length / entries.length) * 100).toFixed(1)}%) are available in every core browser family according to the data on this site.`,
    '',
    [':::caution Derived, not official', 'Baseline here is *calculated* from `version_added` + `release_date` in browser-compat-data: an entry counts as available on the date the **last** core family (Chrome, Edge, Firefox, Safari — desktop **and** mobile) first fully supported it, and “widely available” is that date plus 30 months. The W3C Baseline definition additionally requires the two latest versions of each core browser and uses curated feature groups, so treat these pages as an approximation of it, not a replacement.', ':::'].join("\n"),
    '',
    '## Availability by year',
    '',
    table(
      ['Year', 'Newly available', 'Cumulative', 'Still not available'],
      years.map((year) => [
        `[${year}](/baseline/${year}/)`,
        String(byYear.get(year).length),
        String(ready.filter((entry) => entry.baseline.year <= Number(year)).length),
        String(entries.filter((entry) => !entry.baseline.available || entry.baseline.year > Number(year)).length),
      ]),
    ),
    '',
    '## Which family was the blocker',
    '',
    'Entries whose final supporting core family shipped on the Baseline date — i.e. the family that made the feature available.',
    '',
    table(['Core family', 'BCD browsers', 'Fully supported by the family', 'Was the last to ship'], coreRows),
    '',
    '## Per namespace',
    '',
    table(['Namespace', 'Entries', 'Baseline ready', 'Share', 'Median year', 'Latest year'], perNamespace),
    '',
    '## Not yet available',
    '',
    `**${stats.supportedNone}** entries are supported by none of the core families and **${(entries.length - ready.length).toLocaleString('en-US')}** are missing full support in at least one. Browse them with the [Explorer](/explorer/?baseline=no).`,
    '',
    legend(),
  ].join('\n');
}
