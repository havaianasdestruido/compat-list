/** Small display helpers shared by the BCD pages (browser side + SSR). */

export const STATE_INFO = {
  yes: {label: 'Supported', short: 'Yes', tone: 'yes'},
  preview: {label: 'Preview build only', short: 'Preview', tone: 'partial'},
  partial: {label: 'Partial support', short: 'Partial', tone: 'partial'},
  prefixed: {label: 'Prefixed name', short: 'Prefixed', tone: 'partial'},
  flagged: {label: 'Behind a flag', short: 'Flag', tone: 'flagged'},
  no: {label: 'Not supported', short: 'No', tone: 'no'},
  removed: {label: 'Removed', short: 'Removed', tone: 'removed'},
  unknown: {label: 'Unknown', short: '?', tone: 'unknown'},
  na: {label: 'Not applicable', short: 'n/a', tone: 'na'},
};

export function stateInfo(state) {
  return STATE_INFO[state] || STATE_INFO.unknown;
}

export function splitPath(path) {
  return path ? path.split('.') : [];
}

export function basename(path) {
  const parts = splitPath(path);
  return parts.length ? parts[parts.length - 1] : '';
}

export function categoryOf(path) {
  return splitPath(path)[0] || '';
}

export function entryHref(path) {
  return `/compat/${path}`;
}

/** `2018-04-17` → `17 Apr 2018`; keeps ISO order readable without locale issues. */
export function formatDate(iso) {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const [, year, month, day] = match;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${day} ${months[Number(month) - 1] ?? month} ${year}`;
}

/** Compact version label used in tables: `12.1` (17 Apr 2018). */
export function versionLabel(version) {
  if (version === true) return 'any version';
  if (version === null || version === undefined) return '—';
  return String(version);
}

/** Percentage helper that never divides by zero. */
export function percent(value, total) {
  if (!total) return 0;
  return Math.round((value / total) * 100);
}

export function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** Status flags stored as a compact string: e = experimental, d = deprecated, n = non standard. */
export function statusFlags(flags) {
  if (!flags) return [];
  const result = [];
  if (flags.includes('e')) result.push({id: 'experimental', label: 'Experimental', tone: 'experimental'});
  if (flags.includes('d')) result.push({id: 'deprecated', label: 'Deprecated', tone: 'deprecated'});
  if (flags.includes('n')) result.push({id: 'nonstandard', label: 'Non-standard', tone: 'nonstandard'});
  return result;
}

/** Comparable numeric key for a version string (`12.1` → [12,1,0,0]). */
export function versionKey(version) {
  if (version === true) return [0, 0, 0, 0];
  if (version === null || version === undefined) return null;
  let value = String(version).trim();
  if (value.toLowerCase() === 'preview' || value.toLowerCase() === 'any') return [Infinity, 0, 0, 0];
  value = value.replace(/^[≤<]=?\s*/, '');
  const parts = value.split(/[.\-+ ]/).map((part) => {
    const number = Number.parseInt(part, 10);
    return Number.isFinite(number) ? number : 0;
  });
  while (parts.length < 4) parts.push(0);
  return parts.slice(0, 4);
}

export function compareVersions(a, b) {
  const left = versionKey(a) || [0, 0, 0, 0];
  const right = versionKey(b) || [0, 0, 0, 0];
  for (let index = 0; index < 4; index += 1) {
    if (left[index] !== right[index]) return left[index] < right[index] ? -1 : 1;
  }
  return 0;
}
