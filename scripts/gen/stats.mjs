/**
 * Aggregate statistics pages: support rates, field coverage, status lists, flags,
 * prefixes, removals, shipping lag and coverage gaps.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  BROWSERS,
  BROWSER_IDS,
  CORE_FAMILIES,
  GROUP_PAGE_SIZE,
  NAMESPACES,
  NAMESPACE_LABELS,
  STATES,
  bcdTimestamp,
  bcdVersion,
} from '../lib/model.mjs';
import {breadcrumb, cell, fm, jsonDetails, pagination, table} from '../lib/md.mjs';
import {groupStats, legend} from './features.mjs';
import {isSupportive, matrixHeader, matrixRow, slugOf, stateCountsTable, tallyEntries} from '../lib/render.mjs';
import {badge} from '../lib/md.mjs';

const CAP = 8; // pages per listing before deferring to the Explorer

export function generateStats(model, ctx) {
  const dir = path.join(ctx.out, 'stats');
  fs.mkdirSync(dir, {recursive: true});
  const entries = [...model.entries.values()];
  let written = 0;

  const write = (relPath, slug, content) => {
    const file = path.join(dir, relPath);
    fs.mkdirSync(path.dirname(file), {recursive: true});
    ctx.reserve(`/${slug}/`);
    fs.writeFileSync(file, content);
    written++;
  };

  // ---------------------------------------------------------------- hub
  write('000-hub.md', 'stats', hub(entries, ctx));

  // ------------------------------------------------------- field coverage
  write('fields.md', 'stats/fields', fieldsPage(entries));

  // -------------------------------------------------- support rate matrix
  write('support.md', 'stats/support', supportPage(entries, ctx));

  // --------------------------------------------------------- status lists
  const statusLists = [
    ['experimental', 'Experimental entries', (e) => e.status.experimental === true, 'experimental'],
    ['deprecated', 'Deprecated entries', (e) => e.status.deprecated === true, 'deprecated'],
    ['non-standard', 'Non-standard entries', (e) => e.status.standard_track === false, 'non-standard'],
    ['no-status', 'Entries without status data', (e) => !e.hasStatus, 'no status'],
  ];
  for (const [id, label, predicate, note] of statusLists) {
    const list = entries.filter(predicate);
    listingPages(write, {
        title: `${label} (${list.length})`,
        description: `${list.length} of the ${entries.length} BCD entries are marked ${note}.`,
        title: `${label} (${list.length})`,
        description: `${list.length} of the ${entries.length} BCD entries are marked ${note}.`,
        slug: `stats/${id}`,
        intro: `**${list.length}** of ${entries.length} entries (${pct(list.length, entries.length)}) are ${note}. Filter further in the [Explorer](/explorer/?status=${id}).`,
        entries: list,
        ctx,
      });
  }

  // --------------------------------------------------------- interesting buckets
  const buckets = [
    ['flags', 'Behind a flag or preference', (e) => BROWSER_IDS.some((id) => e.support[id].flags.length)],
    ['partial', 'Partial implementations', (e) => BROWSER_IDS.some((id) => e.support[id].code === 'p')],
    ['prefixed', 'Prefixed or alternative names', (e) => BROWSER_IDS.some((id) => e.support[id].prefix || e.support[id].alternativeName)],
    ['removed', 'Support was removed', (e) => BROWSER_IDS.some((id) => e.support[id].removed)],
    ['preview', 'Preview-channel only', (e) => BROWSER_IDS.some((id) => e.support[id].code === 'v')],
    ['no-impl-url', 'With an implementation track recorded', (e) => BROWSER_IDS.some((id) => e.support[id].implUrls.length)],
    ['with-notes', 'Carrying notes', (e) => BROWSER_IDS.some((id) => e.support[id].notes.length)],
    ['unsupported-entirely', 'Supported by no tracked browser', (e) => !BROWSER_IDS.some((id) => isSupportive(e.support[id].code))],
    ['single-browser', 'Supported by exactly one browser', (e) => BROWSER_IDS.filter((id) => isSupportive(e.support[id].code)).length === 1],
    ['all-browsers', 'Supported by every tracked browser', (e) => BROWSER_IDS.every((id) => e.support[id].code === 'y')],
    ['with-spec', 'With a specification URL', (e) => e.specUrls.length > 0],
    ['no-spec', 'Without a specification URL', (e) => e.specUrls.length === 0],
    ['with-description', 'Carrying a BCD description', (e) => Boolean(e.description)],
    ['in-a-collection', 'Tagged with a web-features collection', (e) => e.featureGroups.length > 0],
  ];
  for (const [id, label, predicate] of buckets) {
    const list = entries.filter(predicate);
    listingPages(write, {
      title: `${label} (${list.length.toLocaleString('en-US')})`,
      description: `${list.length} of ${entries.length} BCD entries match “${label}”.`,
      slug: `stats/${id}`,
      intro: `**${list.length.toLocaleString('en-US')}** of ${entries.length} entries (${pct(list.length, entries.length)}).`,
      entries: list,
      ctx,
      perBrowser: id === 'flags' || id === 'partial',
    });
  }

  // ------------------------------------------------------------- first / lag
  write('first-shipped.md', 'stats/first-shipped', firstShipped(entries, ctx));
  write('lag.md', 'stats/lag', lag(entries, ctx));
  write('gaps.md', 'stats/gaps', gaps(entries, ctx));
  write('years.md', 'stats/years', years(entries, ctx));

  // --------------------------------------------------------- per namespace
  for (const ns of NAMESPACES) {
    const subset = entries.filter((entry) => entry.ns === ns);
    if (!subset.length) continue;
    write(`namespace-${slugOf(ns)}.md`, `stats/namespace/${slugOf(ns)}`, namespaceStats(ns, subset, ctx));
  }

  ctx.log(`stats: ${written} pages`);
  return {written};
}

function pct(part, total) {
  return `${((part / (total || 1)) * 100).toFixed(1)}%`;
}

function hub(entries, ctx) {
  const globalStats = groupStats(entries);
  const rows = BROWSER_IDS.map((id) => {
    const counts = globalStats.byState[id];
    const supportive = (counts.y ?? 0) + (counts.p ?? 0) + (counts.f ?? 0) + (counts.v ?? 0);
    return [
      `[${BROWSERS[id].name}](/browsers/${slugOf(id)}/)`,
      BROWSERS[id].type,
      BROWSERS[id].current?.version ?? '—',
      String(supportive),
      pct(supportive, entries.length),
      String(counts.y ?? 0),
      String(counts.p ?? 0),
      String(counts.f ?? 0),
      String(counts.r ?? 0),
      String(counts.n ?? 0),
      String(counts['-'] ?? 0),
    ];
  }).sort((a, b) => Number(b[3].replace(/,/g, '')) - Number(a[3].replace(/,/g, '')));

  const namespaces = NAMESPACES.map((ns) => {
    const subset = entries.filter((entry) => entry.ns === ns);
    const stats = groupStats(subset);
    return [
      `[${NAMESPACE_LABELS[ns] ?? ns}](/features/${slugOf(ns)}/)`,
      `[stats](/stats/namespace/${slugOf(ns)}/)`,
      String(subset.length),
      String(subset.filter((e) => e.subfeatures.length).length),
      String(stats.supportedAll),
      String(stats.baseline),
      String(subset.filter((e) => e.status.experimental).length),
      String(subset.filter((e) => e.status.deprecated).length),
      String(subset.filter((e) => e.status.standard_track === false).length),
      pct(stats.baseline, subset.length),
    ];
  });

  return [
    fm({
      title: 'Statistics',
      description: `Aggregates over ${entries.length.toLocaleString('en-US')} MDN browser-compat-data entries and ${BROWSER_IDS.length} browsers: support rates, flags, prefixes, removals, shipping lag and field coverage.`,
      sidebar_label: 'Overview',
      slug: '/stats',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    'Everything on this page is derived from the same data the entry pages show. Sub-pages list the actual entries behind each number.',
    '',
    table(
      ['Metric', 'Value'],
      [
        ['Entries', entries.length.toLocaleString('en-US')],
        ['Browsers tracked', String(BROWSER_IDS.length)],
        ['Support statements', String(entries.reduce((sum, e) => sum + e.browsersWithData, 0).toLocaleString('en-US'))],
        ['Namespaces', String(NAMESPACES.length)],
        ['Groups', String(ctx.model.groups.size)],
        ['Entries fully supported everywhere', String(entries.filter((e) => BROWSER_IDS.every((id) => e.support[id].code === 'y')).length)],
        ['Baseline available (derived)', `${globalStats.baseline} (${pct(globalStats.baseline, entries.length)})`],
        ['Supported by all four core families', `${globalStats.supportedAll} (${pct(globalStats.supportedAll, entries.length)})`],
        ['Not supported by any core family', String(globalStats.supportedNone)],
        ['Experimental', String(entries.filter((e) => e.status.experimental).length)],
        ['Deprecated', String(entries.filter((e) => e.status.deprecated).length)],
        ['Non-standard', String(entries.filter((e) => e.status.standard_track === false).length)],
        ['Entries needing a flag somewhere', String(globalStats.withFlags)],
        ['Entries with notes', String(entries.filter((e) => BROWSER_IDS.some((id) => e.support[id].notes.length)).length)],
        ['Entries with an implementation track', String(entries.filter((e) => BROWSER_IDS.some((id) => e.support[id].implUrls.length)).length)],
        ['Entries with a spec URL', String(entries.filter((e) => e.specUrls.length).length)],
        ['Entries with an MDN URL', String(entries.filter((e) => e.mdnUrl).length)],
        ['web-features collections', String(new Set(entries.flatMap((e) => e.featureGroups)).size)],
      ],
    ),
    '',
    '## Support rate per browser',
    '',
    table(
      ['Browser', 'Type', 'Current', 'Any support', 'Rate', '✅ Full', '🟠 Partial', '⚑ Flag', '🚫 Removed', '❌ None', '· No data'],
      rows,
    ),
    '',
    '## Per namespace',
    '',
    table(
      ['Namespace', 'Stats', 'Entries', 'With sub-features', 'All core families', 'Baseline ready', 'Experimental', 'Deprecated', 'Non-standard', 'Baseline %'],
      namespaces,
    ),
    '',
    '## Deep dives',
    '',
    '- [Field coverage](/stats/fields/) — how often each BCD field is filled in.',
    '- [Support matrix per namespace](/stats/support/) — the same numbers split by namespace.',
    '- [Experimental](/stats/experimental/), [Deprecated](/stats/deprecated/), [Non-standard](/stats/non-standard/) entries.',
    '- [Behind a flag](/stats/flags/), [partial implementations](/stats/partial/), [prefixes](/stats/prefixed/), [removals](/stats/removed/).',
    '- [Who shipped first](/stats/first-shipped/), [shipping lag](/stats/lag/), [coverage gaps](/stats/gaps/), [by year](/stats/years/).',
    '',
    legend(),
  ].join('\n');
}

function fieldsPage(entries) {
  const compatCounts = {};
  const supportCounts = {};
  const flagCounts = {};
  const browserCounts = {};
  const releaseCounts = {};
  const samples = {};

  for (const entry of entries) {
    for (const [key, value] of Object.entries(entry.compat)) {
      compatCounts[key] = (compatCounts[key] ?? 0) + 1;
      if (!(key in samples) && value !== undefined && value !== null) samples[`compat.${key}`] = summarise(value);
    }
    if (entry.compat.status) {
      for (const key of Object.keys(entry.compat.status)) supportCounts[`status.${key}`] = (supportCounts[`status.${key}`] ?? 0) + 1;
    }
    for (const [id, value] of Object.entries(entry.compat.support ?? {})) {
      const statements = Array.isArray(value) ? value : [value];
      for (const statement of statements) {
        if (!statement || typeof statement !== 'object') continue;
        for (const key of Object.keys(statement)) {
          supportCounts[key] = (supportCounts[key] ?? 0) + 1;
          if (!samples[`support.${key}`]) samples[`support.${key}`] = summarise(statement[key]);
        }
        for (const flag of statement.flags ?? []) {
          for (const key of Object.keys(flag)) {
            flagCounts[key] = (flagCounts[key] ?? 0) + 1;
            if (!samples[`flag.${key}`]) samples[`flag.${key}`] = summarise(flag[key]);
          }
        }
      }
      // which browsers appear in the support map at all
      browserCounts[id] = (browserCounts[id] ?? 0) + 1;
    }
  }

  for (const browser of Object.values(BROWSERS)) {
    for (const key of Object.keys(browser.raw)) browserCounts[`browser.${key}`] = (browserCounts[`browser.${key}`] ?? 0) + 1;
    for (const release of browser.releases) {
      for (const key of Object.keys(release)) {
        if (key === 'version') continue;
        releaseCounts[key] = (releaseCounts[key] ?? 0) + 1;
      }
    }
  }

  const block = (title, counts, prefixNote) =>
    [
      `### ${title}`,
      '',
      table(
        ['Field', 'Occurrences', 'Share', 'Example value'],
        Object.entries(counts)
          .sort((a, b) => b[1] - a[1])
          .map(([key, count]) => [
            `\`${key}\``,
            count.toLocaleString('en-US'),
            prefixNote === 'entries' ? pct(count, entries.length) : '',
            cell(samples[`compat.${key}`] ?? samples[`support.${key}`] ?? samples[`flag.${key}`] ?? ''),
          ]),
      ),
      '',
    ].join('\n');

  return [
    fm({
      title: 'Field coverage',
      description: `How often every field of MDN browser-compat-data is actually filled in across ${entries.length.toLocaleString('en-US')} entries and ${BROWSER_IDS.length} browsers.`,
      sidebar_label: 'Field coverage',
      slug: '/stats/fields',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Statistics', '/stats/']]),
    '',
    `Counts of every key that appears in the dataset. What the fields *mean* lives in the [data dictionary](/reference/data-dictionary/).`,
    '',
    block('`__compat` objects', compatCounts, 'entries'),
    block('Support statements', supportCounts),
    block('Flag objects', flagCounts),
    '### Browsers mentioned in support maps',
    '',
    table(
      ['Browser id', 'Entries mentioning it', 'Share of entries'],
      Object.entries(browserCounts)
        .filter(([key]) => !key.startsWith('browser.'))
        .sort((a, b) => b[1] - a[1])
        .map(([key, count]) => [key, count.toLocaleString('en-US'), pct(count, entries.length)]),
    ),
    '',
    '### Fields on browser metadata',
    '',
    table(
      ['Field', 'Browsers / releases with the field'],
      [
        ...Object.entries(browserCounts)
          .filter(([key]) => key.startsWith('browser.'))
          .map(([key, count]) => [`\`${key.replace('browser.', '')}\``, String(count)]),
        ...Object.entries(releaseCounts).map(([key, count]) => [`\`releases[].${key}\``, count.toLocaleString('en-US')]),
      ],
    ),
    '',
  ].join('\n');
}

function summarise(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

function supportPage(entries, ctx) {
  const namespaces = NAMESPACES.filter((ns) => entries.some((entry) => entry.ns === ns));
  const rows = [];
  for (const ns of namespaces) {
    const subset = entries.filter((entry) => entry.ns === ns);
    const tally = tallyEntries(subset);
    for (const id of BROWSER_IDS) {
      const counts = tally[id];
      const supportive = (counts.y ?? 0) + (counts.p ?? 0) + (counts.f ?? 0) + (counts.v ?? 0);
      rows.push([
        NAMESPACE_LABELS[ns] ?? ns,
        BROWSERS[id].name,
        String(subset.length),
        String(counts.y ?? 0),
        String(counts.p ?? 0),
        String(counts.f ?? 0),
        String(counts.v ?? 0),
        String(counts.r ?? 0),
        String(counts.n ?? 0),
        String(counts['-'] ?? 0),
        pct(supportive, subset.length),
      ]);
    }
  }
  return [
    fm({
      title: 'Support matrix by namespace',
      description: `Support counts for every browser × namespace combination in MDN browser-compat-data.`,
      sidebar_label: 'Support matrix',
      slug: '/stats/support',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Statistics', '/stats/']]),
    '',
    'One row per browser inside each namespace. “Any support” counts full, partial, flagged and preview support.',
    '',
    table(
      ['Namespace', 'Browser', 'Entries', '✅', '🟠', '⚑', '🧪', '🚫', '❌', '·', 'Any support'],
      rows,
    ),
    '',
  ].join('\n');
}

function listingPages(write, {title, description, slug, intro, entries, ctx, perBrowser}) {
  const sorted = [...entries].sort((a, b) => (a.key < b.key ? -1 : 1));
  const allPages = Math.ceil(sorted.length / GROUP_PAGE_SIZE);
  const pages = Math.min(allPages, CAP);
  const base = `/${slug}`;
  const stats = groupStats(entries);
  for (let page = 1; page <= pages; page++) {
    const slice = sorted.slice((page - 1) * GROUP_PAGE_SIZE, page * GROUP_PAGE_SIZE);
    write(
      page === 1 ? `list-${slug.split('/').pop()}.md` : `list-${slug.split('/').pop()}-p${page}.md`,
      page === 1 ? slug : `${slug}/page-${page}`,
      listingPage({
        title: page === 1 ? title : `${title} — page ${page}`,
        description,
        slug: page === 1 ? `/${slug}` : `${base}/page-${page}`,
        sidebar: page === 1 ? 'visible' : 'hidden',
        intro,
        entries: slice,
        total: sorted.length,
        stats,
        page,
        pages,
        allPages,
        base,
        ctx,
        perBrowser,
      }),
    );
  }
}

function listingPage({title, description, slug, sidebar, intro, entries, total, stats, page, pages, allPages, base, ctx, perBrowser}) {
  const parts = [
    fm({
      title,
      description,
      sidebar_label: title.replace(/\s*\(.*/, ''),
      slug,
      sidebar: sidebar === 'hidden' ? 'hidden' : undefined,
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Statistics', '/stats/']]),
    '',
    intro,
    '',
    table(
      ['Metric', 'Value'],
      [
        ['Entries in this listing', total.toLocaleString('en-US')],
        ['Entries on this page', entries.length.toLocaleString('en-US')],
        ['Share of the dataset', pct(total, ctx.model.entries.size)],
        ['Namespaces involved', String(new Set(entries.map((e) => e.ns)).size)],
        ['Groups involved', String(new Set(entries.map((e) => e.groupKey)).size)],
        ['Baseline ready', String(stats.baseline)],
        ['Experimental', String(entries.filter((e) => e.status.experimental).length)],
        ['Deprecated', String(entries.filter((e) => e.status.deprecated).length)],
      ],
    ),
    '',
  ];
  if (perBrowser) {
    parts.push('## Which browsers this affects', '', stateCountsTable(tallyEntries(entries), entries.length), '');
  }
  parts.push(
    `## Entries (page ${page} of ${pages})`,
    '',
    pagination({base, current: page, total: pages}),
    table(
      ['Entry', 'Sub', ...matrixHeader()],
      entries.map((entry) => [
        `[${cell(entry.key)}](${ctx.urlOf(entry.key)})`,
        entry.subfeatures.length ? String(entry.subfeatures.length) : '—',
        ...matrixRow(entry),
      ]),
    ),
    allPages > pages
      ? `Of the ${total.toLocaleString('en-US')} matching entries, the first ${(pages * GROUP_PAGE_SIZE).toLocaleString('en-US')} are paginated here — find the rest with the [Explorer](/explorer/).`
      : '',
    '',
    legend(),
  );
  return parts.filter(Boolean).join('\n');
}

function firstShipped(entries, ctx) {
  const counts = {};
  for (const entry of entries) {
    const id = entry.firstSupportBrowser ?? 'none';
    counts[id] = (counts[id] ?? 0) + 1;
  }
  const rows = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => {
      const subset = entries.filter((entry) => (entry.firstSupportBrowser ?? 'none') === id);
      const coreWide = subset.filter((entry) => entry.coreSupport.every((code) => code === 'y')).length;
      return [
        id === 'none' ? '_no browser supports it_' : `[${BROWSERS[id].name}](/browsers/${slugOf(id)}/)`,
        count.toLocaleString('en-US'),
        pct(count, entries.length),
        String(coreWide),
        pct(coreWide, count),
      ];
    });

  const perNamespace = NAMESPACES.map((ns) => {
    const subset = entries.filter((entry) => entry.ns === ns);
    const tally = {};
    for (const entry of subset) tally[entry.firstSupportBrowser ?? 'none'] = (tally[entry.firstSupportBrowser ?? 'none'] ?? 0) + 1;
    const winner = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
    return [
      NAMESPACE_LABELS[ns] ?? ns,
      String(subset.length),
      winner ? (winner[0] === 'none' ? 'nobody' : BROWSERS[winner[0]].name) : '—',
      winner ? String(winner[1]) : '—',
      Object.entries(tally)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([id, count]) => `${id === 'none' ? 'nobody' : BROWSERS[id]?.name ?? id} ${count}`)
        .join(' · '),
    ];
  });

  const examples = entries
    .filter((entry) => entry.firstSupport)
    .sort((a, b) => (a.firstSupport.date < b.firstSupport.date ? 1 : -1))
    .slice(0, 120);

  return [
    fm({
      title: 'Who shipped it first',
      description: 'Which browser was first to support each entry, per MDN browser-compat-data statements.',
      sidebar_label: 'First shipped',
      slug: '/stats/first-shipped',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Statistics', '/stats/']]),
    '',
    '“First” means the browser with the earliest release date among the browsers that support the entry — the other browsers may simply be missing data.',
    '',
    table(['First browser', 'Entries', 'Share', '…and now in all core families', 'Rate'], rows),
    '',
    '## Per namespace',
    '',
    table(['Namespace', 'Entries', 'Most frequent first browser', 'Entries', 'Top 4'], perNamespace),
    '',
    '## Most recently first shipped',
    '',
    table(
      ['Entry', 'First browser', 'Version', 'Date', 'Support now'],
      examples.map((entry) => [
        `[${cell(entry.key)}](${ctx.urlOf(entry.key)})`,
        BROWSERS[entry.firstSupport.browser].name,
        entry.firstSupport.version ?? '—',
        entry.firstSupport.date,
        BROWSER_IDS.filter((id) => isSupportive(entry.support[id].code))
          .map((id) => BROWSERS[id].name)
          .slice(0, 6)
          .join(', '),
      ]),
    ),
    '',
  ].join('\n');
}

function lag(entries, ctx) {
  const pairs = [];
  for (let i = 0; i < CORE_FAMILIES.length; i++) {
    for (let j = i + 1; j < CORE_FAMILIES.length; j++) {
      const a = CORE_FAMILIES[i];
      const b = CORE_FAMILIES[j];
      const items = [];
      for (const entry of entries) {
        const da = dateOf(entry, a);
        const db = dateOf(entry, b);
        if (!da || !db) continue;
        items.push({entry, months: Math.abs(Date.parse(db) - Date.parse(da)) / (1000 * 60 * 60 * 24 * 30.44), leader: da < db ? a.label : b.label});
      }
      items.sort((x, y) => y.months - x.months);
      const avg = items.length ? items.reduce((sum, item) => sum + item.months, 0) / items.length : 0;
      pairs.push([
        `[${a.label} vs ${b.label}](/compare/${[a.id, b.id].sort().join('-vs-')}/)`,
        String(items.length),
        `${avg.toFixed(1)} months`,
        `${(items.length ? items[Math.floor(items.length / 2)].months : 0).toFixed(1)} months`,
        String(items.filter((item) => item.months <= 1).length),
        String(items.filter((item) => item.months > 24).length),
        items[0] ? `${items[0].entry.key} (${items[0].months.toFixed(0)} mo, ${items[0].leader} first)` : '—',
      ]);
    }
  }

  const all = [];
  for (const entry of entries) {
    const dates = CORE_FAMILIES.map((family) => dateOf(entry, family)).filter(Boolean);
    if (dates.length < CORE_FAMILIES.length) continue;
    const span = (Math.max(...dates.map(Date.parse)) - Math.min(...dates.map(Date.parse))) / (1000 * 60 * 60 * 24 * 30.44);
    all.push({entry, span});
  }
  all.sort((a, b) => b.span - a.span);

  return [
    fm({
      title: 'Cross-browser shipping lag',
      description: 'How long each core browser family takes to catch up with the others, measured from BCD version_added + release dates.',
      sidebar_label: 'Shipping lag',
      slug: '/stats/lag',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Statistics', '/stats/']]),
    '',
    'Measured over entries where both families have a dated first-support statement. Months are calendar months between release dates.',
    '',
    '## Core family pairs',
    '',
    table(['Pair', 'Comparable entries', 'Average gap', 'Median gap', '≤ 1 month', '> 24 months', 'Longest gap'], pairs),
    '',
    '## Entries that took the whole industry longest',
    '',
    table(
      ['Entry', 'Spread across core families (months)', 'Chrome', 'Edge', 'Firefox', 'Safari'],
      all.slice(0, 100).map(({entry, span}) => [
        `[${cell(entry.key)}](${ctx.urlOf(entry.key)})`,
        span.toFixed(1),
        ...CORE_FAMILIES.map((family) => `${badge(entry.support[family.id], {version: true, link: false})} ${dateOf(entry, family) ?? ''}`.trim()),
      ]),
    ),
    '',
    legend(),
  ].join('\n');
}

function dateOf(entry, family) {
  const dates = family.members
    .map((id) => entry.support[id])
    .filter((info) => info.code === 'y' && info.date)
    .map((info) => info.date);
  return dates.length === family.members.length ? dates.sort().slice(-1)[0] : null;
}

function gaps(entries, ctx) {
  const rows = BROWSER_IDS.map((id) => {
    const missing = entries.filter((entry) => !entry.support[id].hasData);
    const unknown = entries.filter((entry) => entry.support[id].code === 'u');
    const explicit = entries.filter((entry) => entry.support[id].code === 'n');
    return [
      `[${BROWSERS[id].name}](/browsers/${slugOf(id)}/)`,
      String(missing.length),
      pct(missing.length, entries.length),
      String(unknown.length),
      String(explicit.length),
      String(entries.filter((entry) => entry.support[id].code === '-').length),
    ];
  });
  const sparse = entries
    .filter((entry) => entry.browsersWithData < BROWSER_IDS.length)
    .sort((a, b) => a.browsersWithData - b.browsersWithData)
    .slice(0, 120);
  return [
    fm({
      title: 'Coverage gaps',
      description: 'Where MDN browser-compat-data stores no statement for a browser, and which entries are the least documented.',
      sidebar_label: 'Coverage gaps',
      slug: '/stats/gaps',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Statistics', '/stats/']]),
    '',
    'A missing statement is not the same as “not supported”: it means the data simply does not say. Absence is most common for browsers the entry never considered (e.g. server runtimes have no statement for most CSS).',
    '',
    table(['Browser', 'Entries with no statement', 'Share', 'Unknown', 'Explicitly unsupported', "No-data state '·'"], rows),
    '',
    '## Least documented entries',
    '',
    table(
      ['Entry', 'Browsers with data', 'States'],
      sparse.map((entry) => [
        `[${cell(entry.key)}](${ctx.urlOf(entry.key)})`,
        `${entry.browsersWithData} / ${BROWSER_IDS.length}`,
        entry.supportString,
      ]),
    ),
    '',
  ].join('\n');
}

function years(entries, ctx) {
  const byYear = {};
  for (const entry of entries) {
    for (const id of BROWSER_IDS) {
      const info = entry.support[id];
      if (!info.supported || !info.date) continue;
      const year = info.date.slice(0, 4);
      byYear[year] ??= {};
      byYear[year][id] = (byYear[year][id] ?? 0) + 1;
    }
  }
  const years = Object.keys(byYear).sort();
  return [
    fm({
      title: 'Support by year',
      description: 'How many entries each browser supported as of the end of each year, derived from version_added and release dates.',
      sidebar_label: 'By year',
      slug: '/stats/years',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Statistics', '/stats/']]),
    '',
    'Cumulative: how many entries had *ever* been supported by that browser up to the end of the year. Per-release detail lives on the [timelines](/timeline/).',
    '',
    table(
      ['Year', ...BROWSER_IDS.map((id) => BROWSERS[id].name)],
      years.map((year) => [
        `**${year}**`,
        ...BROWSER_IDS.map((id) => {
          let sum = 0;
          for (const other of years) {
            if (other > year) break;
            sum += byYear[other][id] ?? 0;
          }
          return String(sum);
        }),
      ]),
    ),
    '',
    '## Entries per year, first support anywhere',
    '',
    table(
      ['Year', 'Entries whose first-ever support happened', 'Baseline newly available'],
      years.map((year) => [
        year,
        String(entries.filter((entry) => entry.firstSupport?.date?.startsWith(year)).length),
        String(entries.filter((entry) => entry.baseline.year === Number(year)).length),
      ]),
    ),
    '',
  ].join('\n');
}

function namespaceStats(ns, entries, ctx) {
  const stats = groupStats(entries);
  const oldest = entries.filter((entry) => entry.firstSupport).sort((a, b) => (a.firstSupport.date < b.firstSupport.date ? -1 : 1));
  return [
    fm({
      title: `${NAMESPACE_LABELS[ns] ?? ns} statistics`,
      description: `Support statistics for the ${NAMESPACE_LABELS[ns] ?? ns} namespace: ${entries.length} entries, ${BROWSER_IDS.length} browsers.`,
      sidebar_label: `${NAMESPACE_LABELS[ns] ?? ns}`,
      slug: `/stats/namespace/${slugOf(ns)}`,
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([
      ['Statistics', '/stats/'],
      [NAMESPACE_LABELS[ns] ?? ns, `/features/${slugOf(ns)}/`],
    ]),
    '',
    table(
      ['Metric', 'Value'],
      [
        ['Entries', String(entries.length)],
        ['Groups', String(new Set(entries.map((e) => e.groupKey)).size)],
        ['Support statements', String(entries.reduce((sum, e) => sum + e.browsersWithData, 0))],
        ['Baseline ready', `${stats.baseline} (${pct(stats.baseline, entries.length)})`],
        ['Supported by all core families', String(stats.supportedAll)],
        ['Supported by none of the core families', String(stats.supportedNone)],
        ['Needs a flag somewhere', String(stats.withFlags)],
        ['Experimental', String(entries.filter((e) => e.status.experimental).length)],
        ['Deprecated', String(entries.filter((e) => e.status.deprecated).length)],
        ['Non-standard', String(entries.filter((e) => e.status.standard_track === false).length)],
        ['With a spec URL', String(entries.filter((e) => e.specUrls.length).length)],
        ['With an MDN URL', String(entries.filter((e) => e.mdnUrl).length)],
        ['With a description', String(entries.filter((e) => e.description).length)],
        ['With tags', String(entries.filter((e) => e.tags.length).length)],
      ],
    ),
    '',
    '## Per browser',
    '',
    stateCountsTable(stats.byState, entries.length),
    '',
    '## Oldest entries in the namespace',
    '',
    table(
      ['Entry', 'First support', 'Date', 'Now supported by'],
      oldest.slice(0, 40).map((entry) => [
        `[${cell(entry.key)}](${ctx.urlOf(entry.key)})`,
        BROWSERS[entry.firstSupport.browser].name,
        entry.firstSupport.date,
        String(BROWSER_IDS.filter((id) => isSupportive(entry.support[id].code)).length),
      ]),
    ),
    '',
    '## Groups in this namespace',
    '',
    table(
      ['Group', 'Entries', 'Baseline ready', 'All core families'],
      [...new Set(entries.map((e) => e.groupKey))].sort().map((key) => {
        const group = ctx.model.groups.get(key);
        return [
          `[${cell(key)}](${group ? `/features/${key.split('/').map(slugOf).join('/')}/` : '#'})`,
          String(group?.entries.length ?? 0),
          String((group?.entries ?? []).filter((e) => e.baseline.available).length),
          String((group?.entries ?? []).filter((e) => e.coreSupport.every((code) => code === 'y')).length),
        ];
      }),
    ),
    '',
    legend(),
  ].join('\n');
}
