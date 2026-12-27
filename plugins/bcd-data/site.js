/**
 * Aggregations over the whole data set: navigation index, per browser
 * statistics, search index and tool payloads.
 *
 * Everything here is computed with a single walk over `data.json`.
 */
const {
  BROWSERS,
  BROWSER_IDS,
  CATEGORIES,
  encodeMask,
  categoryOf,
  basename,
  compareVersions,
  formatVersion,
} = require('./model');
const {createContext, statementState} = require('./viewmodel');

function walk(bcd, visitor) {
  for (const category of CATEGORIES) {
    const root = bcd[category.id];
    if (!root) continue;
    const stack = [[category.id, root]];
    while (stack.length > 0) {
      const [path, node] = stack.pop();
      visitor(path, node);
      const keys = Object.keys(node).filter((k) => !k.startsWith('__') && node[k] && typeof node[k] === 'object');
      for (let i = keys.length - 1; i >= 0; i -= 1) {
        stack.push([`${path}.${keys[i]}`, node[keys[i]]]);
      }
    }
  }
}

function currentStatement(statements) {
  if (!statements || statements.length === 0) return null;
  const current = statements.find((s) => s.current);
  return current || statements[statements.length - 1];
}

/**
 * One pass over the data set computing everything the site needs that is not
 * specific to a single entry.
 */
function buildOverview(bcd) {
  const context = createContext(bcd);
  const paths = [];
  const categoryStats = Object.fromEntries(
    CATEGORIES.map((c) => [c.id, {id: c.id, label: c.label, emoji: c.emoji, description: c.description, entries: 0, containers: 0, experimental: 0, deprecated: 0, nonStandard: 0, browsers: []}]),
  );
  const browserStats = Object.fromEntries(
    BROWSER_IDS.map((id) => [id, {id, name: BROWSERS.find((b) => b.id === id).name, full: 0, partial: 0, none: 0, unknown: 0, flagged: 0, prefixed: 0, perCategory: {}}]),
  );
  const searchEntries = [];
  const statusCounts = {experimental: 0, deprecated: 0, nonStandard: 0, standard: 0};
  let entryCount = 0;

  walk(bcd, (path, node) => {
    paths.push(path);
    const category = categoryOf(path);
    const catStat = categoryStats[category];
    const compat = node.__compat;
    if (!compat) {
      catStat.containers += 1;
      return;
    }
    entryCount += 1;
    catStat.entries += 1;

    const status = compat.status || {};
    let flags = '';
    if (status.experimental) {
      flags += 'e';
      statusCounts.experimental += 1;
      catStat.experimental += 1;
    }
    if (status.deprecated) {
      flags += 'd';
      statusCounts.deprecated += 1;
      catStat.deprecated += 1;
    }
    if (status.standard_track === false) {
      flags += 'n';
      statusCounts.nonStandard += 1;
      catStat.nonStandard += 1;
    }
    if (!flags) statusCounts.standard += 1;

    const applicable = context.applicableBrowsers(category);
    const states = {};
    for (const browserId of BROWSER_IDS) {
      const rawValue = compat.support?.[browserId];
      const stats = browserStats[browserId];
      if (rawValue === undefined) {
        states[browserId] = 'unknown';
        if (applicable.includes(browserId)) {
          stats.unknown += 1;
          const perCat = (stats.perCategory[category] ||= {full: 0, partial: 0, none: 0, unknown: 0});
          perCat.unknown += 1;
        }
        continue;
      }
      const statements = (Array.isArray(rawValue) ? rawValue : [rawValue]).map((s) => ({state: statementState(s), removed: s.version_removed ?? null, flags: s.flags, prefix: s.prefix, alternative_name: s.alternative_name}));
      let current = null;
      for (const statement of statements) {
        if (statement.state === 'no' || statement.state === 'unknown') continue;
        if (statement.removed === null) current = statement;
      }
      if (!current) current = statements[statements.length - 1];
      let state = current?.state || 'unknown';
      if (current && current.removed !== null && current.state !== 'no' && current.state !== 'unknown') state = 'removed';
      states[browserId] = state;
      if (!applicable.includes(browserId)) continue;
      if (state === 'yes') stats.full += 1;
      else if (state === 'partial') {
        stats.partial += 1;
        stats.flagged += 0;
      } else if (state === 'prefixed') stats.prefixed += 1;
      else if (state === 'flagged' || state === 'preview') stats.flagged += 1;
      else if (state === 'unknown') stats.unknown += 1;
      else stats.none += 1;
      const perCat = (stats.perCategory[category] ||= {full: 0, partial: 0, none: 0, unknown: 0});
      if (state === 'yes') perCat.full += 1;
      else if (state === 'unknown') perCat.unknown += 1;
      else if (state === 'no' || state === 'removed') perCat.none += 1;
      else perCat.partial += 1;
    }
    if (applicable.includes('firefox')) catStat.browsers = applicable;
    searchEntries.push([path, basename(path), category, encodeMask(states), flags]);
  });

  // Keep the browser list used by every entry of a category (for "not applicable" columns).
  for (const cat of Object.values(categoryStats)) {
    cat.browsers = context.applicableBrowsers(cat.id);
  }

  return {paths, categoryStats, browserStats, searchEntries, statusCounts, entryCount};
}

const STATE_TO_BIT = {no: 0, removed: 0, unknown: 1, partial: 2, prefixed: 2, flagged: 2, preview: 2, yes: 3};

/**
 * Compact per browser payload used by the browser comparison, support lookup
 * and "what can I use" tools. Paths are replaced by their index in
 * `/api/paths.json` to keep the files small.
 */
function buildBrowserSlices(bcd, pathIndex) {
  const index = pathIndex || new Map(getOverview(bcd).paths.map((p, i) => [p, i]));
  const slices = Object.fromEntries(BROWSER_IDS.map((id) => [id, []]));
  walk(bcd, (entryPath, node) => {
    const compat = node.__compat;
    if (!compat) return;
    const pathId = index.get(entryPath);
    if (pathId === undefined) return;
    for (const browserId of BROWSER_IDS) {
      const rawValue = compat.support?.[browserId];
      if (rawValue === undefined) continue;
      const statements = Array.isArray(rawValue) ? rawValue : [rawValue];
      let current = null;
      for (const statement of statements) {
        const state = statementState(statement);
        if (state === 'no' || state === 'unknown') continue;
        if ((statement.version_removed ?? null) === null) current = {statement, state};
      }
      if (!current) {
        const last = statements[statements.length - 1];
        const state = statementState(last);
        const bits = state === 'no' ? 0 : state === 'unknown' ? 1 : 2;
        slices[browserId].push([pathId, state === 'no' || state === 'unknown' ? null : formatVersion(last.version_added), bits, 1]);
        continue;
      }
      const statement = current.statement;
      slices[browserId].push([
        pathId,
        statement.version_added === null ? null : formatVersion(statement.version_added),
        STATE_TO_BIT[current.state] ?? 1,
        (statement.flags?.length ? 2 : 0)
          + (statement.prefix || statement.alternative_name ? 4 : 0)
          + (statement.partial_implementation ? 8 : 0)
          + (current.state === 'removed' ? 16 : 0),
      ]);
    }
  });
  return slices;
}

/** Browser profile page model. */
function buildBrowserViewModel(bcd, browserId) {
  const overview = getOverview(bcd);
  const browser = BROWSERS.find((b) => b.id === browserId);
  if (!browser) return null;
  const releases = bcd.browsers?.[browserId]?.releases || {};
  const releaseList = Object.entries(releases)
    .map(([version, info]) => ({
      version,
      date: info.release_date ?? null,
      status: info.status ?? null,
      engine: info.engine ?? null,
      engineVersion: info.engine_version ?? null,
      releaseNotes: info.release_notes ?? null,
    }))
    .sort((a, b) => compareVersions(a.version, b.version));

  const stats = overview.browserStats[browserId];
  const coverage = CATEGORIES.map((category) => {
    const perCat = stats.perCategory[category.id] || {full: 0, partial: 0, none: 0, unknown: 0};
    const versionInfo = bcd.browsers?.[browserId] || {};
    return {
      category: category.id,
      label: category.label,
      emoji: category.emoji,
      tracked: overview.categoryStats[category.id].browsers.includes(browserId),
      ...perCat,
    };
  });

  const currentRelease = releaseList.find((r) => r.status === 'current') || null;
  const previewRelease = releaseList.find((r) => r.status === 'beta' || r.status === 'nightly') || null;
  const firstRelease = releaseList[0] || null;
  const deprecatedSupport = releaseList.filter((r) => r.status === 'retired').length;

  return {
    id: browserId,
    name: browser.name,
    short: browser.short,
    group: browser.group,
    color: browser.color,
    engine: browser.engine ?? null,
    prefUrl: versionInfoPrefUrl(bcd, browserId),
    previewName: bcd.browsers?.[browserId]?.preview_name ?? null,
    acceptsFlags: bcd.browsers?.[browserId]?.accepts_flags ?? null,
    acceptsWebExtensions: bcd.browsers?.[browserId]?.accepts_webextensions ?? null,
    releases: releaseList,
    currentRelease,
    previewRelease,
    firstRelease,
    coverage,
    totals: {
      full: stats.full,
      partial: stats.partial,
      none: stats.none,
      unknown: stats.unknown,
      flagged: stats.flagged,
      prefixed: stats.prefixed,
      total: overview.entryCount,
      releases: releaseList.length,
      retiredReleases: deprecatedSupport,
    },
  };
}

function versionInfoPrefUrl(bcd, browserId) {
  return bcd.browsers?.[browserId]?.pref_url ?? null;
}

const OVERVIEW_CACHE = new WeakMap();
function getOverview(bcd) {
  if (!OVERVIEW_CACHE.has(bcd)) OVERVIEW_CACHE.set(bcd, buildOverview(bcd));
  return OVERVIEW_CACHE.get(bcd);
}

/** Aggregated numbers for the stats dashboard. */
function buildStatsViewModel(bcd) {
  const overview = getOverview(bcd);
  const totalApplicable = BROWSER_IDS.reduce((sum, id) => sum + (overview.browserStats[id].full || 0), 0);
  const categoryTable = Object.values(overview.categoryStats).map((cat) => ({
    id: cat.id,
    label: cat.label,
    emoji: cat.emoji,
    description: cat.description,
    entries: cat.entries,
    containers: cat.containers,
    experimental: cat.experimental,
    deprecated: cat.deprecated,
    nonStandard: cat.nonStandard,
    browsers: cat.browsers,
  }));
  const browserTable = BROWSER_IDS.map((id) => {
    const stats = overview.browserStats[id];
    return {
      id,
      name: BROWSERS.find((b) => b.id === id).name,
      group: BROWSERS.find((b) => b.id === id).group,
      color: BROWSERS.find((b) => b.id === id).color,
      full: stats.full,
      partial: stats.partial,
      none: stats.none,
      unknown: stats.unknown,
      flagged: stats.flagged,
      prefixed: stats.prefixed,
    };
  });
  return {
    meta: {
      bcdVersion: bcd.__meta?.version ?? null,
      bcdTimestamp: bcd.__meta?.timestamp ?? null,
    },
    counts: {
      entries: overview.entryCount,
      nodes: overview.paths.length,
      containers: overview.paths.length - overview.entryCount,
      ...overview.statusCounts,
      supportCells: totalApplicable,
      browsers: BROWSER_IDS.length,
      categories: CATEGORIES.length,
      releases: BROWSER_IDS.reduce((sum, id) => {
        return sum + Object.keys(bcd.browsers?.[id]?.releases || {}).length;
      }, 0),
    },
    categories: categoryTable,
    browsers: browserTable,
  };
}

/** `state` code used by the UI for a raw support value. */
function stateOfRawValue(rawValue) {
  if (rawValue === undefined) return 'unknown';
  const statements = Array.isArray(rawValue) ? rawValue : [rawValue];
  let current = null;
  for (const statement of statements) {
    const state = statementState(statement);
    if (state === 'no' || state === 'unknown') continue;
    if ((statement.version_removed ?? null) === null) current = {state, statement};
  }
  if (!current) {
    const last = statements[statements.length - 1];
    const state = statementState(last);
    return state === 'no' ? 'no' : state === 'unknown' ? 'unknown' : 'removed';
  }
  return current.state;
}

module.exports = {
  walk,
  getOverview,
  buildOverview,
  buildBrowserSlices,
  buildBrowserViewModel,
  buildStatsViewModel,
  stateOfRawValue,
};
