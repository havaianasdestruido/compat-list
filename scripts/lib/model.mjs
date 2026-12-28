/**
 * Browser-compat-data model.
 *
 * Loads the raw `@mdn/browser-compat-data` bundle and normalises it into a flat,
 * indexable model that every page generator consumes:
 *
 *   - `entries`  : one record per BCD entry (every JSON node carrying `__compat`)
 *   - `groups`   : one record per navigation group (a namespace subtree, e.g. `api/Element`)
 *   - `browsers` : browser metadata + derived release tables
 *   - derived per-entry data: support state per browser, first/last version,
 *     release dates, "supported by N browsers", baseline availability, ...
 */

import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));

/** Resolve the installed BCD bundle (package `main` is data.json). */
function resolveBcd() {
  const candidates = [];
  try {
    candidates.push(require.resolve('@mdn/browser-compat-data'));
  } catch {
    /* fall through to manual resolution */
  }
  candidates.push(path.resolve(here, '../../node_modules/@mdn/browser-compat-data/data.json'));
  candidates.push(path.resolve(here, '../../.vendor/package/data.json'));
  for (const file of candidates) {
    if (file && fs.existsSync(file)) return file;
  }
  throw new Error('Could not locate @mdn/browser-compat-data data.json — run `npm install` first.');
}

export const bcdFile = resolveBcd();
export const bcd = JSON.parse(fs.readFileSync(bcdFile, 'utf8'));
export const bcdVersion = bcd.__meta?.version ?? 'unknown';
export const bcdTimestamp = bcd.__meta?.timestamp ?? '';

export const RESERVED_KEYS = new Set(['__compat', '__meta', 'browsers']);

/** BCD namespaces (top level data folders). */
export const NAMESPACES = Object.keys(bcd).filter(
  (key) => !RESERVED_KEYS.has(key) && key !== 'browsers',
);

export const NAMESPACE_LABELS = {
  api: 'Web APIs',
  browsers: 'Browsers',
  css: 'CSS',
  html: 'HTML',
  http: 'HTTP',
  javascript: 'JavaScript',
  manifests: 'Web App Manifest',
  mathml: 'MathML',
  mediatypes: 'Media types',
  svg: 'SVG',
  webassembly: 'WebAssembly',
  webdriver: 'WebDriver',
  webextensions: 'WebExtensions',
};

/** Display order: desktop engines first, then mobile, then runtimes. */
export const BROWSER_ORDER = [
  'chrome',
  'edge',
  'firefox',
  'safari',
  'opera',
  'samsunginternet_android',
  'chrome_android',
  'firefox_android',
  'opera_android',
  'webview_android',
  'safari_ios',
  'webview_ios',
  'oculus',
  'ie',
  'nodejs',
  'deno',
  'bun',
];

export const BROWSER_IDS = (() => {
  const known = BROWSER_ORDER.filter((id) => bcd.browsers[id]);
  const rest = Object.keys(bcd.browsers).filter((id) => !known.includes(id));
  return [...known, ...rest];
})();

/**
 * "Core" browser families, mirroring the W3C Baseline core set: the desktop and
 * mobile release of Chrome, Edge, Firefox and Safari.
 */
export const CORE_FAMILIES = [
  {id: 'chrome', label: 'Chrome', members: ['chrome', 'chrome_android']},
  {id: 'edge', label: 'Edge', members: ['edge']},
  {id: 'firefox', label: 'Firefox', members: ['firefox', 'firefox_android']},
  {id: 'safari', label: 'Safari', members: ['safari', 'safari_ios']},
];

export const BROWSERS = {};
for (const id of BROWSER_IDS) {
  const raw = bcd.browsers[id];
  const releases = Object.entries(raw.releases ?? {}).map(([version, release]) => ({
    version,
    index: release.index,
    date: release.release_date ?? null,
    engine: release.engine ?? null,
    engineVersion: release.engine_version ?? null,
    status: release.status ?? null,
    releaseNotes: release.release_notes ?? null,
  }));
  const byIndex = new Map(releases.map((release) => [release.index, release]));
  const current = releases.find((release) => release.status === 'current') ?? null;
  BROWSERS[id] = {
    id,
    raw,
    name: raw.name ?? id,
    type: raw.type ?? 'unknown',
    upstream: raw.upstream ?? null,
    downstream: [],
    acceptsFlags: raw.accepts_flags ?? false,
    acceptsWebExtensions: raw.accepts_webextensions ?? false,
    prefUrl: raw.pref_url ?? null,
    previewName: raw.preview_name ?? null,
    releases,
    releaseMap: new Map(releases.map((release) => [release.version, release])),
    byIndex,
    current,
    latestPlanned: [...releases].reverse().find((release) => release.status === 'planned') ?? null,
    firstDate: releases.find((release) => release.date)?.date ?? null,
    engines: [...new Set(releases.map((release) => release.engine).filter(Boolean))],
  };
}
for (const [id, browser] of Object.entries(BROWSERS)) {
  if (browser.upstream && BROWSERS[browser.upstream]) {
    BROWSERS[browser.upstream].downstream.push(id);
  }
}

/**
 * Version comparison. BCD versions are free-form strings ("1.0.0", "528", "3.6.10");
 * compare numerically segment by segment, falling back to string order.
 */
export function compareVersions(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  const pa = String(a).split(/[._-]/);
  const pb = String(b).split(/[._-]/);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = Number.parseFloat(pa[i]);
    const nb = Number.parseFloat(pb[i]);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na < nb ? -1 : 1;
    if (Number.isFinite(na) && !Number.isFinite(nb)) return 1;
    if (!Number.isFinite(na) && Number.isFinite(nb)) return -1;
    const sa = pa[i] ?? '';
    const sb = pb[i] ?? '';
    if (sa !== sb) return sa < sb ? -1 : 1;
  }
  return 0;
}

/** Rank a version inside a browser's release list (lower = older). */
export function versionIndex(browserId, version) {
  const browser = BROWSERS[browserId];
  if (!browser) return Number.POSITIVE_INFINITY;
  const release = browser.releaseMap.get(String(version));
  if (release) return release.index ?? Number.POSITIVE_INFINITY;
  // Unknown version string: fall back to a numeric comparison against known releases.
  let best = Number.POSITIVE_INFINITY;
  for (const candidate of browser.releases) {
    if (compareVersions(candidate.version, version) <= 0) {
      best = Math.max(best === Number.POSITIVE_INFINITY ? -1 : best, candidate.index ?? -1);
    }
  }
  return best === Number.POSITIVE_INFINITY ? Number.POSITIVE_INFINITY : best + 0.5;
}

export function releaseDate(browserId, version) {
  const release = BROWSERS[browserId]?.releaseMap.get(String(version));
  return release?.date ?? null;
}

/** State codes used in compact tables, index files and filters. */
export const STATES = {
  y: {code: 'y', label: 'Supported', badge: '✅', cls: 'yes', help: 'Fully supported.'},
  p: {
    code: 'p',
    label: 'Partial support',
    badge: '🟠',
    cls: 'partial',
    help: 'The implementation does not cover the whole specification.',
  },
  f: {
    code: 'f',
    label: 'Behind a flag',
    badge: '⚑',
    cls: 'flag',
    help: 'Support exists but must be enabled through a flag or preference.',
  },
  v: {
    code: 'v',
    label: 'Preview release only',
    badge: '🧪',
    cls: 'preview',
    help: 'Only available in a preview/beta channel of the browser.',
  },
  r: {
    code: 'r',
    label: 'Removed',
    badge: '🚫',
    cls: 'removed',
    help: 'Was supported, but support has been removed.',
  },
  n: {code: 'n', label: 'Not supported', badge: '❌', cls: 'no', help: 'No support.'},
  u: {
    code: 'u',
    label: 'Unknown',
    badge: '❓',
    cls: 'unknown',
    help: 'MDN knows the browser exists but has no compatibility data for it.',
  },
  '-': {
    code: '-',
    label: 'No data',
    badge: '·',
    cls: 'nodata',
    help: 'The BCD entry carries no support statement for this browser.',
  },
};

function normaliseStatements(value) {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value.filter((item) => item && typeof item === 'object');
  if (typeof value === 'object') return [value];
  return [];
}

function modifierOf(statement) {
  return {
    prefix: statement.prefix ?? null,
    alternative_name: statement.alternative_name ?? null,
    flags: (statement.flags ?? []).map((flag) => ({...flag})),
    partial_implementation: statement.partial_implementation === true,
    notes: statement.notes
      ? Array.isArray(statement.notes)
        ? statement.notes.slice()
        : [String(statement.notes)]
      : [],
    impl_url: statement.impl_url ?? null,
    version_added: statement.version_added ?? null,
    version_last: statement.version_last ?? null,
    version_removed: statement.version_removed ?? null,
  };
}

/**
 * Turn one browser's support statements into a single derived view: the effective
 * (current) state plus every statement so nothing from the data is hidden.
 */
export function deriveBrowserSupport(browserId, value) {
  const statements = normaliseStatements(value).map((statement) => modifierOf(statement));
  if (statements.length === 0) {
    return {
      browser: browserId,
      code: '-',
      state: STATES['-'],
      statements: [],
      version: null,
      versionNumeric: false,
      date: null,
      removed: null,
      last: null,
      prefixed: false,
      alternativeName: null,
      flags: [],
      partial: false,
      notes: [],
      implUrls: [],
      hasData: false,
    };
  }

  const withoutRemoval = statements.filter((st) => !st.version_removed);
  const current = withoutRemoval.length
    ? withoutRemoval[withoutRemoval.length - 1]
    : statements[statements.length - 1];

  let code;
  if (current.version_added === false) code = 'n';
  else if (current.version_added === null || current.version_added === undefined) code = 'u';
  else if (current.version_added === 'preview') code = 'v';
  else if (current.version_added === 'unknown') code = 'u';
  else if (current.version_removed) code = 'r';
  else if (current.flags.length > 0) code = 'f';
  else if (current.partial_implementation) code = 'p';
  else code = 'y';

  const versions = statements
    .map((st) => st.version_added)
    .filter((version) => typeof version === 'string');
  const firstVersion = versions.length
    ? versions.reduce((best, version) =>
        versionIndex(browserId, version) < versionIndex(browserId, best) ? version : best,
      )
    : null;

  return {
    browser: browserId,
    code,
    state: STATES[code],
    statements,
    version: typeof current.version_added === 'string' ? current.version_added : null,
    firstVersion,
    firstIndex: firstVersion ? versionIndex(browserId, firstVersion) : Number.POSITIVE_INFINITY,
    date: firstVersion ? releaseDate(browserId, firstVersion) : null,
    removed: current.version_removed ?? null,
    last: current.version_last ?? null,
    prefixed: Boolean(current.prefix),
    prefix: current.prefix ?? null,
    alternativeName: current.alternative_name ?? null,
    flags: current.flags,
    partial: current.partial_implementation,
    notes: statements.flatMap((st) => st.notes),
    implUrls: statements.map((st) => st.impl_url).filter(Boolean),
    hasData: true,
    supported: code === 'y' || code === 'p' || code === 'f' || code === 'v',
  };
}

/** Entries whose subtree is bigger than this are paginated inside their group page. */
export const GROUP_PAGE_SIZE = 200;

function collectSubtree(node) {
  const out = [];
  const walk = (obj) => {
    for (const [key, value] of Object.entries(obj)) {
      if (RESERVED_KEYS.has(key) || !value || typeof value !== 'object') continue;
      out.push(key);
      walk(value);
    }
  };
  walk(node);
  return out;
}

/**
 * Build the model.
 * @param {{limitPerNamespace?: number}} [options]
 */
export function buildModel(options = {}) {
  const entries = new Map();
  const groups = new Map();

  const groupCache = new Map();
  function groupKeyFor(ns, segments) {
    const root = segments[1];
    if (!root) return `${ns}/(root)`;
    const rootPath = `${ns}/${root}`;
    if (!groupCache.has(rootPath)) {
      const children = Object.keys(bcd[ns][root] ?? {}).filter(
        (key) => key !== '__compat' && bcd[ns][root][key] && typeof bcd[ns][root][key] === 'object',
      );
      const subtree = collectSubtree(bcd[ns][root]).length + 1;
      // Split a namespace root into per-child groups only when its children are
      // themselves containers (e.g. `webextensions/api/storage`), not when they are
      // thousands of individual features (e.g. `css/properties/*`).
      const split = subtree > 1200 && children.length > 1 && children.length <= 60;
      groupCache.set(rootPath, {split, subtree, children: children.length});
    }
    const info = groupCache.get(rootPath);
    if (info.split && segments[2]) return `${ns}/${root}/${segments[2]}`;
    return rootPath;
  }

  function walk(node, segments) {
    for (const [key, value] of Object.entries(node)) {
      if (RESERVED_KEYS.has(key) || !value || typeof value !== 'object') continue;
      const childSegments = [...segments, key];
      if (value.__compat) {
        const compat = value.__compat;
        const ns = childSegments[0];
        const gkey = groupKeyFor(ns, childSegments);
        const support = {};
        for (const browserId of BROWSER_IDS) {
          support[browserId] = deriveBrowserSupport(browserId, compat.support?.[browserId]);
        }
        const status = compat.status ?? {};
        const spec = compat.spec_url
          ? Array.isArray(compat.spec_url)
            ? compat.spec_url
            : [compat.spec_url]
          : [];
        const entry = {
          key: childSegments.join('.'),
          segments: childSegments,
          ns,
          groupKey: gkey,
          parentKey: childSegments.length > 2 ? childSegments.slice(0, -1).join('.') : null,
          name: key,
          depth: childSegments.length - 1,
          compat,
          sourceFile: compat.source_file ?? null,
          mdnUrl: compat.mdn_url ?? null,
          specUrls: spec,
          description: compat.description ?? null,
          tags: compat.tags ?? [],
          featureGroups: (compat.tags ?? [])
            .filter((tag) => tag.startsWith('web-features:'))
            .map((tag) => tag.slice('web-features:'.length)),
          status: {
            experimental: status.experimental ?? null,
            standard_track: status.standard_track ?? null,
            deprecated: status.deprecated ?? null,
          },
          hasStatus: Boolean(compat.status),
          support,
          subfeatures: [],
        };
        entries.set(entry.key, entry);
        if (!groups.has(gkey)) {
          groups.set(gkey, {key: gkey, ns, segments: gkey.split('/'), entries: []});
        }
        groups.get(gkey).entries.push(entry);
      }
      walk(value, childSegments);
    }
  }

  for (const ns of NAMESPACES) {
    walk(bcd[ns], [ns]);
  }

  // parent → children, and group roots
  for (const entry of entries.values()) {
    if (entry.parentKey && entries.has(entry.parentKey)) {
      entries.get(entry.parentKey).subfeatures.push(entry);
    }
    const group = groups.get(entry.groupKey);
    if (group.key === entry.segments.join('/')) group.rootEntry = entry;
  }
  for (const group of groups.values()) {
    group.entries.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    for (const entry of group.entries) {
      entry.subfeatures.sort((a, b) => (a.name < b.name ? -1 : 1));
    }
  }

  // ---- derived, cross-entry metrics -------------------------------------------------
  for (const entry of entries.values()) {
    const known = BROWSER_IDS.filter((id) => entry.support[id].hasData);
    const supported = known.filter((id) => isSupportedCode(entry.support[id].code));
    entry.browsersWithData = known.length;
    entry.browsersSupported = supported.length;
    entry.supportString = BROWSER_IDS.map((id) => entry.support[id].code).join('');
    // earliest supported browser (by release date of first supporting version)
    let earliest = null;
    for (const id of known) {
      const info = entry.support[id];
      if (!info.supported) continue;
      const date = info.date;
      if (!date) continue;
      if (!earliest || date < earliest.date) earliest = {browser: id, date, version: info.firstVersion};
    }
    entry.firstSupport = earliest;
    entry.firstSupportBrowser = earliest?.browser ?? null;
    // core family availability (derived Baseline): every core browser family must
    // fully support the feature, and the date is when the *last* of them shipped it.
    const familyDates = [];
    const perFamily = {};
    let allFamilies = true;
    for (const family of CORE_FAMILIES) {
      let latest = null;
      for (const id of family.members) {
        const info = entry.support[id];
        const date = info.code === 'y' && info.date ? info.date : null;
        if (!date) {
          latest = null;
          allFamilies = false;
          break;
        }
        if (!latest || date > latest) latest = date;
      }
      if (!allFamilies) break;
      familyDates.push(latest);
      perFamily[family.id] = latest;
    }
    entry.baseline = allFamilies
      ? {
          available: true,
          date: familyDates.reduce((max, date) => (date > max ? date : max)),
          year: Number(familyDates.reduce((max, date) => (date > max ? date : max)).slice(0, 4)),
          perFamily,
        }
      : {available: false, date: null, year: null, perFamily: {}};
    entry.baselineYear = entry.baseline.year;
    entry.widelyAvailable = entry.baseline.available
      ? addMonths(entry.baseline.date, 30).slice(0, 10)
      : null;
    entry.coreSupport = CORE_FAMILIES.map((family) => {
      const codes = family.members.map((id) => entry.support[id].code);
      if (codes.every((code) => code === 'y')) return 'y';
      if (codes.some((code) => code === 'n' || code === '-')) return codes.includes('n') ? 'n' : '-';
      if (codes.some((code) => code === 'p')) return 'p';
      if (codes.some((code) => code === 'f')) return 'f';
      if (codes.some((code) => code === 'r')) return 'r';
      if (codes.some((code) => code === 'v')) return 'v';
      return codes[0];
    });
  }

  return {bcd, bcdVersion, bcdTimestamp, entries, groups, namespaces: NAMESPACES};
}

export function isSupportedCode(code) {
  return code === 'y' || code === 'p' || code === 'f' || code === 'v';
}

export function addMonths(isoDate, months) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const total = m - 1 + months;
  const year = y + Math.floor(total / 12);
  const month = (total % 12) + 1;
  const day = Math.min(d, new Date(Date.UTC(year, month, 0)).getUTCDate());
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Slugify a BCD path segment for use in URLs / file names. */
export function slugifySegment(segment) {
  let out = String(segment)
    .trim()
    .toLowerCase()
    // `@@iterator` → `iterator`, `()` → dropped, `Foo()` → `foo`
    .replace(/^@+/, '')
    .replace(/[()<>{}[\]|\\^`~!#$&*+=?,;:'"/]/g, '')
    .replace(/[\s.@]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (!out) out = 'entry';
  if (/^[0-9]/.test(out)) out = `v-${out}`;
  if (out === 'index' || out === 'category') out = `${out}-1`;
  return out;
}

export function slugifyPath(segments) {
  return segments.map(slugifySegment).filter(Boolean);
}
