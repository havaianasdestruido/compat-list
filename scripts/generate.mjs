import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const BCD_PATH = path.join(ROOT, 'node_modules', '@mdn', 'browser-compat-data', 'data.json');

const DOCS_DIR = path.join(ROOT, 'docs');
const ENTRIES_DIR = path.join(DOCS_DIR, 'entries');
const BROWSERS_DIR = path.join(DOCS_DIR, 'browsers');
const COMPARISONS_DIR = path.join(DOCS_DIR, 'comparisons');
const CATEGORIES_DIR = path.join(DOCS_DIR, 'categories');
const STATIC_DATA_DIR = path.join(ROOT, 'static', 'data');

const BASE_DOCS = '/compat-list/docs';

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function cleanDir(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  ensureDir(dir);
}

function escapeMdTable(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function yamlStr(value) {
  return JSON.stringify(String(value ?? ''));
}

function safeSlug(segments) {
  // Join segments with __ and replace unsafe filename chars
  return segments
    .map((s) =>
      String(s)
        .replace(/[^a-zA-Z0-9._-]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'entry'
    )
    .join('__');
}

function formatSupportCell(raw) {
  if (raw === undefined || raw === null) return { status: 'unknown', label: 'Unknown', version: '', details: '' };
  const list = Array.isArray(raw) ? raw : [raw];
  const first = list[0];

  const hasYes = list.some((s) => s.version_added && s.version_added !== false && !s.partial_implementation);
  const hasPartial = list.some((s) => s.version_added && s.version_added !== false && s.partial_implementation);
  const hasFlag = list.some((s) => Array.isArray(s.flags) && s.flags.length > 0);
  const hasPrefix = list.some((s) => Boolean(s.prefix));
  const hasNo = list.every((s) => s.version_added === false);
  const hasUnknown = list.every((s) => s.version_added === null || s.version_added === undefined);

  let status = 'unknown';
  if (hasYes) status = 'yes';
  else if (hasPartial) status = 'partial';
  else if (hasNo) status = 'no';
  else if (hasUnknown) status = 'unknown';

  const parts = [];
  for (const s of list) {
    let ver = '';
    if (s.version_added === true) ver = 'Yes';
    else if (s.version_added === false) ver = 'No';
    else if (s.version_added === null || s.version_added === undefined) ver = 'Unknown';
    else ver = String(s.version_added);

    if (s.version_removed) ver += ` (removed ${s.version_removed})`;
    if (s.version_last) ver += ` (last ${s.version_last})`;
    if (s.partial_implementation) ver += ' [partial]';
    if (s.prefix) ver += ` [prefix: ${s.prefix}]`;
    if (s.alternative_name) ver += ` [alt: ${s.alternative_name}]`;
    if (Array.isArray(s.flags) && s.flags.length > 0) {
      const flagNames = s.flags.map((f) => f.name).filter(Boolean).join(', ');
      ver += ` [flag${flagNames ? `: ${flagNames}` : ''}]`;
    }
    if (s.notes) {
      const noteText = Array.isArray(s.notes) ? s.notes.join(' / ') : String(s.notes);
      ver += ` — ${noteText}`;
    }
    if (s.impl_url) {
      const urls = Array.isArray(s.impl_url) ? s.impl_url : [s.impl_url];
      ver += ` (impl: ${urls.join(', ')})`;
    }
    parts.push(ver);
  }

  let shortVer = '';
  if (first.version_added === true) shortVer = 'yes';
  else if (first.version_added === false) shortVer = 'no';
  else if (first.version_added === null || first.version_added === undefined) shortVer = '?';
  else shortVer = String(first.version_added);

  return {
    status,
    version: shortVer,
    hasFlag,
    hasPrefix,
    label: parts.join('<br/>'),
  };
}

function pct(n, total) {
  if (!total) return '0.0%';
  return `${((n / total) * 100).toFixed(1)}%`;
}

function main() {
  console.log('Reading @mdn/browser-compat-data...');
  const raw = fs.readFileSync(BCD_PATH, 'utf8');
  const bcd = JSON.parse(raw);

  const meta = bcd.__meta || {};
  const browsers = bcd.browsers || {};
  const browserIds = Object.keys(browsers);
  const categories = Object.keys(bcd).filter((k) => k !== '__meta' && k !== 'browsers');

  console.log(`BCD v${meta.version} | ${browserIds.length} browsers | ${categories.length} categories`);

  // Clean output directories
  cleanDir(ENTRIES_DIR);
  cleanDir(BROWSERS_DIR);
  cleanDir(COMPARISONS_DIR);
  cleanDir(CATEGORIES_DIR);
  cleanDir(STATIC_DATA_DIR);

  // Collect all entries
  const entries = [];
  const entriesByCategory = {};
  const slugUsedByCat = {};

  function uniqueSlug(cat, segments) {
    if (!slugUsedByCat[cat]) slugUsedByCat[cat] = new Map();
    const base = safeSlug(segments);
    const map = slugUsedByCat[cat];
    const count = map.get(base) || 0;
    map.set(base, count + 1);
    return count === 0 ? base : `${base}_${count}`;
  }

  function walk(node, cat, pathSegments, parentPath) {
    if (!node || typeof node !== 'object') return;
    let currentPath = parentPath;
    if (node.__compat) {
      const fullPath = pathSegments.join('.');
      const slug = uniqueSlug(cat, pathSegments.slice(1));
      const compat = node.__compat;
      const children = [];
      const entry = {
        cat,
        path: fullPath,
        name: pathSegments[pathSegments.length - 1],
        slug,
        parentPath,
        compat,
        children,
      };
      entries.push(entry);
      if (!entriesByCategory[cat]) entriesByCategory[cat] = [];
      entriesByCategory[cat].push(entry);
      currentPath = fullPath;
    }
    for (const [k, v] of Object.entries(node)) {
      if (k === '__compat' || k === '__meta') continue;
      if (v && typeof v === 'object') {
        walk(v, cat, [...pathSegments, k], currentPath);
      }
    }
  }

  for (const cat of categories) {
    walk(bcd[cat], cat, [cat], null);
  }

  // Link children to parents
  const entryByPath = new Map(entries.map((e) => [e.path, e]));
  for (const e of entries) {
    if (e.parentPath && entryByPath.has(e.parentPath)) {
      entryByPath.get(e.parentPath).children.push({
        name: e.name,
        path: e.path,
        slug: e.slug,
        cat: e.cat,
      });
    }
  }

  console.log(`Collected ${entries.length} __compat entries.`);

  // Aggregate browser stats (overall + per-category)
  const stats = {};
  const catStats = {};
  for (const bId of browserIds) {
    stats[bId] = {
      yes: 0,
      partial: 0,
      no: 0,
      unknown: 0,
      flagged: 0,
      prefixed: 0,
      deprecatedYes: 0,
      experimentalYes: 0,
    };
    catStats[bId] = {};
    for (const cat of categories) {
      catStats[bId][cat] = { yes: 0, partial: 0, no: 0, unknown: 0, total: 0 };
    }
  }

  let deprecatedCount = 0;
  let experimentalCount = 0;
  let standardCount = 0;

  // Compact index for /explore and /compare
  // Each item: [catIdx, path, slug, statusBits, supportArray]
  // statusBits: 1=standard_track, 2=experimental, 4=deprecated
  // supportArray entry: "y:ver" | "p:ver" | "n" | "u" (+ "f" if flagged, "x" if prefixed)
  const compactEntries = [];

  // Write individual entry pages
  for (const cat of categories) {
    ensureDir(path.join(ENTRIES_DIR, cat));
  }

  for (let idx = 0; idx < entries.length; idx++) {
    const e = entries[idx];
    const compat = e.compat || {};
    const status = compat.status || {};
    const isStd = Boolean(status.standard_track);
    const isExp = Boolean(status.experimental);
    const isDep = Boolean(status.deprecated);
    if (isStd) standardCount++;
    if (isExp) experimentalCount++;
    if (isDep) deprecatedCount++;

    const statusBits = (isStd ? 1 : 0) | (isExp ? 2 : 0) | (isDep ? 4 : 0);
    const support = compat.support || {};
    const compactSupport = [];

    const tableRows = [];
    for (const bId of browserIds) {
      const bName = browsers[bId]?.name || bId;
      const cell = formatSupportCell(support[bId]);

      const st = stats[bId];
      const cst = catStats[bId][e.cat];
      cst.total++;

      if (cell.status === 'yes') {
        st.yes++;
        cst.yes++;
        if (isDep) st.deprecatedYes++;
        if (isExp) st.experimentalYes++;
      } else if (cell.status === 'partial') {
        st.partial++;
        cst.partial++;
      } else if (cell.status === 'no') {
        st.no++;
        cst.no++;
      } else {
        st.unknown++;
        cst.unknown++;
      }
      if (cell.hasFlag) st.flagged++;
      if (cell.hasPrefix) st.prefixed++;

      let code = cell.status === 'yes' ? 'y' : cell.status === 'partial' ? 'p' : cell.status === 'no' ? 'n' : 'u';
      if (cell.hasFlag) code += 'f';
      if (cell.hasPrefix) code += 'x';
      if (cell.status === 'yes' || cell.status === 'partial') {
        compactSupport.push(`${code}:${cell.version}`);
      } else {
        compactSupport.push(code);
      }

      tableRows.push(
        `| [${escapeMdTable(bName)}](${BASE_DOCS}/browsers/${bId}) | ${escapeMdTable(cell.label)} |`
      );
    }

    compactEntries.push([categories.indexOf(e.cat), e.path, e.slug, statusBits, compactSupport]);

    // Build Markdown for this entry page
    const lines = [];
    lines.push('---');
    lines.push(`title: ${yamlStr(e.path)}`);
    lines.push(`sidebar_label: ${yamlStr(e.name)}`);
    if (compat.description) {
      lines.push(`description: ${yamlStr(compat.description)}`);
    }
    lines.push('---');
    lines.push('');
    lines.push(`# ${e.path}`);
    lines.push('');
    if (compat.description) {
      lines.push(compat.description);
      lines.push('');
    }

    // Metadata summary
    lines.push('## Metadata');
    lines.push('');
    lines.push('| Property | Value |');
    lines.push('| --- | --- |');
    lines.push(`| **Category** | [${e.cat}](${BASE_DOCS}/categories/${e.cat}) |`);
    lines.push(`| **Standard Track** | ${isStd ? 'Yes' : 'No'} |`);
    lines.push(`| **Experimental** | ${isExp ? 'Yes' : 'No'} |`);
    lines.push(`| **Deprecated** | ${isDep ? 'Yes' : 'No'} |`);
    if (compat.mdn_url) {
      lines.push(`| **MDN Documentation** | [${compat.mdn_url}](${compat.mdn_url}) |`);
    }
    if (compat.spec_url) {
      const specs = Array.isArray(compat.spec_url) ? compat.spec_url : [compat.spec_url];
      lines.push(`| **Specification** | ${specs.map((u) => `[${u}](${u})`).join(', ')} |`);
    }
    if (compat.source_file) {
      lines.push(`| **BCD Source File** | \`${compat.source_file}\` |`);
    }
    if (Array.isArray(compat.tags) && compat.tags.length > 0) {
      lines.push(`| **Tags** | ${compat.tags.map((t) => `\`${t}\``).join(', ')} |`);
    }
    if (e.parentPath && entryByPath.has(e.parentPath)) {
      const parent = entryByPath.get(e.parentPath);
      lines.push(`| **Parent Entry** | [${parent.path}](${BASE_DOCS}/entries/${parent.cat}/${parent.slug}) |`);
    }
    lines.push('');

    // Browser compatibility table
    lines.push('## Browser Compatibility');
    lines.push('');
    lines.push('| Browser | Support |');
    lines.push('| --- | --- |');
    lines.push(...tableRows);
    lines.push('');

    // Child entries
    if (e.children.length > 0) {
      lines.push('## Sub-features');
      lines.push('');
      for (const c of e.children) {
        lines.push(`- [${c.path}](${BASE_DOCS}/entries/${c.cat}/${c.slug})`);
      }
      lines.push('');
    }

    // Raw JSON block so zero data is ever omitted
    lines.push('## Raw BCD Data');
    lines.push('');
    lines.push('<details>');
    lines.push('<summary>View complete JSON</summary>');
    lines.push('');
    lines.push('```json');
    lines.push(JSON.stringify(compat, null, 2));
    lines.push('```');
    lines.push('');
    lines.push('</details>');
    lines.push('');

    fs.writeFileSync(path.join(ENTRIES_DIR, e.cat, `${e.slug}.md`), lines.join('\n'), 'utf8');
  }

  console.log(`Generated ${entries.length} entry pages.`);

  // Write docs/intro.md
  const introLines = [
    '---',
    'title: "Overview"',
    'sidebar_position: 1',
    'slug: /intro',
    '---',
    '',
    '# Compat List — Browser Compatibility Reference',
    '',
    'This documentation site is statically generated from **`@mdn/browser-compat-data`** and provides:',
    '',
    `- **${entries.length.toLocaleString()} individual feature pages** (one page per \`__compat\` entry)`,
    `- **${browserIds.length} individual browser pages** with full release history and metadata`,
    `- **${categories.length} category index pages**`,
    '- **Cross-browser comparison matrices** (overall, by category, and by engine)',
    '- **Interactive Feature Explorer** (`/explore`) and **Browser Comparison Tool** (`/compare`)',
    '',
    '## Dataset Metadata',
    '',
    '| Property | Value |',
    '| --- | --- |',
    `| **BCD Version** | \`${meta.version || 'unknown'}\` |`,
    `| **Timestamp** | \`${meta.timestamp || 'unknown'}\` |`,
    `| **Total Entries** | ${entries.length.toLocaleString()} |`,
    `| **Total Browsers** | ${browserIds.length} |`,
    `| **Total Categories** | ${categories.length} |`,
    `| **Standard Track** | ${standardCount.toLocaleString()} (${pct(standardCount, entries.length)}) |`,
    `| **Experimental** | ${experimentalCount.toLocaleString()} (${pct(experimentalCount, entries.length)}) |`,
    `| **Deprecated** | ${deprecatedCount.toLocaleString()} (${pct(deprecatedCount, entries.length)}) |`,
    '',
    '## Quick Links',
    '',
    '- [All Browsers](./browsers/index.md)',
    '- [Overall Browser Comparison](./comparisons/overview.md)',
    '- [Category × Browser Matrix](./comparisons/by-category.md)',
    '- [Engine Breakdown](./comparisons/engines.md)',
    '- [All Categories](./categories/index.md)',
    '- [Interactive Feature Explorer](/explore)',
    '- [Interactive Browser Compare Tool](/compare)',
    '',
  ];
  fs.writeFileSync(path.join(DOCS_DIR, 'intro.md'), introLines.join('\n'), 'utf8');

  // Write docs/browsers/index.md and individual browser pages
  const bIndexLines = [
    '---',
    'title: "All Browsers"',
    'sidebar_position: 1',
    '---',
    '',
    '# Browsers',
    '',
    `All **${browserIds.length}** browsers and runtimes tracked in \`@mdn/browser-compat-data\` v${meta.version}.`,
    '',
    '| Browser | ID | Type | Upstream | Releases | Supported | Partial | Unsupported | Unknown |',
    '| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |',
  ];
  for (const bId of browserIds) {
    const b = browsers[bId];
    const st = stats[bId];
    const relCount = Object.keys(b.releases || {}).length;
    bIndexLines.push(
      `| [${escapeMdTable(b.name || bId)}](./${bId}.md) | \`${bId}\` | ${b.type || ''} | ${b.upstream || '—'} | ${relCount} | ${st.yes.toLocaleString()} (${pct(st.yes, entries.length)}) | ${st.partial.toLocaleString()} | ${st.no.toLocaleString()} | ${st.unknown.toLocaleString()} |`
    );
  }
  bIndexLines.push('');
  fs.writeFileSync(path.join(BROWSERS_DIR, 'index.md'), bIndexLines.join('\n'), 'utf8');

  for (const bId of browserIds) {
    const b = browsers[bId];
    const st = stats[bId];
    const releases = Object.entries(b.releases || {});
    const lines = [
      '---',
      `title: ${yamlStr(b.name || bId)}`,
      `sidebar_label: ${yamlStr(b.name || bId)}`,
      '---',
      '',
      `# ${b.name || bId}`,
      '',
      '## Browser Metadata',
      '',
      '| Property | Value |',
      '| --- | --- |',
      `| **ID** | \`${bId}\` |`,
      `| **Name** | ${escapeMdTable(b.name || bId)} |`,
      `| **Type** | ${b.type || '—'} |`,
      `| **Upstream** | ${b.upstream ? `[${b.upstream}](./${b.upstream}.md)` : '—'} |`,
      `| **Preview Name** | ${b.preview_name || '—'} |`,
      `| **Accepts Flags** | ${b.accepts_flags ? 'Yes' : 'No'} |`,
      `| **Accepts WebExtensions** | ${b.accepts_webextensions ? 'Yes' : 'No'} |`,
      `| **Total Releases** | ${releases.length} |`,
      '',
      '## Feature Support Summary',
      '',
      '| Metric | Count | Share |',
      '| --- | ---: | ---: |',
      `| Supported | ${st.yes.toLocaleString()} | ${pct(st.yes, entries.length)} |`,
      `| Partial Support | ${st.partial.toLocaleString()} | ${pct(st.partial, entries.length)} |`,
      `| Not Supported | ${st.no.toLocaleString()} | ${pct(st.no, entries.length)} |`,
      `| Unknown | ${st.unknown.toLocaleString()} | ${pct(st.unknown, entries.length)} |`,
      `| Requires Flag | ${st.flagged.toLocaleString()} | ${pct(st.flagged, entries.length)} |`,
      `| Requires Prefix | ${st.prefixed.toLocaleString()} | ${pct(st.prefixed, entries.length)} |`,
      `| Deprecated (supported) | ${st.deprecatedYes.toLocaleString()} | — |`,
      `| Experimental (supported) | ${st.experimentalYes.toLocaleString()} | — |`,
      '',
      '## Support by Category',
      '',
      '| Category | Total | Supported | Partial | Not Supported | Unknown |',
      '| --- | ---: | ---: | ---: | ---: | ---: |',
    ];
    for (const cat of categories) {
      const cst = catStats[bId][cat];
      lines.push(
        `| [${cat}](${BASE_DOCS}/categories/${cat}) | ${cst.total.toLocaleString()} | ${cst.yes.toLocaleString()} (${pct(cst.yes, cst.total)}) | ${cst.partial.toLocaleString()} | ${cst.no.toLocaleString()} | ${cst.unknown.toLocaleString()} |`
      );
    }
    lines.push('');
    lines.push('## Release History');
    lines.push('');
    lines.push('| Version | Release Date | Status | Engine | Engine Version | Release Notes |');
    lines.push('| --- | --- | --- | --- | --- | --- |');
    for (const [ver, info] of releases) {
      lines.push(
        `| \`${ver}\` | ${info.release_date || '—'} | ${info.status || '—'} | ${info.engine || '—'} | ${info.engine_version || '—'} | ${info.release_notes ? `[Notes](${info.release_notes})` : '—'} |`
      );
    }
    lines.push('');
    fs.writeFileSync(path.join(BROWSERS_DIR, `${bId}.md`), lines.join('\n'), 'utf8');
  }

  // Write docs/comparisons/overview.md
  const compOverview = [
    '---',
    'title: "Overall Browser Comparison"',
    'sidebar_position: 1',
    '---',
    '',
    '# Overall Browser Comparison',
    '',
    `Comparing all **${browserIds.length}** browsers across **${entries.length.toLocaleString()}** features from \`@mdn/browser-compat-data\` v${meta.version}.`,
    '',
    'For interactive feature-by-feature comparison, use the [Interactive Compare Tool](/compare).',
    '',
    '| Browser | Supported | % | Partial | Unsupported | Unknown | Flagged | Prefixed |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ];
  const sortedBrowsers = [...browserIds].sort((a, b) => stats[b].yes - stats[a].yes);
  for (const bId of sortedBrowsers) {
    const b = browsers[bId];
    const st = stats[bId];
    compOverview.push(
      `| [${escapeMdTable(b.name || bId)}](${BASE_DOCS}/browsers/${bId}) | ${st.yes.toLocaleString()} | ${pct(st.yes, entries.length)} | ${st.partial.toLocaleString()} | ${st.no.toLocaleString()} | ${st.unknown.toLocaleString()} | ${st.flagged.toLocaleString()} | ${st.prefixed.toLocaleString()} |`
    );
  }
  compOverview.push('');
  fs.writeFileSync(path.join(COMPARISONS_DIR, 'overview.md'), compOverview.join('\n'), 'utf8');

  // Write docs/comparisons/by-category.md
  const compCat = [
    '---',
    'title: "Comparison by Category"',
    'sidebar_position: 2',
    '---',
    '',
    '# Browser Support by Category',
    '',
    'Percentage of features with full support in each browser, broken down by top-level BCD category.',
    '',
    `| Category | Total | ${browserIds.map((id) => browsers[id]?.name || id).join(' | ')} |`,
    `| --- | ---: | ${browserIds.map(() => '---:').join(' | ')} |`,
  ];
  for (const cat of categories) {
    const total = (entriesByCategory[cat] || []).length;
    const cells = browserIds.map((id) => pct(catStats[id][cat].yes, total));
    compCat.push(`| [${cat}](${BASE_DOCS}/categories/${cat}) | ${total.toLocaleString()} | ${cells.join(' | ')} |`);
  }
  compCat.push('');
  fs.writeFileSync(path.join(COMPARISONS_DIR, 'by-category.md'), compCat.join('\n'), 'utf8');

  // Write docs/comparisons/engines.md
  const engineGroups = new Map();
  for (const bId of browserIds) {
    const b = browsers[bId];
    const rels = Object.values(b.releases || {});
    const latest = rels[rels.length - 1];
    const engine = latest?.engine || 'Unknown';
    if (!engineGroups.has(engine)) engineGroups.set(engine, []);
    engineGroups.get(engine).push(bId);
  }
  const compEng = [
    '---',
    'title: "Engine Breakdown"',
    'sidebar_position: 3',
    '---',
    '',
    '# Browser Engine Breakdown',
    '',
    'Browsers grouped by their latest recorded rendering/JavaScript engine.',
    '',
  ];
  for (const [engine, ids] of engineGroups.entries()) {
    compEng.push(`## ${engine}`);
    compEng.push('');
    compEng.push('| Browser | Supported | % | Releases |');
    compEng.push('| --- | ---: | ---: | ---: |');
    for (const bId of ids) {
      const b = browsers[bId];
      const st = stats[bId];
      compEng.push(
        `| [${escapeMdTable(b.name || bId)}](${BASE_DOCS}/browsers/${bId}) | ${st.yes.toLocaleString()} | ${pct(st.yes, entries.length)} | ${Object.keys(b.releases || {}).length} |`
      );
    }
    compEng.push('');
  }
  fs.writeFileSync(path.join(COMPARISONS_DIR, 'engines.md'), compEng.join('\n'), 'utf8');

  // Write docs/categories/index.md and per-category pages
  const catIndex = [
    '---',
    'title: "All Categories"',
    'sidebar_position: 1',
    '---',
    '',
    '# Categories',
    '',
    `All **${categories.length}** top-level categories in \`@mdn/browser-compat-data\` v${meta.version}.`,
    '',
    '| Category | Entries | Share |',
    '| --- | ---: | ---: |',
  ];
  for (const cat of categories) {
    const count = (entriesByCategory[cat] || []).length;
    catIndex.push(`| [${cat}](./${cat}.md) | ${count.toLocaleString()} | ${pct(count, entries.length)} |`);
  }
  catIndex.push('');
  fs.writeFileSync(path.join(CATEGORIES_DIR, 'index.md'), catIndex.join('\n'), 'utf8');

  for (const cat of categories) {
    const list = entriesByCategory[cat] || [];
    const lines = [
      '---',
      `title: ${yamlStr(cat)}`,
      `sidebar_label: ${yamlStr(`${cat} (${list.length})`)}`,
      '---',
      '',
      `# ${cat}`,
      '',
      `Total entries: **${list.length.toLocaleString()}**. Use the [Feature Explorer](/explore?category=${cat}) to filter and search interactively.`,
      '',
      '## Entries',
      '',
    ];
    for (const e of list) {
      lines.push(`- [${e.path}](${BASE_DOCS}/entries/${e.cat}/${e.slug})`);
    }
    lines.push('');
    fs.writeFileSync(path.join(CATEGORIES_DIR, `${cat}.md`), lines.join('\n'), 'utf8');
  }

  // Write static/data/meta.json and static/data/index.json
  const metaOut = {
    version: meta.version || 'unknown',
    timestamp: meta.timestamp || '',
    totalEntries: entries.length,
    standardCount,
    experimentalCount,
    deprecatedCount,
    categories: categories.map((c) => ({
      id: c,
      count: (entriesByCategory[c] || []).length,
    })),
    browsers: browserIds.map((id) => ({
      id,
      name: browsers[id]?.name || id,
      type: browsers[id]?.type || '',
      yes: stats[id].yes,
      partial: stats[id].partial,
      no: stats[id].no,
      unknown: stats[id].unknown,
    })),
  };
  fs.writeFileSync(path.join(STATIC_DATA_DIR, 'meta.json'), JSON.stringify(metaOut), 'utf8');

  const indexOut = {
    browsers: browserIds,
    browserNames: browserIds.map((id) => browsers[id]?.name || id),
    categories,
    entries: compactEntries,
  };
  fs.writeFileSync(path.join(STATIC_DATA_DIR, 'index.json'), JSON.stringify(indexOut), 'utf8');

  console.log('Done! Generated docs + static/data successfully.');
}

main();
