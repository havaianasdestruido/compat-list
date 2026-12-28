/**
 * HTML renderer for the high-volume pages (entry pages, timeline listings, collection
 * listings).
 *
 * Docusaurus compiles every markdown file into its own webpack module, which needs
 * roughly 0.4 MB of heap per page — 26k pages would need >10 GB and hours of CI time.
 * The analysis/navigation pages stay in Docusaurus; the bulk pages are streamed here as
 * plain static HTML that shares the site's visual language (same colour tokens, same
 * navbar, same dark-mode key), so GitHub Pages can host all of it cheaply.
 */

import {BROWSERS, BROWSER_IDS, CORE_FAMILIES, NAMESPACE_LABELS, STATES, bcdTimestamp, bcdVersion} from './model.mjs';
import {slugOf} from './render.mjs';

const SHOW_VERSION_IN = new Set(['chrome', 'edge', 'firefox', 'safari', 'ie', 'nodejs', 'deno', 'bun']);

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Minimal inline-HTML-safe conversion of BCD's HTML snippets (keeps code/strong/em/a). */
export function inlineHtml(value) {
  if (value === null || value === undefined) return '';
  const text = Array.isArray(value) ? value.join(' ') : String(value);
  return text
    .replace(/<(?!\/?(code|strong|em|b|i|a\s|a>|br\s*\/?))[^>]*>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?(code|strong|em|b|i)>/gi, (match) => match.toLowerCase());
}

/**
 * Page shell. `nav` is the shared navbar, `base` the site baseUrl (with trailing slash).
 */
export function page({title, description, canonical, content, breadcrumb, base = '/', section, prev, next}) {
  // The page body is written with site-root-relative links (`/features/…`); they are
  // rewritten to carry the site baseUrl here, so generators never repeat `/compat-list/`.
  const local = (text) => String(text ?? '').replaceAll('href="/', `href="${base}`);
  const withBase = (url) => (typeof url === 'string' && url.startsWith('/') ? `${base}${url.slice(1)}` : url);
  return `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · BCD Atlas</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="generator" content="compat-list static generator, BCD ${bcdVersion}">
${canonical ? `<link rel="canonical" href="${escapeHtml(withBase(canonical))}">` : ''}
<link rel="icon" href="${base}img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${base}bcd/entry.css">
<script>
(function(){try{var s=localStorage.getItem('theme');var d=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.setAttribute('data-theme', s==='dark'||(!s&&d)?'dark':'light');}catch(e){}})();
</script>
</head>
<body data-section="${escapeHtml(section ?? '')}">
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="bar">
    <a class="brand" href="${base}"><img src="${base}img/logo.svg" alt="" width="26" height="26"> <span>BCD Atlas</span></a>
    <nav class="nav" aria-label="Main">
      ${navLinks(base, section)}
    </nav>
    <button class="theme-toggle" type="button" data-theme-toggle title="Toggle light/dark">◐</button>
  </div>
</header>
<main id="main" class="page">
  ${breadcrumb ? `<nav class="crumbs" aria-label="Breadcrumb">${local(breadcrumb)}</nav>` : ''}
  <h1>${escapeHtml(title)}</h1>
  ${local(content)}
  ${(prev || next) ? `<nav class="pager">
    ${prev ? `<a class="prev" href="${withBase(prev.href)}"><span>← previous entry</span><strong>${escapeHtml(prev.label)}</strong></a>` : '<span></span>'}
    ${next ? `<a class="next" href="${withBase(next.href)}"><span>next entry →</span><strong>${escapeHtml(next.label)}</strong></a>` : '<span></span>'}
  </nav>` : ''}
  <footer class="site-footer">
    <p>Data: <a href="https://github.com/mdn/browser-compat-data">@mdn/browser-compat-data ${bcdVersion}</a>
    (timestamp ${escapeHtml(bcdTimestamp)}) · CC0-1.0 by MDN Web Docs · site code Apache-2.0.</p>
    <p>Derived values are documented in the <a href="${base}guides/methodology/">methodology</a>.
    Support states: ${Object.values(STATES).map((state) => `${state.badge} ${escapeHtml(state.label)}`).join(' · ')}.
    Legend: <a href="${base}guides/legend/">how to read these tables</a>.</p>
  </footer>
</main>
<script src="${base}bcd/entry.js" defer></script>
</body>
</html>
`;
}

const NAV = [
  ['guides', 'Guides', 'guides/'],
  ['features', 'Entries', 'features/'],
  ['browsers', 'Browsers', 'browsers/'],
  ['compare', 'Compare', 'compare/'],
  ['timeline', 'Timeline', 'timeline/'],
  ['stats', 'Stats', 'stats/'],
  ['explorer', 'Explorer', 'explorer/'],
  ['baseline', 'Baseline', 'baseline/'],
  ['collections', 'Collections', 'collections/'],
  ['reference', 'Reference', 'reference/'],
];

function navLinks(base, section) {
  return NAV.map(([id, label, href]) =>
    `<a href="${base}${href}"${section === id ? ' class="active" aria-current="page"' : ''}>${label}</a>`,
  ).join('\n      ');
}

export function badge(info) {
  const state = STATES[info.code] ?? STATES['-'];
  const bits = [];
  if (info.version && info.code !== '-' && info.code !== 'n') bits.push(info.version);
  if (info.last) bits.push(`last ${info.last}`);
  if (info.removed) bits.push(`removed ${info.removed}`);
  if (info.prefix) bits.push(`prefix ${info.prefix}`);
  if (info.alternativeName) bits.push(`alt ${info.alternativeName}`);
  return `<span class="badge s-${state.cls}" title="${escapeHtml(state.label)}">${state.badge}${
    bits.length ? ` <em>${escapeHtml(bits.join(' · '))}</em>` : ''
  }</span>`;
}

/** One glyph per browser column (no title attribute: it would cost ~300 bytes a row). */
export function compactBadge(info, {version = false} = {}) {
  const state = STATES[info.code] ?? STATES['-'];
  const label = version && info.version && info.code !== '-' && info.code !== 'n' ? info.version : '';
  return `<i class="m s-${state.cls}">${state.badge}${label ? `<em>${escapeHtml(label)}</em>` : ''}</i>`;
}

export function statusBits(entry) {
  const s = entry.status;
  const bits = [];
  if (s.experimental === true) bits.push('<b class="pill experimental">experimental</b>');
  if (s.deprecated === true) bits.push('<b class="pill deprecated">deprecated</b>');
  if (s.standard_track === false) bits.push('<b class="pill nonstandard">non-standard</b>');
  if (s.standard_track === true && !bits.length) bits.push('<b class="pill standard">standard track</b>');
  if (!entry.hasStatus) bits.push('<b class="pill unknown">no status in data</b>');
  return bits.join(' ');
}

export function tableHtml(headers, rows, {caption = '', cls = ''} = {}) {
  if (!rows.length) return '<p class="muted">Nothing to list.</p>';
  return `<div class="scroll${cls ? ` ${cls}` : ''}"><table${caption ? ` aria-label="${escapeHtml(caption)}"` : ''}>
<thead><tr>${headers.map((head) => `<th scope="col">${head}</th>`).join('')}</tr></thead>
<tbody>
${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div>`;
}

/** The main support table for an entry (one row per browser, all fields). */
export function supportTableHtml(entry) {
  const rows = BROWSER_IDS.map((id) => {
    const info = entry.support[id];
    const browser = BROWSERS[id];
    const qualifiers = [];
    if (info.prefix) qualifiers.push(`prefix <code>${escapeHtml(info.prefix)}</code>`);
    if (info.alternativeName) qualifiers.push(`alt. name <code>${escapeHtml(info.alternativeName)}</code>`);
    if (info.partial && info.code !== 'p') qualifiers.push('partial implementation');
    for (const flag of info.flags) {
      qualifiers.push(
        `${flag.type === 'preference' ? 'preference' : 'flag'} <code>${escapeHtml(flag.name)}</code>${
          flag.value_to_set ? ` = <code>${escapeHtml(flag.value_to_set)}</code>` : ''
        }`,
      );
    }
    for (const url of info.implUrls) qualifiers.push(`<a href="${escapeHtml(url)}">impl. track</a>`);
    return [
      `<a href="/browsers/${slugOf(id)}/">${escapeHtml(browser.name)}</a><span class="type">${escapeHtml(browser.type)}</span>`,
      badge(info),
      info.version ? `<code>${escapeHtml(info.version)}</code>` : info.code === 'n' ? 'never' : '—',
      info.date ? escapeHtml(info.date) : '—',
      info.last ? `<code>${escapeHtml(info.last)}</code>` : '—',
      info.removed ? `<code>${escapeHtml(info.removed)}</code>` : '—',
      qualifiers.length ? qualifiers.join('; ') : '—',
      info.notes.length
        ? info.notes.map((note) => `<p class="note">${inlineHtml(note)}</p>`).join('')
        : '—',
    ];
  });
  return tableHtml(
    ['Browser', 'Support', 'Since', 'Released', 'Last', 'Removed', 'Qualifiers & flags', 'Notes'],
    rows,
    {caption: 'Browser support', cls: 'support'},
  );
}

/** Compact matrix used on listing pages (entry, timeline, collection). */
/**
 * Compact browser matrix (one glyph per browser). `extraColumns` is a list of
 * `{label, cell(entry)}` objects inserted between the entry link and the status bits.
 */
/** Compact browser matrix: one column per tracked browser. */
export function matrixHtml(entries, {extraColumns = [], rowLabel = 'Entry'} = {}) {
  const rows = entries.map((entry) => {
    const extras = extraColumns.map((column) => column.cell(entry));
    return [
      `<a class="key" href="${entry.__url}">${escapeHtml(entry.key)}</a>`,
      ...extras,
      `<b class="bits" title="${escapeHtml(statusTooltip(entry))}">${statusGlyphs(entry)}</b>`,
      ...BROWSER_IDS.map((id) => compactBadge(entry.support[id], {version: SHOW_VERSION_IN.has(id)})),
    ];
  });
  return tableHtml(
    [rowLabel, ...extraColumns.map((column) => column.label), 'Status', ...BROWSER_IDS.map((id) => BROWSERS[id].name)],
    rows,
    {cls: 'matrix'},
  );
}

function statusGlyphs(entry) {
  const s = entry.status;
  let out = '';
  if (s.experimental === true) out += '🧪';
  if (s.deprecated === true) out += '♻️';
  if (s.standard_track === false) out += '⛔';
  return out || '✅';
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

export function jsonBlockHtml(label, value, {open = false} = {}) {
  return `<details class="raw"${open ? ' open' : ''}><summary>${escapeHtml(label)}</summary><pre><code>${escapeHtml(
    JSON.stringify(value, null, 2),
  )}</code></pre></details>`;
}

export function definitionHtml(pairs) {
  return `<dl class="facts">${pairs
    .map(([key, value]) => `<div><dt>${escapeHtml(key)}</dt><dd>${value}</dd></div>`)
    .join('')}</dl>`;
}



export function breadcrumbHtml(parts) {
  return parts
    .map(([label, href]) =>
      href ? `<a href="${href}">${escapeHtml(label)}</a><span class="sep">›</span>` : `<span>${escapeHtml(label)}</span>`,
    )
    .join('');
}

export function paginationHtml({base, page, pages, label = 'Listing pages'}) {
  if (pages <= 1) return '';
  const links = [];
  const from = Math.max(1, page - 12);
  const to = Math.min(pages, from + 24);
  if (from > 1) links.push(link(base, 1, '1'), '<span class="gap">…</span>');
  for (let index = from; index <= to; index++) {
    links.push(index === page ? `<b>${index}</b>` : link(base, index, String(index)));
  }
  if (to < pages) links.push('<span class="gap">…</span>', link(base, pages, String(pages)));
  return `<nav class="pagination" aria-label="${label}">${links.join(' ')}</nav>`;

  function link(baseUrl, number, text) {
    const href = number === 1 ? `${baseUrl}/` : `${baseUrl}/page-${number}/`;
    return `<a href="${href}">${text}</a>`;
  }
}

export function coreFamiliesHtml(entry) {
  const rows = CORE_FAMILIES.map((family) => {
    const infos = family.members.map((id) => entry.support[id]);
    const verdict = infos.every((info) => info.code === 'y')
      ? '<span class="badge s-yes">✅ available</span>'
      : infos.some((info) => ['y', 'p', 'f', 'v'].includes(info.code))
        ? '<span class="badge s-partial">🟠 partial / gated</span>'
        : '<span class="badge s-no">❌ unavailable</span>';
    return [
      escapeHtml(family.label),
      verdict,
      family.members
        .map((id) => `${escapeHtml(BROWSERS[id].name)} ${compactBadge(entry.support[id], {version: true})}`)
        .join(' · '),
      entry.baseline.available && entry.baseline.perFamily[family.id]
        ? escapeHtml(entry.baseline.perFamily[family.id])
        : '—',
    ];
  });
  return tableHtml(['Core family', 'Verdict', 'Members', 'Family availability date'], rows);
}

export function statementsHtml(entry) {
  const blocks = [];
  for (const id of BROWSER_IDS) {
    const info = entry.support[id];
    if (!info.statements.length) continue;
    const items = info.statements.map((st) => {
      const bits = [];
      bits.push(
        st.version_added === false
          ? 'not supported'
          : st.version_added === null || st.version_added === undefined
            ? 'support unknown'
            : st.version_added === 'preview'
              ? 'preview releases only'
              : `since version <code>${escapeHtml(st.version_added)}</code>`,
      );
      if (st.version_last) bits.push(`last supported <code>${escapeHtml(st.version_last)}</code>`);
      if (st.version_removed) bits.push(`removed in <code>${escapeHtml(st.version_removed)}</code>`);
      if (st.prefix) bits.push(`prefixed <code>${escapeHtml(st.prefix)}</code>`);
      if (st.alternative_name) bits.push(`alternative name <code>${escapeHtml(st.alternative_name)}</code>`);
      if (st.partial_implementation) bits.push('partial implementation');
      for (const flag of st.flags) {
        bits.push(
          `${flag.type === 'preference' ? 'preference' : 'flag'} <code>${escapeHtml(flag.name)}</code>${
            flag.value_to_set ? ` = <code>${escapeHtml(flag.value_to_set)}</code>` : ''
          }`,
        );
      }
      if (st.impl_url) bits.push(`<a href="${escapeHtml(st.impl_url)}">implementation track</a>`);
      const notes = (st.notes ?? []).map((note) => `<p class="note">${inlineHtml(note)}</p>`).join('');
      return `<li>${bits.join('; ')}.${notes}</li>`;
    });
    blocks.push(
      `<h4>${escapeHtml(BROWSERS[id].name)} ${compactBadge(info, {version: true})}</h4><ul>${items.join('')}</ul>`,
    );
  }
  return blocks.length
    ? blocks.join('')
    : '<p class="muted">This entry stores no support statements for any browser.</p>';
}

export function namespaceLabel(ns) {
  return NAMESPACE_LABELS[ns] ?? ns;
}

export const ENTRY_CSS = `:root{
--bg:#fff;--bg-alt:#f6f8fa;--fg:#1f2328;--fg-soft:#57606a;--border:#d0d7de;--accent:#2b6cb0;--accent-soft:#e7f0fa;
--yes:#1a7f37;--partial:#b58900;--flag:#c2620a;--preview:#6f42c1;--no:#cf222e;--removed:#8b1a26;--unknown:#6e7781;--nodata:#afb8c1;
--mono:ui-monospace,SFMono-Regular,Menlo,monospace;--sans:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
--radius:6px;--maxw:1500px}
[data-theme=dark]{--bg:#0d1117;--bg-alt:#161b22;--fg:#e6edf3;--fg-soft:#9198a1;--border:#30363d;--accent:#58a6ff;--accent-soft:#132a45;
--yes:#3fb950;--partial:#d29922;--flag:#e0863c;--preview:#a97ee0;--no:#f85149;--removed:#e05b66;--unknown:#8b949e;--nodata:#6e7781}
*{box-sizing:border-box}
body{margin:0;font-family:var(--sans);color:var(--fg);background:var(--bg);font-size:15px;line-height:1.55}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
code{font-family:var(--mono);font-size:.88em;background:var(--bg-alt);padding:.1em .3em;border-radius:4px}
.skip{position:absolute;left:-9999px}.skip:focus{left:.5rem;top:.5rem;background:var(--accent);color:#fff;padding:.4rem .6rem;z-index:20}
.site-header{position:sticky;top:0;z-index:10;background:var(--bg);border-bottom:1px solid var(--border)}
.bar{max-width:var(--maxw);margin:0 auto;display:flex;align-items:center;gap:.75rem;padding:.5rem 1rem}
.brand{display:flex;align-items:center;gap:.45rem;font-weight:700;color:var(--fg)}
.nav{display:flex;flex-wrap:wrap;gap:.1rem .2rem;margin-left:auto;font-size:.86rem}
.nav a{padding:.3rem .5rem;border-radius:var(--radius);color:var(--fg-soft)}
.nav a:hover{background:var(--bg-alt);text-decoration:none;color:var(--fg)}
.nav a.active{background:var(--accent-soft);color:var(--accent);font-weight:600}
.theme-toggle{margin-left:.4rem;border:1px solid var(--border);background:var(--bg-alt);color:var(--fg);border-radius:var(--radius);cursor:pointer;padding:.25rem .5rem}
.page{max-width:var(--maxw);margin:0 auto;padding:1.25rem 1rem 4rem}
.crumbs{font-size:.82rem;color:var(--fg-soft);margin-bottom:.4rem}
.crumbs .sep{margin:0 .35rem;opacity:.6}
h1{font-size:1.75rem;margin:.2rem 0 .6rem;line-height:1.2}
h2{font-size:1.22rem;margin:2rem 0 .6rem;padding-bottom:.3rem;border-bottom:1px solid var(--border)}
h3{font-size:1.02rem;margin:1.4rem 0 .4rem}h4{font-size:.95rem;margin:1rem 0 .2rem}
p.lede{color:var(--fg-soft);max-width:90ch}
blockquote{margin:.75rem 0;padding:.6rem .9rem;border-left:3px solid var(--accent);background:var(--bg-alt);border-radius:0 var(--radius) var(--radius) 0}
.pill{display:inline-block;padding:.05rem .4rem;border-radius:999px;font-size:.74rem;font-weight:600;border:1px solid var(--border);margin-right:.2rem}
.pill.standard{color:var(--yes);border-color:var(--yes)}.pill.experimental{color:var(--preview);border-color:var(--preview)}
.pill.deprecated{color:var(--flag);border-color:var(--flag)}.pill.nonstandard{color:var(--no);border-color:var(--no)}.pill.unknown{color:var(--unknown)}
.badge{display:inline-flex;gap:.3rem;align-items:center;padding:.05rem .45rem;border-radius:999px;font-weight:600;font-size:.82rem;border:1px solid transparent;white-space:nowrap}
.badge em{font-style:normal;font-weight:500;opacity:.85;font-size:.9em}
.m{display:inline-block;font-style:normal;font-size:.82rem;white-space:nowrap;padding:.05rem .2rem;border-radius:4px}
.m em{font-style:normal;font-size:.85em;opacity:.85;margin-left:.1rem}
.s-yes{color:var(--yes);border-color:color-mix(in srgb,var(--yes) 40%,transparent);background:color-mix(in srgb,var(--yes) 10%,transparent)}
.s-partial{color:var(--partial);border-color:color-mix(in srgb,var(--partial) 40%,transparent);background:color-mix(in srgb,var(--partial) 10%,transparent)}
.s-flag{color:var(--flag);border-color:color-mix(in srgb,var(--flag) 40%,transparent);background:color-mix(in srgb,var(--flag) 10%,transparent)}
.s-preview{color:var(--preview);border-color:color-mix(in srgb,var(--preview) 40%,transparent);background:color-mix(in srgb,var(--preview) 10%,transparent)}
.s-no{color:var(--no);border-color:color-mix(in srgb,var(--no) 35%,transparent);background:color-mix(in srgb,var(--no) 8%,transparent)}
.s-removed{color:var(--removed);border-color:color-mix(in srgb,var(--removed) 35%,transparent)}
.s-unknown,.s-nodata{color:var(--unknown)}
.scroll{overflow-x:auto;border:1px solid var(--border);border-radius:var(--radius);margin:.6rem 0}
table{border-collapse:collapse;width:100%;font-size:.85rem}
th,td{padding:.38rem .55rem;border-bottom:1px solid var(--border);text-align:left;vertical-align:top}
th{background:var(--bg-alt);position:sticky;top:0;font-weight:600;white-space:nowrap}
.matrix td,.matrix th{white-space:nowrap;text-align:center}
.matrix td:first-child,.matrix th:first-child{text-align:left;position:sticky;left:0;background:var(--bg);z-index:1;min-width:14rem;max-width:30rem;white-space:normal}
.matrix thead th{background:var(--bg-alt)}
.matrix a.key{font-family:var(--mono);font-size:.84rem}
.support td:nth-child(1){white-space:nowrap}.support .type{display:block;font-size:.72rem;color:var(--fg-soft)}
p.note{margin:.2rem 0 0;font-size:.82rem;color:var(--fg-soft)}
dl.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:.35rem 1.25rem;margin:.8rem 0;padding:.9rem 1rem;background:var(--bg-alt);border:1px solid var(--border);border-radius:var(--radius)}
dl.facts dt{font-size:.72rem;text-transform:uppercase;letter-spacing:.04em;color:var(--fg-soft)}
dl.facts dd{margin:.1rem 0 .4rem;font-weight:500}
ul.links{list-style:none;padding:0;margin:.4rem 0;display:flex;flex-wrap:wrap;gap:.2rem .8rem;font-size:.88rem}
details.raw{margin:1rem 0;border:1px solid var(--border);border-radius:var(--radius);padding:.2rem .8rem;background:var(--bg-alt)}
details.raw summary{cursor:pointer;font-weight:600;padding:.4rem 0}
details.raw pre{margin:.2rem 0 .8rem;max-height:34rem;overflow:auto;font-size:.76rem;background:var(--bg);padding:.7rem;border-radius:var(--radius);border:1px solid var(--border)}
.pagination{display:flex;flex-wrap:wrap;gap:.25rem;margin:1rem 0;font-size:.86rem}
.pagination a,.pagination b{padding:.2rem .5rem;border:1px solid var(--border);border-radius:var(--radius)}
.pagination b{background:var(--accent);color:#fff;border-color:var(--accent)}
.pager{display:flex;justify-content:space-between;gap:1rem;margin:2.5rem 0 1rem;border-top:1px solid var(--border);padding-top:1rem}
.pager a{display:flex;flex-direction:column;padding:.5rem .8rem;border:1px solid var(--border);border-radius:var(--radius);max-width:48%}
.pager a span{font-size:.74rem;text-transform:uppercase;letter-spacing:.04em;color:var(--fg-soft)}
.pager a.next{text-align:right;margin-left:auto}
.pager strong{font-family:var(--mono);font-size:.86rem;font-weight:600}
.site-footer{margin-top:3rem;border-top:1px solid var(--border);padding-top:1rem;font-size:.8rem;color:var(--fg-soft)}
.muted{color:var(--fg-soft)}
ul.flat{list-style:none;padding:0;margin:.5rem 0;columns:auto 34rem;column-gap:2rem;font-size:.86rem}
ul.flat li{break-inside:avoid;padding:.12rem 0;border-bottom:1px dotted var(--border)}
ul.flat .ns{color:var(--fg-soft);font-size:.76rem;font-family:var(--mono)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:.7rem;margin:.8rem 0}
.card{border:1px solid var(--border);border-left:3px solid var(--accent);border-radius:var(--radius);padding:.7rem .85rem;background:var(--bg-alt)}
.card b{display:block;font-size:1.05rem}.card small{color:var(--fg-soft);display:block;margin-top:.15rem}
.callout{border:1px solid var(--border);border-left:3px solid var(--flag);background:var(--bg-alt);padding:.7rem .9rem;border-radius:var(--radius);margin:1rem 0;font-size:.88rem}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:1.25rem}
@media (max-width:800px){.nav{font-size:.78rem}h1{font-size:1.4rem}}
`;

export const ENTRY_JS = `document.addEventListener('click',function(event){
  var toggle=event.target.closest('[data-theme-toggle]');
  if(!toggle)return;
  var root=document.documentElement;
  var next=root.getAttribute('data-theme')==='dark'?'light':'dark';
  root.setAttribute('data-theme',next);
  try{localStorage.setItem('theme',next);}catch(e){}
});
// quick filter for wide matrices
document.addEventListener('input',function(event){
  var box=event.target.closest('[data-filter]');
  if(!box)return;
  var needle=box.value.trim().toLowerCase();
  var table=document.getElementById(box.getAttribute('data-filter'));
  if(!table)return;
  var rows=table.querySelectorAll('tbody tr');
  var shown=0;
  rows.forEach(function(row){
    var match=!needle||row.textContent.toLowerCase().indexOf(needle)>-1;
    row.hidden=!match;if(match)shown++;
  });
  var out=document.querySelector('[data-filter-count]');
  if(out)out.textContent=shown+' of '+rows.length+' rows';
});
`;

/** Convenience wrapper: matrix with extra columns. */
export function matrixFor(entries, extraColumns = []) {
  return matrixHtml(entries, {extraColumns});
}

/** Namespace-grouped compact list: used by release and year pages (one line per entry). */
export function groupedListHtml(entries, {limit = Infinity, showVersions = false} = {}) {
  const byNamespace = new Map();
  for (const entry of entries) {
    if (!byNamespace.has(entry.ns)) byNamespace.set(entry.ns, []);
    byNamespace.get(entry.ns).push(entry);
  }
  const ordered = [...byNamespace.entries()].sort((a, b) => b[1].length - a[1].length);
  let shown = 0;
  const blocks = [];
  for (const [ns, list] of ordered) {
    if (shown >= limit) break;
    const slice = list.slice(0, Math.max(0, limit - shown));
    shown += slice.length;
    blocks.push(
      `<h3>${escapeHtml(namespaceLabel(ns))} <span class="muted">(${list.length})</span></h3>`,
      `<ul class="flat">${slice
        .map(
          (entry) =>
            `<li><a href="${entry.__url}">${escapeHtml(entry.key)}</a>${
              showVersions ? ` <span class="ns">${escapeHtml(entry.supportString)}</span>` : ''
            }</li>`,
        )
        .join('')}</ul>`,
    );
  }
  return {html: blocks.join('\n'), shown, total: entries.length};
}
