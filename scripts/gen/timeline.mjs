/**
 * Shipping timelines: what each browser version added, per release and per year.
 * Built from `version_added` + the release dates stored in browsers.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import {BROWSERS, BROWSER_IDS, bcdTimestamp, bcdVersion, releaseDate} from '../lib/model.mjs';
import {breadcrumb, fm, jsonDetails, table} from '../lib/md.mjs';
import {legend} from './features.mjs';
import {isSupportive, slugOf} from '../lib/render.mjs';

export function generateTimeline(model, ctx) {
  const dir = path.join(ctx.out, 'timeline');
  fs.mkdirSync(dir, {recursive: true});
  const entries = [...model.entries.values()];

  // browser -> version -> entries whose first supporting release is that version
  const byVersion = new Map();
  const byYear = new Map();
  for (const id of BROWSER_IDS) {
    byVersion.set(id, new Map());
    byYear.set(id, new Map());
  }
  for (const entry of entries) {
    for (const id of BROWSER_IDS) {
      const info = entry.support[id];
      if (!info.firstVersion || !everSupported(info.code)) continue;
      const vmap = byVersion.get(id);
      if (!vmap.has(info.firstVersion)) vmap.set(info.firstVersion, []);
      vmap.get(info.firstVersion).push(entry);
      const date = info.date ?? releaseDate(id, info.firstVersion);
      if (date) {
        const year = date.slice(0, 4);
        const ymap = byYear.get(id);
        if (!ymap.has(year)) ymap.set(year, []);
        ymap.get(year).push(entry);
      }
    }
  }

  let written = 0;

  for (const id of BROWSER_IDS) {
    const browser = BROWSERS[id];
    const vmap = byVersion.get(id);
    const ymap = byYear.get(id);
    const browserDir = path.join(dir, slugOf(id));
    fs.mkdirSync(browserDir, {recursive: true});

    // overview page
    ctx.reserve(`/timeline/${slugOf(id)}/`);
    fs.writeFileSync(path.join(browserDir, '000-hub.md'), browserTimeline(id, browser, vmap, ymap, entries, ctx));
    written++;

    // Per-release and per-year listings are published as static HTML pages by
    // scripts/gen/static-html.mjs (`/timeline/<browser>/<version>/`), linked from the
    // overview page below.
  }

  ctx.reserve('/timeline/');
  fs.writeFileSync(path.join(dir, '000-hub.md'), hubPage(entries, byYear, byVersion, ctx));
  written++;

  ctx.log(`timeline: ${written} pages`);
  return {written};
}

function everSupported(code) {
  return code === 'y' || code === 'p' || code === 'f' || code === 'v' || code === 'r';
}

function browserTimeline(id, browser, vmap, ymap, entries, ctx) {
  const supported = entries.filter((entry) => isSupportive(entry.support[id].code));
  const years = [...ymap.keys()].sort();
  const topVersions = [...vmap].sort((a, b) => b[1].length - a[1].length).slice(0, 25);

  return [
    fm({
      title: `${browser.name} timeline`,
      description: `What ${browser.name} added, release by release: ${vmap.size} versions with first-support data covering ${entries.length.toLocaleString('en-US')} browser-compat-data entries.`,
      sidebar_label: `${browser.name}`,
      slug: `/timeline/${slugOf(id)}`,
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Timelines', '/timeline/']]),
    '',
    `**${supported.length.toLocaleString('en-US')}** of ${entries.length.toLocaleString('en-US')} entries are supported by ${browser.name}, and **${vmap.size}** of its ${browser.releases.length} recorded releases introduced support for at least one entry.`,
    '',
    '## By year',
    '',
    table(
      ['Year', 'Entries first supported', 'Cumulative supported', 'Releases'],
      years.map((year) => {
        const list = ymap.get(year);
        const releases = browser.releases.filter((release) => release.date?.startsWith(year));
        const cumulative = entries.filter(
          (entry) => entry.support[id].date && entry.support[id].date <= `${year}-12-31` && isSupportive(entry.support[id].code),
        ).length;
        return [
          `[${year}](/timeline/${slugOf(id)}/year/${slugOf(year)}/)`,
          String(list.length),
          String(cumulative),
          releases.map((release) => release.version).join(', ') || '—',
        ];
      }),
    ),
    '',
    '## Busiest releases',
    '',
    table(
      ['Version', 'Date', 'Entries added', 'Status'],
      topVersions.map(([version, list]) => [
        `[${version}](/timeline/${slugOf(id)}/${slugOf(version)}/)`,
        browser.releaseMap.get(version)?.date ?? '—',
        String(list.length),
        browser.releaseMap.get(version)?.status ?? '—',
      ]),
    ),
    '',
    '## Every release',
    '',
    table(
      ['Version', 'Date', 'Status', 'Engine', 'Entries added', 'Timeline page'],
      browser.releases.map((release) => [
        release.version,
        release.date ?? '—',
        release.status ?? '—',
        release.engine ?? '—',
        String(vmap.get(release.version)?.length ?? 0),
        vmap.has(release.version)
          ? `[open](/timeline/${slugOf(id)}/${slugOf(release.version)}/)`
          : '—',
      ]),
    ),
    '',
    jsonDetails(`${browser.name} release metadata`, Object.fromEntries(browser.releases.map((release) => [release.version, {date: release.date, status: release.status, engine: release.engine, engine_version: release.engine_version, index: release.index, release_notes: release.releaseNotes}]))),
    '',
    legend(),
  ].join('\n');
}

function hubPage(entries, byYear, byVersion, ctx) {
  const years = [...new Set(entries.map((entry) => entry.firstSupport?.date?.slice(0, 4)).filter(Boolean))].sort();
  const matrix = table(
    ['Browser', ...years],
    BROWSER_IDS.map((id) => [
      `**[${BROWSERS[id].name}](/timeline/${slugOf(id)}/)**`,
      ...years.map((year) => {
        const list = byYear.get(id)?.get(year) ?? [];
        return list.length ? `[${list.length}](/timeline/${slugOf(id)}/year/${slugOf(year)}/)` : '·';
      }),
    ]),
  );

  return [
    fm({
      title: 'Shipping timelines',
      description: `Which features each browser version added, for all ${BROWSER_IDS.length} browsers in MDN browser-compat-data.`,
      sidebar_label: 'All timelines',
      slug: '/timeline',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    'Each browser has a page per release and per year listing the entries for which it was the first BCD-tracked browser… plus the ones it simply added at that moment.',
    '',
    '## Entries reaching a browser, per year',
    '',
    matrix,
    '',
    '## Timeline pages',
    '',
    table(
      ['Browser', 'Releases with first-support data', 'Years covered', 'Total entries supported'],
      BROWSER_IDS.map((id) => [
        `[${BROWSERS[id].name}](/timeline/${slugOf(id)}/)`,
        String(byVersion.get(id).size),
        String(byYear.get(id).size),
        String(entries.filter((entry) => isSupportive(entry.support[id].code)).length),
      ]),
    ),
    '',
    legend(),
  ].join('\n');
}
