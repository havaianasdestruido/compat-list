/**
 * Browser-vs-browser pages: a hub with the full difference matrix, a page for every
 * one of the 136 browser pairs, and a core-four overview page.
 */

import fs from 'node:fs';
import path from 'node:path';
import {BROWSERS, BROWSER_IDS, CORE_FAMILIES, NAMESPACE_LABELS, bcdTimestamp, bcdVersion} from '../lib/model.mjs';
import {breadcrumb, fm, table} from '../lib/md.mjs';
import {legend} from './features.mjs';
import {isSupportive, slugOf} from '../lib/render.mjs';
import {pairSlug} from './browsers.mjs';


/** Every unordered browser pair, in the data's display order. */
export function allPairs() {
  const pairs = [];
  for (let i = 0; i < BROWSER_IDS.length; i++) {
    for (let j = i + 1; j < BROWSER_IDS.length; j++) pairs.push([BROWSER_IDS[i], BROWSER_IDS[j]]);
  }
  return pairs;
}

/**
 * Bucket every entry by how two browsers differ, plus the shipping-lag list.
 * Shared by the Docusaurus hub and the static pair pages.
 */
export function pairAnalysis(a, b, entries) {
  const buckets = {both: [], 'only-a': [], 'only-b': [], neither: [], 'gap-a': [], 'gap-b': [], unknown: []};
  const lags = [];
  let flagA = 0;
  let flagB = 0;
  let removedA = 0;
  let removedB = 0;
  let partialOnly = 0;
  for (const entry of entries) {
    buckets[diff(entry, a, b)].push(entry);
    const sa = entry.support[a];
    const sb = entry.support[b];
    if (sa.flags.length && !sb.flags.length && !isSupportive(sb.code)) flagA++;
    if (sb.flags.length && !sa.flags.length && !isSupportive(sa.code)) flagB++;
    if (sa.code === 'r' && sb.code === 'y') removedA++;
    if (sb.code === 'r' && sa.code === 'y') removedB++;
    if (sa.code === 'p' && sb.code === 'y') partialOnly++;
    if (sa.date && sb.date) {
      const months = monthsBetween(sa.date, sb.date);
      if (months !== null) {
        lags.push({entry, months, first: sa.date < sb.date ? a : b, delta: sa.date < sb.date ? sb.date : sa.date});
      }
    }
  }
  lags.sort((x, y) => y.months - x.months);
  const avg = lags.length ? lags.reduce((sum, item) => sum + item.months, 0) / lags.length : 0;
  const median = lags.length ? lags[Math.floor(lags.length / 2)].months : 0;
  return {
    buckets,
    lags,
    avg,
    median,
    firstA: lags.filter((item) => item.first === a).length,
    firstB: lags.filter((item) => item.first === b).length,
    flagA,
    flagB,
    removedA,
    removedB,
    partialOnly,
  };
}

export function generateCompare(model, ctx) {
  const dir = path.join(ctx.out, 'compare');
  fs.mkdirSync(dir, {recursive: true});
  const entries = [...model.entries.values()];
  const pairs = allPairs();

  // Pair pages are static HTML (scripts/gen/static-html.mjs); Docusaurus keeps the hub
  // and the core-four overview, which are prose + aggregate tables.
  let written = 0;

  ctx.reserve('/compare/');
  fs.writeFileSync(path.join(dir, '000-hub.md'), hubPage(entries, pairs, ctx));
  ctx.reserve('/compare/core/');
  fs.writeFileSync(path.join(dir, 'core.md'), corePage(entries, ctx));
  written += 2;

  ctx.log(`compare: ${pairs.length} pair pages + hub + core overview`);
  return {written, pairs: pairs.length};
}

export function diff(entry, a, b) {
  const sa = entry.support[a];
  const sb = entry.support[b];
  const A = isSupportive(sa.code);
  const B = isSupportive(sb.code);
  if (A && B) return 'both';
  if (A && !B) return sb.hasData ? 'only-a' : 'gap-b';
  if (!A && B) return sa.hasData ? 'only-b' : 'gap-a';
  if (!sa.hasData || !sb.hasData) return 'unknown';
  return 'neither';
}

export function monthsBetween(x, y) {
  if (!x || !y) return null;
  const d1 = Date.parse(`${x}T00:00:00Z`);
  const d2 = Date.parse(`${y}T00:00:00Z`);
  if (Number.isNaN(d1) || Number.isNaN(d2)) return null;
  return Math.abs(d2 - d1) / (1000 * 60 * 60 * 24 * 30.44);
}

function hubPage(entries, pairs, ctx) {
  // full N×N difference matrix: rows support, columns do not
  const matrix = table(
    ['Supported by ↓ / missing in →', ...BROWSER_IDS.map((id) => BROWSERS[id].name)],
    BROWSER_IDS.map((row) => [
      `**${BROWSERS[row].name}**`,
      ...BROWSER_IDS.map((col) => {
        if (row === col) return '—';
        const count = entries.filter(
          (entry) => isSupportive(entry.support[row].code) && !isSupportive(entry.support[col].code) && entry.support[col].hasData,
        ).length;
        return `[${count.toLocaleString('en-US')}](/compare/${pairSlug(row, col)}/)`;
      }),
    ]).map((row) => row),
  );

  const leaderRows = [...new Set(entries.map((entry) => entry.ns))].map((ns) => {
    const subset = entries.filter((entry) => entry.ns === ns);
    const scored = BROWSER_IDS.map((id) => ({
      id,
      count: subset.filter((entry) => isSupportive(entry.support[id].code)).length,
    })).sort((x, y) => y.count - x.count);
    return [
      `[${NAMESPACE_LABELS[ns] ?? ns}](/features/${slugOf(ns)}/)`,
      String(subset.length),
      `${BROWSERS[scored[0].id].name} (${scored[0].count})`,
      `${BROWSERS[scored[1].id].name} (${scored[1].count})`,
      `${BROWSERS[scored[2].id].name} (${scored[2].count})`,
      `${BROWSERS[scored[scored.length - 1].id].name} (${scored[scored.length - 1].count})`,
    ];
  });

  const pairLinks = BROWSER_IDS.map((id) =>
    [
      `### ${BROWSERS[id].name} against everything else`,
      '',
      BROWSER_IDS.filter((other) => other !== id)
        .map(
          (other) =>
            `[${BROWSERS[other].name}](/compare/${pairSlug(id, other)}/)`,
        )
        .join(' · '),
      '',
    ].join('\n'),
  );

  return [
    fm({
      title: 'Compare browsers',
      description: `Head-to-head compatibility comparisons for all ${BROWSER_IDS.length} browsers in MDN browser-compat-data: ${pairs.length} pair pages plus the full difference matrix.`,
      sidebar_label: 'Comparison matrix',
      slug: '/compare',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    `How many entries does **row browser** support while the **column browser** does not? Every cell links to the pair page with the examples, the per-namespace breakdown and the shipping lag analysis.`,
    '',
    '## Difference matrix',
    '',
    matrix,
    '',
    '## Support leaders per namespace',
    '',
    table(['Namespace', 'Entries', '1st', '2nd', '3rd', 'Last'], leaderRows),
    '',
    '## All pair pages',
    '',
    `- [Core four (Chrome · Edge · Firefox · Safari)](/compare/core/)`,
    '',
    ...pairLinks,
    legend(),
  ].join('\n');
}

function corePage(entries, ctx) {
  const ids = CORE_FAMILIES.flatMap((family) => family.members);
  const rows = entries.length
    ? [
        table(
          ['Entry pattern', ...ids.map((id) => BROWSERS[id].name), 'Total'],
          [
            ['Fully supported', ...ids.map((id) => String(entries.filter((e) => e.support[id].code === 'y').length)), ''],
            ['Partial', ...ids.map((id) => String(entries.filter((e) => e.support[id].code === 'p').length)), ''],
            ['Behind a flag', ...ids.map((id) => String(entries.filter((e) => e.support[id].code === 'f').length)), ''],
            ['Removed', ...ids.map((id) => String(entries.filter((e) => e.support[id].code === 'r').length)), ''],
            ['Explicitly unsupported', ...ids.map((id) => String(entries.filter((e) => e.support[id].code === 'n').length)), ''],
            ['No statement', ...ids.map((id) => String(entries.filter((e) => e.support[id].code === '-').length)), ''],
          ],
        ),
      ]
    : [];

  const agreement = [
    table(
      ['Combination', 'Entries'],
      [
        [
          'All four core families fully support it (desktop + mobile)',
          String(
            entries.filter((entry) =>
              CORE_FAMILIES.every((family) =>
                family.members.every((member) => entry.support[member].code === 'y'),
              ),
            ).length,
          ),
        ],
        [
          'Chrome supports it, Edge does not',
          String(
            entries.filter(
              (entry) => isSupportive(entry.support.chrome.code) && !isSupportive(entry.support.edge.code) && entry.support.edge.hasData,
            ).length,
          ),
        ],
        [
          'Chrome supports it, Firefox does not',
          String(
            entries.filter(
              (entry) => isSupportive(entry.support.chrome.code) && !isSupportive(entry.support.firefox.code) && entry.support.firefox.hasData,
            ).length,
          ),
        ],
        [
          'Chrome supports it, Safari does not',
          String(
            entries.filter(
              (entry) => isSupportive(entry.support.chrome.code) && !isSupportive(entry.support.safari.code) && entry.support.safari.hasData,
            ).length,
          ),
        ],
        [
          'Safari supports it, Chrome does not',
          String(
            entries.filter(
              (entry) => isSupportive(entry.support.safari.code) && !isSupportive(entry.support.chrome.code) && entry.support.chrome.hasData,
            ).length,
          ),
        ],
        [
          'Firefox supports it, Chrome does not',
          String(
            entries.filter(
              (entry) => isSupportive(entry.support.firefox.code) && !isSupportive(entry.support.chrome.code) && entry.support.chrome.hasData,
            ).length,
          ),
        ],
        [
          'Baseline available (derived)',
          String(entries.filter((entry) => entry.baseline.available).length),
        ],
      ],
    ),
  ];

  return [
    fm({
      title: 'Core four: Chrome · Edge · Firefox · Safari',
      description: `Compatibility comparison across the four Baseline core browser families over ${entries.length.toLocaleString('en-US')} BCD entries.`,
      sidebar_label: 'Core four',
      sidebar: 'hidden',
      slug: '/compare/core',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Compare browsers', '/compare/']]),
    '',
    'The Baseline core set: desktop and mobile members of Chrome, Edge, Firefox and Safari.',
    '',
    '## States side by side',
    '',
    ...rows,
    '',
    '## Headline combinations',
    '',
    ...agreement,
    '',
    '## Pair pages for the core four',
    '',
    CORE_FAMILIES.map((family) => family.id)
      .flatMap((id, i, all) => all.slice(i + 1).map((other) => `[${BROWSERS[id].name} vs ${BROWSERS[other].name}](/compare/${pairSlug(id, other)}/)`))
      .join(' · '),
    '',
    legend(),
  ].join('\n');
}
