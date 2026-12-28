/**
 * Collections: entries grouped by the `web-features:*` tags MDN ships inside BCD.
 *
 * This module writes the aggregated hub; the 1,238 individual collection pages are
 * plain static HTML emitted by scripts/gen/static-html.mjs.
 */

import fs from 'node:fs';
import path from 'node:path';
import {bcdTimestamp, bcdVersion} from '../lib/model.mjs';
import {fm, table} from '../lib/md.mjs';
import {groupStats, legend} from './features.mjs';
import {slugOf} from '../lib/render.mjs';


export function generateCollections(model, ctx) {
  const dir = path.join(ctx.out, 'collections');
  fs.mkdirSync(dir, {recursive: true});
  const entries = [...model.entries.values()];

  const collections = new Map();
  for (const entry of entries) {
    for (const tag of entry.featureGroups) {
      if (!collections.has(tag)) collections.set(tag, []);
      collections.get(tag).push(entry);
    }
  }

  // Each collection gets a static HTML page from scripts/gen/static-html.mjs
  // (`/collections/<tag>/`); this Docusaurus section keeps the aggregated hub.

  ctx.reserve('/collections/');
  fs.writeFileSync(path.join(dir, '000-hub.md'), hub(collections, ctx));

  ctx.log(`collections: hub for ${collections.size} web-features collections`);
  return {collections: collections.size};
}

function hub(collections, ctx) {
  const rows = [...collections.entries()]
    .map(([name, list]) => {
      const stats = groupStats(list);
      const years = list.map((entry) => entry.baseline.year).filter(Boolean);
      return {
        name,
        list,
        stats,
        medianYear: years.length ? years.sort((a, b) => a - b)[Math.floor(years.length / 2)] : null,
      };
    })
    .sort((a, b) => b.list.length - a.list.length);

  return [
    fm({
      title: `Collections (${collections.size})`,
      description: `Every web-features tag used inside MDN browser-compat-data, with the number of entries it covers.`,
      sidebar_label: 'All collections',
      slug: '/collections',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    `BCD entries carry \`web-features:*\` tags that tie them to MDN's curated feature groups. ${collections.size} distinct groups appear in version ${bcdVersion}, covering ${new Set([...collections.values()].flat().map((entry) => entry.key)).size.toLocaleString('en-US')} entries.`,
    '',
    [
      ':::info',
      'Collections are the closest thing browser-compat-data has to a "feature": a group of entries that together implement one user-facing capability. Each collection page shows the aggregate support state per browser and a matrix of all its entries.',
      ':::',
    ].join('\n'),
    '',
    table(
      ['Collection', 'Entries', 'Namespaces', 'Baseline ready', 'All core families', 'Median availability year'],
      rows.map((row) => [
        `[${row.name}](/collections/${slugOf(row.name)}/)`,
        String(row.list.length),
        [...new Set(row.list.map((entry) => entry.ns))].join(', '),
        String(row.stats.baseline),
        String(row.stats.supportedAll),
        row.medianYear ?? '—',
      ]),
    ),
    '',
    legend(),
  ].join('\n');
}
