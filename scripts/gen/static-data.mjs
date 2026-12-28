/**
 * Machine-readable exports consumed by the client-side Explorer and the landing page:
 *   static/data/index.json      one compact row per BCD entry (21k+ rows, fetched lazily)
 *   static/data/browsers.json   browser metadata + release lists
 *   static/data/features.csv    the same index as CSV
 *   generated/summary.json      build-time aggregates imported by React components
 */

import fs from 'node:fs';
import path from 'node:path';
import {BROWSERS, BROWSER_IDS, NAMESPACES, NAMESPACE_LABELS, bcdTimestamp, bcdVersion} from '../lib/model.mjs';
import {isSupportive, slugOf} from '../lib/render.mjs';

export default function generateStatic(ctx) {
  const {staticDir, indexRows} = ctx;
  fs.mkdirSync(staticDir, {recursive: true});

  const order = BROWSER_IDS;
  const browsers = order.map((id) => {
    const browser = BROWSERS[id];
    return {
      id,
      name: browser.name,
      type: browser.type,
      upstream: browser.upstream,
      acceptsFlags: browser.acceptsFlags,
      prefUrl: browser.prefUrl,
      previewName: browser.previewName,
      current: browser.current?.version ?? null,
      currentDate: browser.current?.date ?? null,
      engines: browser.engines,
      releases: browser.releases.length,
      slug: slugOf(id),
    };
  });

  fs.writeFileSync(
    path.join(staticDir, 'browsers.json'),
    JSON.stringify({bcdVersion, bcdTimestamp, order, browsers}),
  );

  fs.writeFileSync(
    path.join(staticDir, 'index.json'),
    JSON.stringify({bcdVersion, bcdTimestamp, order, rows: indexRows}),
  );

  // ------------------------------------------------------------------ CSV export
  const header = [
    'key',
    'namespace',
    'group',
    'name',
    'depth',
    'url',
    ...order.map((id) => `${id}_state`),
    ...order.map((id) => `${id}_version`),
    'baseline_date',
    'baseline_year',
    'first_browser',
    'first_date',
    'status_experimental',
    'status_deprecated',
    'status_standard_track',
    'spec_urls',
    'mdn_url',
    'source_file',
    'web_features',
    'subfeatures',
  ];
  const lines = [header.join(',')];
  for (const row of indexRows) {
    const entry = ctx.model.entries.get(row.k);
    const cells = [
      csv(row.k),
      row.ns,
      csv(row.g),
      csv(row.n),
      row.d,
      row.u,
      ...order.map((id) => entry.support[id].code),
      ...order.map((id) => csv(entry.support[id].version ?? '')),
      entry.baseline.date ?? '',
      entry.baseline.year ?? '',
      entry.firstSupportBrowser ?? '',
      entry.firstSupport?.date ?? '',
      bool(entry.status.experimental),
      bool(entry.status.deprecated),
      bool(entry.status.standard_track),
      csv(entry.specUrls.join(' ')),
      csv(entry.mdnUrl ?? ''),
      csv(entry.sourceFile ?? ''),
      csv(row.t),
      entry.subfeatures.length,
    ];
    lines.push(cells.join(','));
  }
  fs.writeFileSync(path.join(staticDir, 'features.csv'), lines.join('\n'));

  // ------------------------------------------------------------- build summary
  const perNamespace = {};
  for (const ns of NAMESPACES) perNamespace[ns] = 0;
  for (const row of indexRows) perNamespace[row.ns] = (perNamespace[row.ns] ?? 0) + 1;

  const perBrowser = {};
  for (const id of order) {
    let supportive = 0;
    let full = 0;
    let flagged = 0;
    let partial = 0;
    let removed = 0;
    let none = 0;
    let nodata = 0;
    for (const row of indexRows) {
      const info = ctx.model.entries.get(row.k).support[id];
      if (isSupportive(info.code)) supportive++;
      if (info.code === 'y') full++;
      if (info.code === 'f') flagged++;
      if (info.code === 'p') partial++;
      if (info.code === 'r') removed++;
      if (info.code === 'n') none++;
      if (info.code === '-') nodata++;
    }
    perBrowser[id] = {
      supportive,
      full,
      flagged,
      partial,
      removed,
      none,
      nodata,
      total: indexRows.length,
      rate: indexRows.length ? +(supportive / indexRows.length).toFixed(4) : 0,
    };
  }

  const baselineByYear = {};
  for (const row of indexRows) {
    const entry = ctx.model.entries.get(row.k);
    if (entry.baseline.available) {
      baselineByYear[entry.baseline.year] = (baselineByYear[entry.baseline.year] ?? 0) + 1;
    }
  }

  const summary = {
    bcdVersion,
    bcdTimestamp,
    generatedAt: new Date().toISOString(),
    entries: indexRows.length,
    namespaces: NAMESPACES.map((ns) => ({
      id: ns,
      label: NAMESPACE_LABELS[ns] ?? ns,
      entries: perNamespace[ns] ?? 0,
      groups: [...ctx.model.groups.values()].filter((group) => group.ns === ns).length,
    })),
    browsers: browsers.map((browser) => ({...browser, ...perBrowser[browser.id]})),
    perBrowser,
    baselineByYear,
    baselineTotal: Object.values(baselineByYear).reduce((a, b) => a + b, 0),
    experimental: indexRows.filter((row) => ctx.model.entries.get(row.k).status.experimental).length,
    deprecated: indexRows.filter((row) => ctx.model.entries.get(row.k).status.deprecated).length,
    nonStandard: indexRows.filter((row) => ctx.model.entries.get(row.k).status.standard_track === false)
      .length,
    collections: new Set(indexRows.flatMap((row) => (row.t ? row.t.split(',') : []))).size,
    supportStatements: indexRows.reduce(
      (sum, row) => sum + ctx.model.entries.get(row.k).browsersWithData,
      0,
    ),
    pages: ctx.reserved.size,
  };

  fs.writeFileSync(path.join(ctx.out, 'summary.json'), JSON.stringify(summary, null, 2));

  // Curated entry links used by the landing page: resolved against the real URL map so
  // they can never point at a page that was not generated.
  const HIGHLIGHTS = [
    'css.properties.grid', 'css.properties.container-type', 'css.properties.view-transition-name',
    'css.selectors.has', 'css.at-rules.@layer', 'css.types.color.light-dark', 'css.properties.field-sizing',
    'html.elements.dialog', 'html.elements.input.type=date', 'api.Fetch API.fetch', 'api.fetch',
    'javascript.builtins.Temporal.PlainDate', 'javascript.builtins.Array.at', 'javascript.builtins.Object.groupBy',
    'api.ViewTransition', 'api.IntersectionObserver', 'api.WeakRef', 'api.PrioritizedContentHint',
    'api.Notification', 'css.properties.anchor', 'api.HTMLElement.popover', 'html.global-attrs.popover',
    'api.StorageManager.persisted', 'api.WebSocket', 'svg.element.filter', 'http.headers.secure-cookie',
    'webassembly.api', 'mathml.elements.mfrac',
  ];
  const highlights = [];
  for (const key of HIGHLIGHTS) {
    const entry = ctx.model.entries.get(key);
    if (entry) highlights.push({key, url: ctx.urlOf(key), ns: entry.ns, states: entry.supportString, baseline: entry.baseline.date});
  }
  fs.writeFileSync(path.join(ctx.out, 'highlights.json'), JSON.stringify(highlights, null, 2));
  fs.writeFileSync(path.join(staticDir, 'summary.json'), JSON.stringify(summary));

  ctx.log(
    `static: index.json (${indexRows.length} rows, ${(
      fs.statSync(path.join(staticDir, 'index.json')).size / 1e6
    ).toFixed(1)} MB), features.csv, browsers.json, summary.json`,
  );
  return {rows: indexRows.length};
}

function csv(value) {
  const text = String(value ?? '');
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function bool(value) {
  return value === null || value === undefined ? '' : value ? '1' : '0';
}
