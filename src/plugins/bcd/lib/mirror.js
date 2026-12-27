/**
 * Resolve BCD's raw `"mirror"` support statements using the browser
 * release/engine rules from BCD's build. Raw GitHub data intentionally contains
 * mirrors; the published npm data has already applied this transformation.
 */
const {compareVersions} = require('compare-versions');

const MATCHING_SAFARI_VERSIONS = new Map([
  ['1', '1'], ['1.1', '1'], ['1.2', '1'], ['1.3', '1'], ['2', '1'],
  ['3', '2'], ['3.1', '2'], ['4', '3.2'], ['5', '4.2'], ['5.1', '5'],
  ['9.1', '9.3'], ['10.1', '10.3'], ['11.1', '11.3'], ['12.1', '12.2'],
  ['13.1', '13.4'], ['14.1', '14.5'],
]);

const OS_NOTES = [
  'Available on macOS and Windows only.',
  'Available only on macOS.',
  'ChromeOS only',
  'ChromeOS and Windows',
  'Fully supported on Windows and Linux, no support on ChromeOS.',
  'Linux support is not enabled by default.',
  'Not supported on macOS.',
  'Not supported on Windows.',
  'Only on macOS and Windows.',
  'Only on Windows.',
  'Only supported on ChromeOS',
  'Only supported on macOS.',
  'Only supported on Windows.',
  'Only works on macOS.',
  'Supported on ChromeOS, macOS, and Windows only.',
  'Supported on ChromeOS and macOS only.',
  'Supported on macOS only.',
  'Supported on macOS Catalina 10.15.1+, Windows, and ChromeOS. Not yet supported on Linux.',
  'Supported on Windows only, in all contexts except for service workers.',
  'Supported only on macOS 10.12 (Sierra) and later.',
  'This cursor is only supported on macOS and Linux.',
].map((note) => note.toLowerCase());

const FALLBACK_UPSTREAM = {
  chrome_android: 'chrome',
  edge: 'chrome',
  firefox_android: 'firefox',
  opera: 'chrome',
  opera_android: 'chrome_android',
  safari_ios: 'safari',
  samsunginternet_android: 'chrome_android',
  webview_android: 'chrome_android',
  webview_ios: 'safari_ios',
  oculus: 'chrome_android',
};

function isMirror(value) {
  return value === 'mirror' || Boolean(value && typeof value === 'object' && typeof value.mirror === 'string');
}

function upstreamFor(browser, raw, browsers) {
  if (raw && typeof raw === 'object' && typeof raw.mirror === 'string') return raw.mirror;
  return browsers?.[browser]?.upstream || FALLBACK_UPSTREAM[browser] || null;
}

function compare(a, b) {
  try {
    return compareVersions(String(a), String(b));
  } catch {
    return Number.MAX_SAFE_INTEGER;
  }
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isOSLimitation(notes) {
  return OS_NOTES.includes(String(notes).toLowerCase());
}

/** Convert an upstream version to the matching downstream browser version. */
function getMatchingBrowserVersion(targetBrowser, sourceVersion, browsers) {
  const browserData = browsers?.[targetBrowser];
  const upstream = browserData?.upstream || FALLBACK_UPSTREAM[targetBrowser];
  if (!browserData || !upstream || typeof sourceVersion !== 'string') return false;
  if (sourceVersion === 'preview') return browserData.preview_name ? 'preview' : false;

  const range = sourceVersion.includes('≤');
  const bareVersion = sourceVersion.replace('≤', '');

  if (targetBrowser === 'safari_ios') {
    const mapped = MATCHING_SAFARI_VERSIONS.get(bareVersion);
    if (mapped) return `${range ? '≤' : ''}${mapped}`;
    if (browserData.releases?.[bareVersion]) return sourceVersion;
    return false;
  }

  const sourceRelease = browsers?.[upstream]?.releases?.[bareVersion];
  if (!sourceRelease) return false;
  const releaseKeys = Object.keys(browserData.releases || {}).sort(compare);
  let previousReleaseEngine;

  for (const releaseVersion of releaseKeys) {
    const release = browserData.releases[releaseVersion];
    const rangeDelimiter = range && previousReleaseEngine === sourceRelease.engine;
    const chromeWebKitToBlink = ['chrome', 'chrome_android'].includes(upstream)
      && targetBrowser !== 'chrome_android'
      && release.engine === 'Blink'
      && sourceRelease.engine === 'WebKit';
    const matchingEngineVersion = release.engine === sourceRelease.engine
      && release.engine_version
      && sourceRelease.engine_version
      && compare(release.engine_version, sourceRelease.engine_version) >= 0;

    if (chromeWebKitToBlink || matchingEngineVersion) {
      return rangeDelimiter ? `≤${releaseVersion}` : releaseVersion;
    }
    previousReleaseEngine = release.engine;
  }
  return false;
}

function updateNotes(notes, sourceBrowser, destination, browsers) {
  if (!notes) return null;
  if (Array.isArray(notes)) {
    const mapped = notes.map((note) => updateNotes(note, sourceBrowser, destination, browsers)).filter(Boolean);
    if (mapped.length === 0) return null;
    return mapped.length === 1 ? mapped[0] : mapped;
  }

  const sourceName = sourceBrowser === 'chrome'
    ? '(Google )?Chrome'
    : `(${browsers?.[sourceBrowser]?.name || sourceBrowser})`;
  const destinationName = browsers?.[destination]?.name || destination;
  let result = String(notes).replace(new RegExp(`\\b${sourceName}\\b`, 'g'), destinationName);
  let hasUnmappedVersion = false;
  result = result.replace(
    new RegExp(`\\b(${escapeRegExp(destinationName)}|version)\\s(\\d+(?:\\.\\d+)*)`, 'g'),
    (match, prefix, version) => {
      const mapped = getMatchingBrowserVersion(destination, version, browsers);
      if (mapped === false) {
        hasUnmappedVersion = true;
        return match;
      }
      return `${prefix} ${mapped}`;
    },
  );
  return hasUnmappedVersion ? null : result;
}

/** Copy and version-map one support statement or an array of statements. */
function bumpSupport(sourceData, sourceBrowser, destination, browsers) {
  if (sourceData === 'mirror') return {version_added: false};
  if (Array.isArray(sourceData)) {
    const mapped = sourceData
      .map((statement) => bumpSupport(statement, sourceBrowser, destination, browsers))
      .filter((statement) => statement.version_added);
    if (mapped.length === 0) return {version_added: false};
    if (mapped.length === 1) return mapped[0];
    return mapped;
  }
  if (!sourceData || typeof sourceData !== 'object') return {version_added: false};

  const newData = {...sourceData};
  delete newData.version_last; // Recomputed for the destination after mapping.

  if (browsers?.[sourceBrowser]?.type === 'desktop'
    && browsers?.[destination]?.type === 'mobile'
    && sourceData.partial_implementation) {
    const notes = Array.isArray(sourceData.notes) ? sourceData.notes : (sourceData.notes ? [sourceData.notes] : []);
    const [firstNote, secondNote, ...otherNotes] = notes.filter((note) => !isOSLimitation(note));
    if (!firstNote) {
      delete newData.partial_implementation;
      delete newData.notes;
    } else if (!secondNote) {
      newData.notes = firstNote;
    } else {
      newData.notes = [firstNote, secondNote, ...otherNotes];
    }
  }

  if (browsers?.[destination]?.accepts_flags === false && newData.flags) {
    return {version_added: false};
  }

  if (typeof newData.version_added === 'string') {
    newData.version_added = getMatchingBrowserVersion(destination, newData.version_added, browsers);
  }
  if (newData.version_added === false && sourceData.version_added !== false) {
    return {version_added: false};
  }

  if (typeof newData.version_removed === 'string') {
    const mapped = getMatchingBrowserVersion(destination, newData.version_removed, browsers);
    if (typeof mapped === 'string') newData.version_removed = mapped;
    else delete newData.version_removed;
  }
  if (newData.version_added === newData.version_removed) return {version_added: false};

  if (sourceData.notes && newData.notes !== undefined) {
    const updated = updateNotes(sourceData.notes, sourceBrowser, destination, browsers);
    if (updated) newData.notes = updated;
    else delete newData.notes;
  }
  return newData;
}

function resolveMirror(browser, support, browsers, seen = new Set()) {
  const raw = support?.[browser];
  if (!isMirror(raw) || seen.has(browser)) return raw;
  const upstream = upstreamFor(browser, raw, browsers);
  if (!upstream || support?.[upstream] === undefined || seen.has(upstream)) {
    return {version_added: false};
  }
  const nextSeen = new Set(seen);
  nextSeen.add(browser);
  const upstreamData = resolveMirror(upstream, support, browsers, nextSeen);
  return bumpSupport(upstreamData, upstream, browser, browsers);
}

function getPreviousVersion(browser, version, browsers) {
  if (typeof version === 'string' && !version.startsWith('≤')) {
    const versions = Object.keys(browsers?.[browser]?.releases || {}).sort(compare);
    const index = versions.indexOf(version);
    if (index > 0) return versions[index - 1];
  }
  return version;
}

function addVersionLast(support, browsers) {
  for (const [browser, data] of Object.entries(support)) {
    const statements = Array.isArray(data) ? data : [data];
    for (const statement of statements) {
      if (statement && statement.version_removed) {
        statement.version_last = getPreviousVersion(browser, statement.version_removed, browsers);
      }
    }
  }
}

function clone(value) {
  return value && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : value;
}

/**
 * Return a resolved support object plus the immediate mirror target for each
 * raw mirror. The original compat object is left untouched for raw JSON output.
 */
function resolveSupport(support, browsers) {
  if (!support) return {support: {}, mirrorTargets: {}};
  const resolved = Object.fromEntries(Object.entries(support).map(([browser, value]) => [browser, clone(value)]));
  const mirrorTargets = {};
  for (const [browser, raw] of Object.entries(support)) {
    if (!isMirror(raw)) continue;
    mirrorTargets[browser] = upstreamFor(browser, raw, browsers);
    resolved[browser] = resolveMirror(browser, support, browsers);
  }
  addVersionLast(resolved, browsers);
  return {support: resolved, mirrorTargets};
}

module.exports = {
  bumpSupport,
  getMatchingBrowserVersion,
  isMirror,
  resolveSupport,
};
