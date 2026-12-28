/**
 * Shared MDX building blocks used by the feature, group, collection, browser and
 * comparison generators so every page renders compatibility data the same way.
 */

import {
  BROWSERS,
  BROWSER_IDS,
  CORE_FAMILIES,
  NAMESPACE_LABELS,
  STATES,
  bcdVersion,
} from './model.mjs';
import {badge, breadcrumb, cell, esc, htmlToMd, raw, statusBadges, table} from './md.mjs';

export const MATRIX_BROWSERS = BROWSER_IDS;
/** Browsers that show a version number inside wide matrices. */
const SHOW_VERSION_IN = new Set(['chrome', 'edge', 'firefox', 'safari', 'ie', 'nodejs', 'deno', 'bun']);

export function slugOf(segment) {
  return String(segment)
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[()<>{}[\]|\\^`~!#$&*+=?,;:'"/]/g, '')
    .replace(/[\s.@]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .replace(/^([0-9])/, 'v-$1');
}

export function groupUrl(group) {
  return `/features/${group.key.split('/').map(slugOf).join('/')}/`;
}

export function entryUrl(entry) {
  const groupSegments = entry.groupKey.split('/');
  const tail = entry.segments.slice(groupSegments.length).map(slugOf).filter(Boolean);
  const base = `/features/${groupSegments.map(slugOf).join('/')}`;
  return tail.length ? `${base}/${tail.join('/')}/` : `${base}/`;
}

export function relLabel(entry, group) {
  const groupDepth = group.key.split('/').length;
  return entry.segments.slice(groupDepth).join('.');
}

export function isSupportive(code) {
  return code === 'y' || code === 'p' || code === 'f' || code === 'v';
}

export function crumb(entry) {
  return breadcrumb([
    ['Compatibility data', '/features/'],
    [NAMESPACE_LABELS[entry.ns] ?? entry.ns, `/features/${slugOf(entry.ns)}/`],
    [entry.groupKey.split('/').slice(1).join('.'), groupUrl(entry.groupKey)],
  ]);
}

/** Row of the main per-entry support table: one row per browser. */
export function supportTable(entry) {
  const rows = [];
  for (const id of MATRIX_BROWSERS) {
    const info = entry.support[id];
    const browser = BROWSERS[id];
    const modifiers = [];
    if (info.prefix) modifiers.push(`prefix ${backtick(info.prefix)}`);
    if (info.alternativeName) modifiers.push(`alt. name ${backtick(info.alternativeName)}`);
    if (info.partial && info.code !== 'p') modifiers.push('partial implementation');
    for (const flag of info.flags) {
      modifiers.push(
        `${flag.type === 'preference' ? 'preference' : 'flag'} ${backtick(flag.name)}${
          flag.value_to_set ? ` = ${backtick(flag.value_to_set)}` : ''
        }`,
      );
    }
    if (info.implUrls.length) {
      modifiers.push(info.implUrls.map((url, i) => `[track ${i + 1}](${url})`).join(' '));
    }
    rows.push([
      `[${browser.name}](/browsers/${slugOf(id)}/)`,
      badge(info, {version: false}),
      info.version ?? (info.code === 'n' ? 'never' : '—'),
      info.date ?? '—',
      info.last ?? '—',
      info.removed ?? '—',
      modifiers.join('; ') || '—',
    ]);
  }
  return table(
    ['Browser', 'Support', 'Since version', 'Released', 'Last version', 'Removed in', 'Qualifiers, flags & implementation tracks'],
    rows,
  );
}

function backtick(value) {
  return `\`${String(value).replace(/`/g, '')}\``;
}

/** Bullet list reproducing every stored statement (notes included, so nothing is hidden). */
export function supportDetailsList(entry) {
  const out = [];
  for (const id of MATRIX_BROWSERS) {
    const info = entry.support[id];
    if (!info.statements.length) continue;
    const browser = BROWSERS[id];
    const lines = [`- **${browser.name}** ${badge(info, {version: true, link: false})}`];
    for (const st of info.statements) {
      const bits = [];
      bits.push(
        st.version_added === false
          ? 'not supported'
          : st.version_added === null || st.version_added === undefined
            ? 'support unknown'
            : st.version_added === 'preview'
              ? 'preview releases only'
              : `since version ${backtick(st.version_added)}`,
      );
      if (st.version_last) bits.push(`last supported in ${backtick(st.version_last)}`);
      if (st.version_removed) bits.push(`removed in ${backtick(st.version_removed)}`);
      if (st.prefix) bits.push(`prefixed ${backtick(st.prefix)}`);
      if (st.alternative_name) bits.push(`alternative name ${backtick(st.alternative_name)}`);
      if (st.partial_implementation) bits.push('partial implementation');
      for (const flag of st.flags) {
        bits.push(
          `${flag.type === 'preference' ? 'preference' : 'flag'} ${backtick(flag.name)}${
            flag.value_to_set ? ` = ${backtick(flag.value_to_set)}` : ''
          }`,
        );
      }
      if (st.impl_url) bits.push(`[implementation track](${st.impl_url})`);
      lines.push(`  - ${bits.join('; ')}.`);
      for (const text of st.notes) lines.push(`  - ${esc(htmlToMd(text))}`);
    }
    out.push(lines.join('\n'));
  }
  return out.length ? out.join('\n') : '_This entry stores no support statements for any browser._';
}

export function matrixHeader(extra = []) {
  return [...extra, 'Status', ...MATRIX_BROWSERS.map((id) => BROWSERS[id].name)];
}

export const COMPACT = {
  y: '✅',
  p: '🟠',
  f: '⚑',
  v: '🧪',
  r: '🚫',
  n: '❌',
  u: '❓',
  '-': '·',
};

/** Compact cell for wide matrices: one glyph, plus the version where it matters. */
export function compactCell(info, {version = false} = {}) {
  const glyph = COMPACT[info.code] ?? COMPACT['-'];
  if (!version || !info.version || info.code === '-' || info.code === 'n') return glyph;
  return `${glyph}${info.version}`;
}

export function matrixRow(entry, extra = []) {
  return [
    ...extra,
    statusBits(entry),
    ...MATRIX_BROWSERS.map((id) => compactCell(entry.support[id], {version: SHOW_VERSION_IN.has(id)})),
  ];
}

export function statusBits(entry) {
  const s = entry.status;
  const bits = [];
  if (s.experimental === true) bits.push('🧪');
  if (s.deprecated === true) bits.push('♻️');
  if (s.standard_track === false) bits.push('⛔');
  return bits.length ? bits.join('') : '✅';
}

function statusTooltip(entry) {
  const s = entry.status;
  const list = [];
  if (s.experimental === true) list.push('experimental');
  if (s.deprecated === true) list.push('deprecated');
  if (s.standard_track === true) list.push('standard track');
  if (s.standard_track === false) list.push('non-standard');
  return list.length ? list.join(', ') : 'no status stored in BCD';
}

export function statusLine(entry) {
  const bits = [statusBadges(entry)];
  if (entry.featureGroups.length) {
    bits.push(
      entry.featureGroups
        .map((group) => `[collection: ${group}](/collections/${slugOf(group)}/)`)
        .join(' '),
    );
  }
  return bits.join(' ');
}

export function subfeatureTable(entry, {limit = Infinity, ctx} = {}) {
  const children = entry.subfeatures.slice(0, limit);
  return table(
    ['Sub-feature', ...matrixHeader()],
    children.map((child) =>
      matrixRow(child, [
        `[${cell(child.segments.slice(-1).join(''))}](${urlFor(ctx, child)})`,
      ]),
    ),
  );
}

export function urlFor(ctx, entry) {
  return ctx?.urlOf?.(entry.key) ?? entryUrl(entry);
}

export function sourcesBlock(entry) {
  const lines = [];
  lines.push(
    entry.specUrls.length
      ? `- **Specification${entry.specUrls.length > 1 ? 's' : ''}**: ${entry.specUrls
          .map((url, i) => `[spec ${i + 1}](${url})`)
          .join(' ')}`
      : '- **Specification**: none recorded in BCD',
  );
  lines.push(
    entry.mdnUrl
      ? `- **MDN documentation**: [${esc(entry.mdnUrl.replace('https://developer.mozilla.org', 'developer.mozilla.org'))}](${entry.mdnUrl})`
      : '- **MDN documentation**: none recorded in BCD',
  );
  lines.push(
    `- **Source file**: [${backtick(entry.sourceFile ?? 'unknown')}](https://github.com/mdn/browser-compat-data/blob/main/${entry.sourceFile ?? ''})`,
  );
  lines.push(`- **Data version**: ${backtick('@mdn/browser-compat-data@' + bcdVersion)}`);
  if (entry.tags.length) lines.push(`- **Tags**: ${entry.tags.map((tag) => backtick(tag)).join(' ')}`);
  return lines.join('\n');
}

/** Chrome/Edge/Firefox/Safari verdict used on entry and collection pages. */
export function coreFamilySummary(entry) {
  const rows = CORE_FAMILIES.map((family) => {
    const infos = family.members.map((id) => entry.support[id]);
    const verdict = infos.every((info) => info.code === 'y')
      ? '✅ available'
      : infos.some((info) => isSupportive(info.code))
        ? '🟠 partial / gated'
        : '❌ unavailable';
    return [
      family.label,
      verdict,
      family.members
        .map((id) => `${BROWSERS[id].name} ${badge(entry.support[id], {version: true, link: false})}`)
        .join(' · '),
    ];
  });
  return table(['Core family', 'Verdict', 'Members'], rows);
}

/** Count support codes over a set of entries (per browser). */
export function tallyEntries(entries) {
  const perBrowser = {};
  for (const id of BROWSER_IDS) perBrowser[id] = {};
  for (const entry of entries) {
    for (const id of BROWSER_IDS) {
      const code = entry.support[id].code;
      perBrowser[id][code] = (perBrowser[id][code] ?? 0) + 1;
    }
  }
  return perBrowser;
}

export function stateCountsTable(perBrowser, total) {
  const rows = BROWSER_IDS.map((id) => {
    const counts = perBrowser[id] ?? {};
    const safeTotal = total || 1;
    const supportive = (counts.y ?? 0) + (counts.p ?? 0) + (counts.f ?? 0) + (counts.v ?? 0);
    return [
      BROWSERS[id].name,
      String(counts.y ?? 0),
      String(counts.p ?? 0),
      String(counts.f ?? 0),
      String(counts.v ?? 0),
      String(counts.r ?? 0),
      String(counts.n ?? 0),
      String(counts.u ?? 0),
      String(counts['-'] ?? 0),
      `${((supportive / safeTotal) * 100).toFixed(1)}%`,
    ];
  });
  return table(
    ['Browser', '✅ Supported', '🟠 Partial', '⚑ Flag', '🧪 Preview', '🚫 Removed', '❌ None', '❓ Unknown', '· No data', 'Any support'],
    rows,
  );
}

export function legendBlock() {
  return `:::info How to read these tables
${Object.values(STATES)
  .map((state) => `${state.badge} ${state.label}`)
  .join(' · ')}.
Status bits: 🧪 experimental · ♻️ deprecated · ⛔ non-standard · ✅ standard track. Full legend: [How to read the data](/guides/legend/).
:::`;
}

/** Path segments of an entry relative to its group, slugified. */
export function relSegments(entry, group) {
  const groupDepth = group.key.split('/').length;
  const rel = entry.segments.slice(groupDepth).map(slugOf).filter(Boolean);
  return rel.length ? rel : ['entry'];
}

/** Final URL of the page generated for an entry. */
export function entryPageUrl(entry, group) {
  const url = groupUrl(group);
  if (group.rootEntry === entry) return url;
  return `${url}${relSegments(entry, group).join('/')}/`;
}

/** File name (relative to the group folder) holding the entry page. */
export function entryPageFile(entry, group) {
  if (group.rootEntry === entry) return ['index.md'];
  const rel = relSegments(entry, group);
  return rel.length > 1 ? [rel[0], `${rel.slice(1).join('-')}.md`] : [`${rel[0]}.md`];
}
