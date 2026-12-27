/**
 * Static model shared between the Docusaurus plugin (Node) and the site UI.
 * This file must stay dependency-free and side-effect free.
 */

// Display order: desktop engines first, then mobile, then JS runtimes.
const BROWSERS = [
  {id: 'chrome', name: 'Chrome', short: 'Chrome', group: 'desktop', color: '#4285F4', engine: 'Blink'},
  {id: 'edge', name: 'Edge', short: 'Edge', group: 'desktop', color: '#0C59A4', engine: 'Blink'},
  {id: 'firefox', name: 'Firefox', short: 'Firefox', group: 'desktop', color: '#FF7139', engine: 'Gecko'},
  {id: 'safari', name: 'Safari', short: 'Safari', group: 'desktop', color: '#006CFF', engine: 'WebKit'},
  {id: 'opera', name: 'Opera', short: 'Opera', group: 'desktop', color: '#FF1B2D', engine: 'Blink'},
  {id: 'oculus', name: 'Quest Browser', short: 'Quest', group: 'desktop', color: '#1C1E20', engine: 'Blink'},
  {id: 'ie', name: 'Internet Explorer', short: 'IE', group: 'desktop', color: '#0078D7', engine: 'Trident'},
  {id: 'chrome_android', name: 'Chrome for Android', short: 'Chrome And.', group: 'mobile', color: '#4285F4', engine: 'Blink'},
  {id: 'firefox_android', name: 'Firefox for Android', short: 'Firefox And.', group: 'mobile', color: '#FF7139', engine: 'Gecko'},
  {id: 'safari_ios', name: 'Safari on iOS', short: 'Safari iOS', group: 'mobile', color: '#006CFF', engine: 'WebKit'},
  {id: 'samsunginternet_android', name: 'Samsung Internet', short: 'Samsung', group: 'mobile', color: '#1428A0', engine: 'Blink'},
  {id: 'opera_android', name: 'Opera for Android', short: 'Opera And.', group: 'mobile', color: '#FF1B2D', engine: 'Blink'},
  {id: 'webview_android', name: 'Android WebView', short: 'WebView And.', group: 'mobile', color: '#A4C639', engine: 'Blink'},
  {id: 'webview_ios', name: 'WebView on iOS', short: 'WebView iOS', group: 'mobile', color: '#8E8E93', engine: 'WebKit'},
  {id: 'nodejs', name: 'Node.js', short: 'Node.js', group: 'server', color: '#5FA04E', engine: 'V8'},
  {id: 'deno', name: 'Deno', short: 'Deno', group: 'server', color: '#576B77', engine: 'V8'},
  {id: 'bun', name: 'Bun', short: 'Bun', group: 'server', color: '#F472B6', engine: 'JavaScriptCore'},
];

const BROWSER_IDS = BROWSERS.map((b) => b.id);

const BROWSER_GROUPS = [
  {id: 'desktop', label: 'Desktop browsers'},
  {id: 'mobile', label: 'Mobile browsers'},
  {id: 'server', label: 'JavaScript runtimes'},
];

/**
 * Support states, from best to worst. `rank` is used for sorting/summaries.
 * `tone` maps to a CSS class (see src/css/bcd.css).
 */
const STATES = {
  yes: {id: 'yes', label: 'Supported', tone: 'yes', rank: 6},
  preview: {id: 'preview', label: 'Preview build only', tone: 'partial', rank: 3},
  partial: {id: 'partial', label: 'Partial support', tone: 'partial', rank: 4},
  prefixed: {id: 'prefixed', label: 'Prefixed / alternative name', tone: 'partial', rank: 4},
  flagged: {id: 'flagged', label: 'Behind a flag', tone: 'flagged', rank: 2},
  no: {id: 'no', label: 'Not supported', tone: 'no', rank: 0},
  removed: {id: 'removed', label: 'Removed', tone: 'removed', rank: 1},
  unknown: {id: 'unknown', label: 'Unknown', tone: 'unknown', rank: 0},
};

// 2 bits per browser: 0 = no support, 1 = unknown, 2 = partial-ish, 3 = full.
const STATE_BITS = {no: 0, removed: 0, unknown: 1, partial: 2, prefixed: 2, flagged: 2, preview: 2, yes: 3};

const CATEGORIES = [
  {id: 'api', label: 'Web APIs', emoji: '🧩', description: 'Interfaces exposed to JavaScript on the web platform (DOM, Web APIs, sensors, workers…).'},
  {id: 'css', label: 'CSS', emoji: '🎨', description: 'Properties, at-rules, selectors, types and functions of Cascading Style Sheets.'},
  {id: 'html', label: 'HTML', emoji: '📄', description: 'Elements, global attributes and content model of HyperText Markup Language.'},
  {id: 'http', label: 'HTTP', emoji: '🌐', description: 'Headers, methods and status codes of the HTTP protocol.'},
  {id: 'javascript', label: 'JavaScript', emoji: '⚙️', description: 'Built-in objects, statements, operators, grammar and regular expressions of ECMAScript.'},
  {id: 'manifests', label: 'Web App Manifests', emoji: '📱', description: 'Members of the web application manifest (installed PWAs).'},
  {id: 'mathml', label: 'MathML', emoji: '➗', description: 'Mathematical Markup Language elements and attributes.'},
  {id: 'mediatypes', label: 'Media types', emoji: '🖼️', description: 'MIME types such as image formats and their browser support.'},
  {id: 'svg', label: 'SVG', emoji: '🔷', description: 'Scalable Vector Graphics elements and attributes.'},
  {id: 'webassembly', label: 'WebAssembly', emoji: '📦', description: 'Instructions, types and definitions of the Wasm core spec.'},
  {id: 'webdriver', label: 'WebDriver', emoji: '🤖', description: 'Classic WebDriver and BiDi commands used by browser automation.'},
  {id: 'webextensions', label: 'WebExtensions', emoji: '🔌', description: 'Browser extension APIs, manifest keys and match patterns.'},
];

const CATEGORY_LABELS = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));

/** Keys of `data.json` that describe browsers instead of features. */
const NON_FEATURE_KEYS = new Set(['__meta', 'browsers']);

/**
 * Split a BCD identifier into its segments.
 * BCD identifiers are dot separated: `api.AbortController.abort_event`.
 */
function splitId(id) {
  return id ? id.split('.') : [];
}

function basename(id) {
  const parts = splitId(id);
  return parts.length ? parts[parts.length - 1] : '';
}

function parentOf(id) {
  const parts = splitId(id);
  parts.pop();
  return parts.length ? parts.join('.') : null;
}

function categoryOf(id) {
  return splitId(id)[0] || '';
}

/**
 * Turn a raw version identifier into a comparable numeric key.
 * Handles `≤37`, `preview`, `1.0.0`, `true` (version unknown → 0).
 */
function versionKey(version) {
  if (version === true) return [0, 0, 0, 0];
  if (version === null || version === undefined) return null;
  if (typeof version === 'number') return [version, 0, 0, 0];
  let v = String(version).trim();
  if (v.toLowerCase() === 'preview') return [Infinity, 0, 0, 0];
  v = v.replace(/^[≤<]=?\s*/, '');
  const nums = v.split(/[.\-+ ]/).map((p) => {
    const n = Number.parseInt(p, 10);
    return Number.isFinite(n) ? n : 0;
  });
  while (nums.length < 4) nums.push(0);
  return nums.slice(0, 4);
}

function compareVersions(a, b) {
  const ka = versionKey(a) || [0, 0, 0, 0];
  const kb = versionKey(b) || [0, 0, 0, 0];
  for (let i = 0; i < 4; i += 1) {
    if (ka[i] !== kb[i]) return ka[i] < kb[i] ? -1 : 1;
  }
  return 0;
}

/** `12.1` stays `12.1`, `≤37` becomes `≤37`, `true` becomes `—`. */
function formatVersion(version) {
  if (version === true) return 'any';
  if (version === null || version === undefined) return '—';
  return String(version);
}

/**
 * A 34 bit mask (2 bits per browser) describing the support state of a node
 * across all browsers. Encoded in base 36 to stay tiny in JSON payloads.
 */
function encodeMask(statesByBrowser) {
  let mask = 0;
  BROWSER_IDS.forEach((id, i) => {
    const state = statesByBrowser[id] || 'unknown';
    const bits = STATE_BITS[state] ?? 1;
    mask += bits * 2 ** (i * 2);
  });
  return mask.toString(36);
}

function decodeMask(encoded) {
  const mask = Number.parseInt(encoded || '0', 36);
  const result = {};
  BROWSER_IDS.forEach((id, i) => {
    const bits = Math.floor(mask / 2 ** (i * 2)) % 4;
    result[id] = bits;
  });
  return result;
}

module.exports = {
  BROWSERS,
  BROWSER_IDS,
  BROWSER_GROUPS,
  STATES,
  STATE_BITS,
  CATEGORIES,
  CATEGORY_LABELS,
  NON_FEATURE_KEYS,
  splitId,
  basename,
  parentOf,
  categoryOf,
  versionKey,
  compareVersions,
  formatVersion,
  encodeMask,
  decodeMask,
};
