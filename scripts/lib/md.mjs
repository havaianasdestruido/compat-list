/**
 * Markdown / MDX helpers used by every generator.
 *
 * Everything BCD puts in the data (descriptions, notes, release notes titles…) has to
 * survive two parsers: markdown and MDX. These helpers normalise BCD's inline HTML into
 * plain markdown and escape the characters MDX would treat as JSX.
 */

import {BROWSERS, NAMESPACE_LABELS, STATES, slugifyPath} from './model.mjs';

/** Escape characters that MDX/markdown would otherwise interpret. */
export function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\{/g, '&#123;')
    .replace(/\}/g, '&#125;')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n+/g, ' ')
    .trim();
}

const RAW = Symbol('raw');

/** Mark a string as trusted HTML so table rendering does not escape it. */
export function raw(html) {
  return {[RAW]: String(html)};
}

export function isRaw(value) {
  return Boolean(value && typeof value === 'object' && value[RAW]);
}

/** Escape for use inside a markdown table cell (no pipes, no newlines). */
export function cell(text) {
  if (isRaw(text)) return text[RAW];
  return esc(text).replace(/\n/g, ' ');
}

/**
 * Convert BCD's inline HTML (used in `description` and `notes`) into markdown-safe text.
 * `<code>x</code>` becomes `` `x` ``, links become markdown links, everything else is
 * flattened to escaped plain text.
 */
export function htmlToMd(html) {
  if (html === null || html === undefined) return '';
  let text = Array.isArray(html) ? html.join(' ') : String(html);
  text = text
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?(p|div|ul|ol|li|blockquote)\b[^>]*>/gi, ' ')
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_m, inner) => `\`${stripTags(inner).replace(/`/g, '')}\``)
    .replace(/<strong\b[^>]*>([\s\S]*?)<\/strong>/gi, (_m, inner) => `**${stripTags(inner)}**`)
    .replace(/<b\b[^>]*>([\s\S]*?)<\/b>/gi, (_m, inner) => `**${stripTags(inner)}**`)
    .replace(/<em\b[^>]*>([\s\S]*?)<\/em>/gi, (_m, inner) => `*${stripTags(inner)}*`)
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href, label) => {
      const text = stripTags(label) || href;
      return `[${text.replace(/[|[\]]/g, '')}](${href})`;
    })
    .replace(/<[^>]+>/g, '');
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripTags(html) {
  return String(html ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .trim();
}

/**
 * YAML front matter (JSON-ish quoting is valid YAML and always safe).
 *
 * A unique id is derived from the page slug. Docusaurus strips numeric file-name
 * prefixes, so path-derived ids would collide for entries such as
 * `api.NavigationActivation` (stored in 000-entry.md) and
 * `api.NavigationActivation.entry` (stored in entry.md).
 */
export function fm(object) {
  const lines = ['---'];
  if (object.slug && !object.id) {
    object = {id: object.slug.replace(/^\//, '').replace(/\/$/, '').replace(/\//g, '.'), ...object};
  }
  for (const [key, value] of Object.entries(object)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      lines.push(`${key}:`);
      for (const item of value) lines.push(`  - ${json(item)}`);
      continue;
    }
    if (typeof value === 'object') {
      lines.push(`${key}:`);
      for (const [k, v] of Object.entries(value)) lines.push(`  ${k}: ${json(v)}`);
      continue;
    }
    lines.push(`${key}: ${json(value)}`);
  }
  lines.push('---', '');
  return lines.join('\n');
}

function json(value) {
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(String(value));
}

export function table(headers, rows) {
  const head = `| ${headers.map(cell).join(' | ')} |`;
  const sep = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows.map((row) => `| ${row.map((value) => cell(value)).join(' | ')} |`);
  return [head, sep, ...body].join('\n');
}

/** Inline badge for a support state. */
export function badge(info, {version = true, link = true} = {}) {
  const state = STATES[info.code] ?? STATES['-'];
  const bits = [state.badge];
  if (version && info.version && info.code !== '-' && info.code !== 'n') bits.push(info.version);
  if (info.removed) bits.push(`→ ${info.removed}`);
  if (info.prefix) bits.push(`(${info.prefix})`);
  if (info.alternativeName) bits.push(`(${info.alternativeName})`);
  if (info.partial && info.code !== 'p') bits.push('partial');
  if (info.flags.length) bits.push(`⚑${info.flags.length}`);
  const label = bits.join(' ');
  return raw(`<b class="bcd-${state.cls}">${esc(label)}</b>`);
}

export function statusBadges(entry) {
  const out = [];
  const s = entry.status;
  if (s.standard_track === true) out.push('<span class="bcd-tag bcd-tag-standard">Standard track</span>');
  if (s.standard_track === false) out.push('<span class="bcd-tag bcd-tag-nonstandard">Non-standard</span>');
  if (s.experimental === true) out.push('<span class="bcd-tag bcd-tag-experimental">Experimental</span>');
  if (s.deprecated === true) out.push('<span class="bcd-tag bcd-tag-deprecated">Deprecated</span>');
  if (out.length === 0) out.push('<span class="bcd-tag bcd-tag-unknown">No status</span>');
  return raw(out.join(' '));
}

export function browserLink(id, {short = false} = {}) {
  const browser = BROWSERS[id];
  const name = browser ? browser.name : id;
  const label = short ? name : name;
  return `[${label}](/browsers/${slugifyPath(['browsers', id])[1]}/)`;
}

export function namespaceLabel(ns) {
  return NAMESPACE_LABELS[ns] ?? ns;
}

/** Render raw JSON in a collapsed block so no data stays hidden. */
export function jsonDetails(label, value, {open = false, minified = false} = {}) {
  const pretty =
    typeof value === 'string' ? value : minified ? JSON.stringify(value) : JSON.stringify(value, null, 2);
  return `<details${open ? ' open' : ''} class="bcd-raw"><summary>${esc(label)}</summary>\n\n\`\`\`json\n${pretty}\n\`\`\`\n\n</details>`;
}

export function note(text) {
  return `:::note\n${text}\n:::\n`;
}

export function tip(text) {
  return `:::tip\n${text}\n:::\n`;
}

export function warning(text) {
  return `:::warning\n${text}\n:::\n`;
}

export function pagination({base, current, total, label}) {
  if (total <= 1) return '';
  const items = [];
  for (let page = 1; page <= total; page++) {
    const url = page === 1 ? `${base}/` : `${base}/page-${page}/`;
    items.push(page === current ? `**${page}**` : `[${page}](${url})`);
  }
  return `${label ?? 'Pages'}: ${items.join(' · ')}\n`;
}

export function breadcrumb(parts) {
  return `<span class="bcd-crumb">${parts
    .map(([label, url]) => (url ? `<a href="${url}">${esc(label)}</a>` : `<span>${esc(label)}</span>`))
    .join(' <span class="bcd-crumb-sep">›</span> ')}</span>`;
}
