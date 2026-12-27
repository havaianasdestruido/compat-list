/**
 * Support-statement normalization for MDN browser-compat-data.
 *
 * BCD stores, per feature, a `support` object keyed by browser id. Each value is
 * either:
 *   - "mirror" (or { mirror: "<otherBrowserId>" })  -> identical to another browser
 *   - a SimpleSupportStatement                     -> single statement
 *   - an array of SimpleSupportStatement           -> multiple (e.g. added, removed, re-added)
 *
 * We normalize every browser into a uniform "cell" describing the current
 * support status so the UI can render a consistent table.
 */

// Canonical display order of every browser tracked by BCD.
const BROWSER_ORDER = [
  // Desktop
  'chrome', 'edge', 'firefox', 'ie', 'opera', 'safari',
  // Mobile
  'chrome_android', 'firefox_android', 'opera_android', 'safari_ios',
  'samsunginternet_android', 'webview_android', 'webview_ios', 'oculus',
  // Server / JS runtimes
  'nodejs', 'deno', 'bun',
];

// Where a "mirror" (no explicit target) should look for its real data.
const MIRROR_MAP = {
  chrome_android: 'chrome',
  edge: 'chrome',
  firefox_android: 'firefox',
  opera: 'chrome',
  opera_android: 'chrome_android',
  safari_ios: 'safari',
  webview_android: 'chrome_android',
  webview_ios: 'safari_ios',
  samsunginternet_android: 'chrome_android',
  oculus: 'chrome_android',
};

const SUPPORT_SET = new Set(['yes', 'partial', 'flag']);

function asArray(x) {
  if (x == null) return [];
  return Array.isArray(x) ? x : [x];
}

function notesArray(n) {
  if (!n) return [];
  return Array.isArray(n) ? n : [n];
}

// Build a normalized cell from a (possibly array) support statement.
function statementCell(stmt) {
  const arr = asArray(stmt);
  // BCD orders support arrays with the most relevant/general statement first
  // (see schemas/compat-data-schema.md). Later entries commonly describe an
  // older version that was removed, so the first entry is the current one.
  const s = arr[0];
  if (!s || typeof s !== 'object') {
    return emptyCell('unknown');
  }
  const versionAdded = s.version_added === undefined ? null : s.version_added;
  const versionRemoved = s.version_removed != null ? String(s.version_removed) : null;
  const partial = !!s.partial_implementation;
  const flags = s.flags
    ? s.flags.map((f) => ({ type: f.type, name: f.name, details: f.details || '' }))
    : [];
  const prefix = s.prefix ? String(s.prefix) : null;
  const notes = notesArray(s.notes);
  const alternativeName = s.alternative_name ? String(s.alternative_name) : null;

  let status;
  if (versionAdded === false) status = 'no';
  else if (versionRemoved != null) status = 'removed';
  else if (flags.length) status = 'flag';
  else if (partial) status = 'partial';
  else if (versionAdded === true) status = 'yes';
  else if (typeof versionAdded === 'string') status = 'yes';
  else status = 'unknown';

  return {
    status,
    versionAdded,
    versionRemoved,
    partial,
    flags,
    prefix,
    notes,
    alternativeName,
    // Keep the complete statement list for the human-readable history on each
    // feature page. The raw compat object is also emitted separately.
    statements: arr.filter((item) => item && typeof item === 'object'),
  };
}

function emptyCell(status) {
  return {
    status,
    versionAdded: null,
    versionRemoved: null,
    partial: false,
    flags: [],
    prefix: null,
    notes: [],
    alternativeName: null,
    statements: [],
  };
}

/**
 * Resolve the normalized cell for a single browser key.
 * Handles mirrors by delegating to the target browser's data.
 */
function normalizeCell(support, key, browserMetadata, seen = new Set()) {
  const raw = support ? support[key] : undefined;
  if (raw === undefined || seen.has(key)) {
    return { ...emptyCell(raw === undefined ? 'unknown' : 'mirror'), mirrored: Boolean(raw), mirrorOf: null };
  }
  if (raw === 'mirror' || (raw && typeof raw === 'object' && typeof raw.mirror === 'string')) {
    // Newer BCD browser metadata declares the upstream explicitly. The map is
    // a fallback for callers that only have a support object.
    const target = raw === 'mirror'
      ? browserMetadata?.[key]?.upstream || MIRROR_MAP[key] || null
      : raw.mirror;
    if (target && support[target] !== undefined && !seen.has(target)) {
      const nextSeen = new Set(seen);
      nextSeen.add(key);
      const base = normalizeCell(support, target, browserMetadata, nextSeen);
      base.mirrored = true;
      // Preserve the immediate upstream in the UI while the normalized value
      // comes from the complete upstream chain.
      base.mirrorOf = target;
      return base;
    }
    return { ...emptyCell('mirror'), mirrored: true, mirrorOf: target };
  }
  const cell = statementCell(raw);
  cell.mirrored = false;
  cell.mirrorOf = null;
  return cell;
}

// Compute the full cell map for a compat block.
function computeCells(compat, browserKeys, browserMetadata) {
  const support = compat ? compat.support : null;
  const out = {};
  for (const k of browserKeys) out[k] = normalizeCell(support, k, browserMetadata);
  return out;
}

function isSupported(status) {
  return SUPPORT_SET.has(status);
}

module.exports = {
  BROWSER_ORDER,
  MIRROR_MAP,
  SUPPORT_SET,
  computeCells,
  normalizeCell,
  statementCell,
  isSupported,
};
