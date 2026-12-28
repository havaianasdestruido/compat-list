/**
 * Reference pages: the data dictionary (every field browser-compat-data can contain,
 * measured against the shipped data), namespace layouts, browser ids and the exports
 * this site generates.
 */

import fs from 'node:fs';
import path from 'node:path';
import {BROWSERS, BROWSER_IDS, NAMESPACES, NAMESPACE_LABELS, bcdFile, bcdTimestamp, bcdVersion} from '../lib/model.mjs';
import {breadcrumb, cell, fm, jsonDetails, table, stripTags } from '../lib/md.mjs';
import {legend, groupStats} from './features.mjs';
import {slugOf} from '../lib/render.mjs';

const DOC = {
  'entries[].__compat': 'The compatibility record for one feature. Every page on this site renders one of these objects.',
  'entries[].__compat.support': 'Map of browser id → support statement (or array of statements when support changed over time).',
  'entries[].__compat.status': 'Three booleans describing where the feature stands in the standards process.',
  'entries[].__compat.spec_url': 'Link(s) to the specification text defining the feature.',
  'entries[].__compat.mdn_url': 'Link to the MDN reference page for the feature.',
  'entries[].__compat.source_file': 'File inside the browser-compat-data repository where this entry lives.',
  'entries[].__compat.description': 'Short HTML description of a sub-feature (e.g. "<code>reason</code> parameter").',
  'entries[].__compat.tags': 'Tags such as `web-features:<name>` tying the entry to an MDN feature group.',
  'support.version_added': 'First version supporting the feature: a version string, `false` (never supported) or `null` (unknown).',
  'support.version_last': 'Last version still supporting the feature, when support later changed.',
  'support.version_removed': 'Version in which support was removed.',
  'support.partial_implementation': '`true` when the browser supports part of the specification only.',
  'support.prefix': 'Vendor prefix required (e.g. `webkit`).',
  'support.alternative_name': 'Name the browser used instead of the standard one.',
  'support.flags': 'Array of flags or preferences that have to be enabled to use the feature.',
  'support.flags[].name': 'Flag or preference name, e.g. `about:config → layout.css.foo.enabled`.',
  'support.flags[].type': '`preference` (a setting) or `runtime_flag` (a command-line switch).',
  'support.flags[].value_to_set': 'Value the preference must be set to.',
  'support.notes': 'String or array of strings with HTML explaining limitations.',
  'support.impl_url': 'Link to the browser bug/commit tracking the implementation.',
  'browsers[].name': 'Display name of the browser.',
  'browsers[].type': '`desktop`, `mobile`, `xr` or `server` (JS runtimes).',
  'browsers[].upstream': 'Browser whose engine/version numbers this one follows (e.g. `edge` → `chrome`).',
  'browsers[].accepts_flags': 'Whether the browser exposes flags/preferences.',
  'browsers[].accepts_webextensions': 'Whether the browser supports WebExtensions.',
  'browsers[].pref_url': 'Where preferences live, e.g. `chrome://flags`.',
  'browsers[].preview_name': 'Name of the preview channel (Canary, Nightly, Technology Preview…).',
  'browsers[].releases': 'Map of version → release metadata.',
  'releases[].release_date': 'ISO date of the release (absent for planned versions).',
  'releases[].status': '`retired`, `current`, `beta`, `nightly`, `esr` or `planned`.',
  'releases[].engine': 'Rendering engine of that release (`Blink`, `Gecko`, `WebKit`, `Trident`, `Presto`, `EdgeHTML`, `V8`…).',
  'releases[].engine_version': 'Engine version string for that release.',
  'releases[].index': 'Zero-based position in the release list — used to order versions.',
  'releases[].release_notes': 'URL of the vendor release notes.',
};

/** Notes are HTML in the data; show them as plain prose so the example stays readable. */
function notePreview(notes) {
  const text = (Array.isArray(notes) ? notes : [notes]).join(' ');
  return stripTags(text).replace(/\s+/g, ' ').trim().slice(0, 220) + (text.length > 220 ? '…' : '');
}

export function generateReference(model, ctx) {
  const dir = path.join(ctx.out, 'reference');
  fs.mkdirSync(dir, {recursive: true});
  const entries = [...model.entries.values()];

  const compatCounts = {};
  const statementCounts = {};
  const flagCounts = {};
  const versionValues = {added: {}, removed: {}};
  const arrayStatements = {count: 0, example: null};
  const noteSamples = [];
  const flagSamples = [];
  let multipleStatements = 0;

  for (const entry of entries) {
    for (const key of Object.keys(entry.compat)) compatCounts[key] = (compatCounts[key] ?? 0) + 1;
    for (const [browserId, value] of Object.entries(entry.compat.support ?? {})) {
      const statements = Array.isArray(value) ? value : [value];
      if (Array.isArray(value)) {
        arrayStatements.count++;
        arrayStatements.example ??= `${entry.key} → ${browserId}`;
      }
      for (const statement of statements) {
        if (!statement || typeof statement !== 'object') continue;
        for (const key of Object.keys(statement)) statementCounts[key] = (statementCounts[key] ?? 0) + 1;
        if (statement.version_added !== undefined) {
          const kind =
            statement.version_added === false
              ? 'false (never supported)'
              : statement.version_added === null
                ? 'null (unknown)'
                : statement.version_added === 'preview'
                  ? '"preview"'
                  : 'version string';
          versionValues.added[kind] = (versionValues.added[kind] ?? 0) + 1;
        }
        if (statement.version_removed) versionValues.removed[typeof statement.version_removed] = (versionValues.removed[typeof statement.version_removed] ?? 0) + 1;
        for (const flag of statement.flags ?? []) {
          for (const key of Object.keys(flag)) flagCounts[key] = (flagCounts[key] ?? 0) + 1;
          if (flagSamples.length < 5 && flag.name) flagSamples.push({browser: browserId, entry: entry.key, flag});
        }
        if (statement.notes && noteSamples.length < 5) {
          noteSamples.push({entry: entry.key, browser: browserId, notes: statement.notes});
        }
        if (statements.length > 1) multipleStatements++;
      }
    }
  }

  const total = entries.length;
  const fieldRow = (section, key, counts, extra = '') => [
    section,
    `\`${key}\``,
    (counts[key] ?? 0).toLocaleString('en-US'),
    counts[key] ? `${((counts[key] / total) * 100).toFixed(1)}%` : '0%',
    DOC[`${section === '__compat' ? 'entries[].__compat' : section}.${key}`] ?? extra ?? '',
  ];

  const namespaceRows = NAMESPACES.map((ns) => {
    const subset = entries.filter((entry) => entry.ns === ns);
    const files = [...new Set(subset.map((entry) => entry.sourceFile))];
    const groups = [...new Set(subset.map((entry) => entry.groupKey))];
    const sample = subset.slice(0, 3).map((entry) => entry.key);
    return [
      `[${NAMESPACE_LABELS[ns] ?? ns}](/features/${slugOf(ns)}/)`,
      `\`${ns}\``,
      String(subset.length),
      String(files.length),
      String(groups.length),
      sample.join(', '),
    ];
  });

  const written = [];

  // --------------------------------------------------------------- hub
  write('000-hub.md', '/reference', [
    fm({
      title: 'Reference',
      description: 'How MDN browser-compat-data is structured, every field it can contain, and the exports this site publishes.',
      sidebar_label: 'Reference',
      slug: '/reference',
      custom_edit_url: null,
    }),
    'Documentation about the data itself.',
    '',
    table(
      ['Page', 'What it answers'],
      [
        ['[Data dictionary](/reference/data-dictionary/)', 'Every field in the schema, what it means and how often it appears.'],
        ['[Namespaces](/reference/namespaces/)', 'How the twelve data folders are organised and how they map to URLs here.'],
        ['[Browser ids](/reference/browser-ids/)', 'The seventeen identifiers used in `support` maps, with type and upstream links.'],
        ['[Data files](/reference/data-files/)', 'JSON and CSV exports generated alongside the pages.'],
        ['[Site internals](/reference/internals/)', 'How these pages are produced and how to regenerate them.'],
      ],
    ),
    '',
    legend(),
  ].join('\n'));

  // ------------------------------------------------------ data dictionary
  write('dictionary.md', '/reference/data-dictionary', [
    fm({
      title: 'Data dictionary',
      description: `Every field of MDN browser-compat-data ${bcdVersion}, measured across ${total.toLocaleString('en-US')} entries.`,
      sidebar_label: 'Data dictionary',
      slug: '/reference/data-dictionary',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Reference', '/reference/']]),
    '',
    `Counts below are measured against the ${total.toLocaleString('en-US')} entries in \`@mdn/browser-compat-data@${bcdVersion}\`, so nothing here is guesswork.`,
    '',
    '## Top level of `data.json`',
    '',
    table(
      ['Key', 'Type', 'Notes'],
      [
        ['`__meta`', 'object', '`{version, timestamp}` — the only place the data identifies itself.'],
        ['`browsers`', 'object', 'Browser id → metadata and release history. See [browser ids](/reference/browser-ids/).'],
        ...NAMESPACES.map((ns) => [
          `\`${ns}\``,
          'nested object',
          `Feature tree. ${entries.filter((entry) => entry.ns === ns).length.toLocaleString('en-US')} entries with \`__compat\`.`,
        ]),
      ],
    ),
    '',
    '## `__compat` object',
    '',
    table(
      ['Field', 'Type', 'Appears in', 'Share of entries', 'Meaning'],
      [
        ['`support`', 'object', (compatCounts.support ?? 0).toLocaleString('en-US'), pct(compatCounts.support, total), DOC['entries[].__compat.support']],
        ['`source_file`', 'string', (compatCounts.source_file ?? 0).toLocaleString('en-US'), pct(compatCounts.source_file, total), DOC['entries[].__compat.source_file']],
        ['`status`', 'object', (compatCounts.status ?? 0).toLocaleString('en-US'), pct(compatCounts.status, total), DOC['entries[].__compat.status']],
        ['`spec_url`', 'string | string[]', (compatCounts.spec_url ?? 0).toLocaleString('en-US'), pct(compatCounts.spec_url, total), DOC['entries[].__compat.spec_url']],
        ['`tags`', 'string[]', (compatCounts.tags ?? 0).toLocaleString('en-US'), pct(compatCounts.tags, total), DOC['entries[].__compat.tags']],
        ['`mdn_url`', 'string', (compatCounts.mdn_url ?? 0).toLocaleString('en-US'), pct(compatCounts.mdn_url, total), DOC['entries[].__compat.mdn_url']],
        ['`description`', 'string (HTML)', (compatCounts.description ?? 0).toLocaleString('en-US'), pct(compatCounts.description, total), DOC['entries[].__compat.description']],
      ],
    ),
    '',
    '### Entry keys',
    '',
    'Feature names are plain object keys; a key may contain characters such as `@@iterator`, `()` or `:` which this site slugifies for URLs. A node can hold both `__compat` and further child nodes (e.g. an interface with its members), which is why entry pages list sub-features.',
    '',
    '## Support statements',
    '',
    `A support value is either one statement object or an **array** of statements (${arrayStatements.count.toLocaleString('en-US')} arrays found${
      arrayStatements.example ? `, first seen at ${arrayStatements.example}` : ''
    }). Arrays describe support that came and went, so this site uses the last statement without \`version_removed\` as the current state and shows every statement on the entry page.`,
    '',
    table(
      ['Field', 'Type', 'Occurrences', 'Meaning'],
      Object.entries(statementCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([key, count]) => [
          `\`${key}\``,
          key === 'flags' ? 'array' : key === 'notes' ? 'string | string[]' : key === 'partial_implementation' ? 'boolean' : 'string | boolean | null',
          count.toLocaleString('en-US'),
          DOC[`support.${key}`] ?? '',
        ]),
    ),
    '',
    '### Values `version_added` takes',
    '',
    table(
      ['Shape', 'Statements'],
      Object.entries(versionValues.added).map(([kind, count]) => [kind, count.toLocaleString('en-US')]),
    ),
    '',
    '### Flag objects',
    '',
    table(
      ['Field', 'Type', 'Occurrences', 'Meaning'],
      Object.entries(flagCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([key, count]) => [`\`${key}\``, key === 'value_to_set' ? 'string' : 'string', count.toLocaleString('en-US'), DOC[`support.flags[].${key}`] ?? '']),
    ),
    '',
    flagSamples.length
      ? ['Examples found in the data:', '', ...flagSamples.map((sample) => `- \`${sample.entry}\` in ${BROWSERS[sample.browser]?.name ?? sample.browser}: \`${sample.flag.name}\` (${sample.flag.type}${sample.flag.value_to_set ? ` = ${sample.flag.value_to_set}` : ''})`)].join('\n')
      : '',
    '',
    noteSamples.length
      ? [
          '### Notes examples',
          '',
          'Notes are HTML and are converted to readable text on the entry pages.',
          '',
          ...noteSamples.map(
            (sample) =>
              `- \`${sample.entry}\` / ${sample.browser}: ${cell(notePreview(sample.notes))}`,
          ),
        ].join('\n')
      : '',
    '',
    '## `status` object',
    '',
    table(
      ['Field', 'Type', 'Meaning'],
      [
        ['`experimental`', 'boolean', DOC['entries[].__compat.status'] ? 'The feature is experimental and may change.' : ''],
        ['`deprecated`', 'boolean', 'The feature is deprecated and likely to stop working.'],
        ['`standard_track`', 'boolean', 'The feature is on a standards track. `false` means non-standard.'],
      ],
    ),
    '',
    '## `browsers[id]` object',
    '',
    table(
      ['Field', 'Type', 'Browsers using it', 'Meaning'],
      Object.keys(DOC)
        .filter((key) => key.startsWith('browsers[].'))
        .map((key) => {
          const field = key.split('.')[1].replace('[]', '');
          const used = Object.values(BROWSERS).filter((browser) => browser.raw[field] !== undefined && browser.raw[field] !== null).length;
          return [`\`${field}\``, field === 'releases' ? 'object' : field === 'accepts_flags' ? 'boolean' : 'string', String(used), DOC[key]];
        }),
    ),
    '',
    '## `browsers[id].releases[version]` object',
    '',
    table(
      ['Field', 'Type', 'Meaning'],
      [
        ['(key)', 'string', 'The version number itself.'],
        ['`index`', 'number', 'Position in the release sequence.'],
        ['`release_date`', 'string (YYYY-MM-DD)', 'Absent for planned releases.'],
        ['`status`', 'enum', 'retired · current · beta · nightly · esr · planned'],
        ['`engine`', 'string', 'Rendering engine for that release.'],
        ['`engine_version`', 'string', 'Engine version.'],
        ['`release_notes`', 'string (URL)', 'Vendor release notes.'],
      ],
    ),
    '',
    jsonDetails('Example: one complete entry as stored in the data', model.entries.get('api.fetch')?.compat ?? {}),
    '',
  ]
    .filter(Boolean)
    .join('\n'));

  // ---------------------------------------------------------- namespaces
  write('namespaces.md', '/reference/namespaces', [
    fm({
      title: 'Namespace layout',
      description: 'How the twelve namespaces of browser-compat-data map onto the pages of this site.',
      sidebar_label: 'Namespaces',
      slug: '/reference/namespaces',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Reference', '/reference/']]),
    '',
    table(['Namespace', 'Folder', 'Entries', 'Source files', 'Groups', 'Sample entry keys'], namespaceRows),
    '',
    '## How data paths become URLs',
    '',
    table(
      ['Data path', 'Page on this site'],
      [
        ['`api/Element.json` → `api.Element`', '[/features/api/element/](/features/api/element/)'],
        ['`api/Element.json` → `api.Element.append`', '[/features/api/element/append/](/features/api/element/append/)'],
        ['`css/properties/color-scheme.json`', '[/features/css/properties/color-scheme/](/features/css/properties/color-scheme/)'],
        ['`javascript/builtins/Array.json` → `javascript.builtins.Array.at`', '[/features/javascript/builtins/array/at/](/features/javascript/builtins/array/at/)'],
        ['`webextensions/api/storage.json`', '[/features/webextensions/api-storage/](/features/webextensions/api-storage/)'],
      ],
    ),
    '',
    'Groups are the second path segment (or the third, when a namespace root such as `webextensions/api` holds dozens of sub-namespaces). Every group page carries the support matrix of its entries and paginates once it exceeds 200 rows.',
    '',
  ].join('\n'));

  // ------------------------------------------------------------ browser ids
  write('browser-ids.md', '/reference/browser-ids', [
    fm({
      title: 'Browser identifiers',
      description: `The ${BROWSER_IDS.length} browser ids used as keys in BCD support maps, with type, engine and upstream browser.`,
      sidebar_label: 'Browser ids',
      slug: '/reference/browser-ids',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Reference', '/reference/']]),
    '',
    table(
      ['id', 'Name', 'Type', 'Upstream', 'Engines', 'Releases', 'Current', 'Flags', 'Extensions', 'Page'],
      BROWSER_IDS.map((id) => {
        const browser = BROWSERS[id];
        return [
          `\`${id}\``,
          browser.name,
          browser.type,
          browser.upstream ? `\`${browser.upstream}\`` : '—',
          browser.engines.join(', ') || '—',
          String(browser.releases.length),
          browser.current?.version ?? '—',
          browser.acceptsFlags ? 'yes' : 'no',
          browser.acceptsWebExtensions ? 'yes' : 'no',
          `[open](/browsers/${slugOf(id)}/)`,
        ];
      }),
    ),
    '',
    [':::tip Order matters', 'This site lists browsers in a fixed display order (desktop first, then mobile, then runtimes) which is also the order used in the compact `s` field of the exported JSON index. `static/data/browsers.json` contains that order.', ':::'].join("\n"),
    '',
  ].join('\n'));

  // ------------------------------------------------------------ data files
  const files = [
    ['`static/data/index.json`', 'One compact row per entry: key, namespace, group, url, 17-character support state string, baseline date, first support, collections.', sizeOf(path.join(ctx.staticDir, 'index.json'))],
    ['`static/data/browsers.json`', 'Browser metadata, release counts and the browser id order used by the state strings.', sizeOf(path.join(ctx.staticDir, 'browsers.json'))],
    ['`static/data/features.csv`', 'The full index as CSV, including one state and one version column per browser.', sizeOf(path.join(ctx.staticDir, 'features.csv'))],
    ['`static/data/summary.json`', 'Pre-computed aggregates (per-browser rates, per-namespace counts, baseline per year).', sizeOf(path.join(ctx.staticDir, 'summary.json'))],
    ['`generated/summary.json`', 'The same summary consumed at build time by the landing page.', sizeOf(path.join(ctx.out, 'summary.json'))],
    ['`generated/manifest.json`', 'Generation report: timings, page counts, collisions.', sizeOf(path.join(ctx.out, 'manifest.json'))],
  ];

  write('data-files.md', '/reference/data-files', [
    fm({
      title: 'Data files & exports',
      description: 'Machine-readable files generated alongside the documentation pages.',
      sidebar_label: 'Data files',
      slug: '/reference/data-files',
      custom_edit_url: null,
      last_update: {date: (bcdTimestamp || '').slice(0, 10), label: `BCD ${bcdVersion}`},
    }),
    breadcrumb([['Reference', '/reference/']]),
    '',
    table(['File', 'Contents', 'Size'], files),
    '',
    '## Download',
    '',
    `- [index.json](/data/index.json)`,
    `- [browsers.json](/data/browsers.json)`,
    `- [features.csv](/data/features.csv)`,
    `- [summary.json](/data/summary.json)`,
    '',
    'The original data is distributed by MDN as `data.json` inside the `@mdn/browser-compat-data` npm package (CC0-1.0 licensed):',
    '',
    '- npm: [https://www.npmjs.com/package/@mdn/browser-compat-data](https://www.npmjs.com/package/@mdn/browser-compat-data)',
    '- repository: [github.com/mdn/browser-compat-data](https://github.com/mdn/browser-compat-data)',
    '- JSON schema: [schema.json in the repository](https://github.com/mdn/browser-compat-data/blob/main/schemas/data.json)',
    '',
    '## Derived fields on this site',
    '',
    table(
      ['Derived value', 'How it is computed'],
      [
        ['Support state per browser', 'Last statement without `version_removed`; mapped to ✅/🟠/⚑/🧪/🚫/❌/❓/·'],
        ['Released date', '`browsers[id].releases[version_added].release_date`'],
        ['First supported by', 'Earliest release date among supporting browsers of that entry'],
        ['Baseline available / year', 'Latest first-support date over all members of the four core families'],
        ['Widely available', 'Baseline date + 30 months'],
        ['Core family state', 'Worst-case across desktop and mobile members of a family'],
        ['Grouping into pages', 'Second path segment, or third when a root such as `webextensions/api` is a container'],
      ],
    ),
    '',
  ].join('\n'));

  // ----------------------------------------------------------- internals
  write('internals.md', '/reference/internals', [
    fm({
      title: 'Site internals',
      description: 'How every BCD entry becomes a page, and how to regenerate the site.',
      sidebar_label: 'Internals',
      slug: '/reference/internals',
      custom_edit_url: null,
    }),
    breadcrumb([['Reference', '/reference/']]),
    '',
    '## Pipeline',
    '',
    '```mermaid',
    'flowchart LR',
    '  A["@mdn/browser-compat-data\\n(data.json)"] --> B["scripts/lib/model.mjs\\nnormalise + derive"]',
    '  B --> C["scripts/gen/*.mjs\\ngenerate MDX + JSON"]',
    '  C --> D["generated/  (git-ignored)"]',
    '  C --> E["static/data/  (git-ignored)"]',
    '  D --> F["docusaurus build"]',
    '  E --> F',
    '  F --> G["build/ → GitHub Pages"]',
    '```',
    '',
    '## Commands',
    '',
    table(
      ['Command', 'Effect'],
      [
        ['`npm run generate`', 'Regenerate `generated/` and `static/data/` only.'],
        ['`npm start`', 'Generate, then serve with hot reload.'],
        ['`npm run build`', 'Generate, then produce the static site in `build/`.'],
        ['`BCD_LIMIT=40 npm run build`', 'Smoke build with 40 entries per namespace.'],
        ['`BCD_SKIP=compare,timeline npm run build`', 'Skip individual generators while iterating.'],
      ],
    ),
    '',
    '## Source of the data',
    '',
    `- Package data file used for this build: \`${bcdFile}\``,
    `- Version \`${bcdVersion}\`, timestamp \`${bcdTimestamp}\``,
    `- Entries: **${total.toLocaleString('en-US')}**, groups: **${model.groups.size}**, browsers: **${BROWSER_IDS.length}**, pages: **${ctx.reserved.size.toLocaleString('en-US')}**`,
    '',
    'Nothing is committed into the repository: `generated/`, `static/data/` and `build/` are ignored, so the CI workflow regenerates the whole site from the pinned package version on every run.',
    '',
  ].join('\n'));

  ctx.log(`reference: 6 reference pages`);
  return {written: 6};

  function write(relPath, slug, content) {
    ctx.reserve(`${slug}/`);
    fs.writeFileSync(path.join(dir, relPath), content);
    written.push(relPath);
  }
}

function pct(part, total) {
  return total ? `${((part / total) * 100).toFixed(1)}%` : '0%';
}

function sizeOf(file) {
  try {
    const bytes = fs.statSync(file).size;
    return bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
  } catch {
    return '—';
  }
}
