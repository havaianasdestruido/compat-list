/**
 * Builds the JSON "view model" for a single BCD node.
 *
 * The same view model is used in three places, so that the server rendered HTML
 * and the client rendered app are always identical:
 *   1. server side rendering (Node, during `docusaurus build`)
 *   2. the JSON payload inlined in every entry page (`window.__BCD_PAGE__`)
 *   3. the static JSON API (`/api/entry/<path>.json`)
 */
const {
  BROWSERS,
  BROWSER_IDS,
  STATES,
  encodeMask,
  categoryOf,
  basename,
  parentOf,
  compareVersions,
  formatVersion,
} = require('./model');

const STATEMENT_LABELS = new Set(['yes', 'preview', 'partial', 'prefixed', 'flagged', 'no', 'removed', 'unknown']);

/** @returns {'yes'|'preview'|'partial'|'prefixed'|'flagged'|'no'|'unknown'} */
function statementState(statement) {
  if (!statement || typeof statement !== 'object') return 'unknown';
  if (statement.version_added === false) return 'no';
  if (statement.version_added === null || statement.version_added === undefined) return 'unknown';
  if (statement.version_added === 'preview') return 'preview';
  if (Array.isArray(statement.flags) && statement.flags.length > 0) return 'flagged';
  if (statement.prefix || statement.alternative_name) return 'prefixed';
  if (statement.partial_implementation) return 'partial';
  return 'yes';
}

function asStatements(value) {
  if (Array.isArray(value)) return value.filter((v) => v && typeof v === 'object');
  if (value && typeof value === 'object') return [value];
  return [];
}

function releaseInfo(releases, version) {
  if (version === true || version === null || version === undefined) return null;
  if (typeof version === 'string' || typeof version === 'number') {
    const candidates = [String(version), String(version).replace(/^[≤<]=?\s*/, '')];
    for (const candidate of candidates) {
      const release = releases[candidate];
      if (release) return release;
    }
  }
  return null;
}

/**
 * Cached per data-set helpers: browser release tables and the list of browsers
 * that are actually tracked for a given top level category.
 */
function createContext(bcd) {
  const releases = {};
  for (const id of BROWSER_IDS) {
    releases[id] = bcd.browsers?.[id]?.releases || {};
  }
  const categoryPresence = new Map();
  const categoryCount = new Map();

  const context = {
    releases,
    browserMeta(id) {
      return BROWSERS.find((b) => b.id === id);
    },
    /** Browsers that BCD tracks for this category (>=5% of entries). */
    applicableBrowsers(category) {
      if (!categoryPresence.has(category)) {
        const presence = Object.fromEntries(BROWSER_IDS.map((id) => [id, 0]));
        let total = 0;
        const walk = (node) => {
          if (!node || typeof node !== 'object') return;
          if (node.__compat) {
            total += 1;
            const support = node.__compat.support || {};
            for (const id of BROWSER_IDS) {
              if (Object.prototype.hasOwnProperty.call(support, id)) presence[id] += 1;
            }
          }
          for (const [key, value] of Object.entries(node)) {
            if (key.startsWith('__')) continue;
            if (value && typeof value === 'object') walk(value);
          }
        };
        walk(bcd[category]);
        categoryCount.set(category, total);
        categoryPresence.set(
          category,
          BROWSER_IDS.filter((id) => total > 0 && presence[id] / total >= 0.05),
        );
      }
      return categoryPresence.get(category);
    },
    releaseInfo(browserId, version) {
      return releaseInfo(releases[browserId] || {}, version);
    },
  };
  return context;
}

/**
 * Statements are the hot part of every payload (17 of them per entry), so they
 * use short keys and omit absent values:
 *
 *   a  version_added     ad  release date of `a`
 *   r  version_removed   rd  release date of `r`     l   version_last
 *   n  notes (HTML)      pi  partial implementation  px  prefix
 *   an alternative_name  fl  flags array             s   state    c  current
 */
function compactStatement(statement, browserId, context) {
  const result = {};
  if (statement.version_added !== undefined) result.a = statement.version_added;
  const addedRelease = releaseInfo(context.releases[browserId] || {}, statement.version_added);
  if (addedRelease?.release_date) result.ad = addedRelease.release_date;
  if (statement.version_removed !== undefined && statement.version_removed !== null) {
    result.r = statement.version_removed;
    const removedRelease = releaseInfo(context.releases[browserId] || {}, statement.version_removed);
    if (removedRelease?.release_date) result.rd = removedRelease.release_date;
  }
  if (statement.version_last !== undefined && statement.version_last !== null) result.l = statement.version_last;
  if (statement.notes) result.n = statement.notes;
  if (statement.partial_implementation) result.pi = 1;
  if (statement.prefix) result.px = statement.prefix;
  if (statement.alternative_name) result.an = statement.alternative_name;
  if (Array.isArray(statement.flags) && statement.flags.length > 0) {
    result.fl = statement.flags.map((flag) => {
      const compact = {};
      if (flag.type) compact.type = flag.type;
      if (flag.name) compact.name = flag.name;
      if (flag.value_to_set !== undefined && flag.value_to_set !== null) compact.value = flag.value_to_set;
      if (flag.notes) compact.notes = flag.notes;
      return compact;
    });
  }
  result.s = statementState(statement);
  return result;
}

function normalizeStatements(rawValue, browserId, context) {
  const statements = asStatements(rawValue).map((statement) => compactStatement(statement, browserId, context));

  // The statements are version ranges; the "current" one is the last open range.
  let currentIndex = -1;
  statements.forEach((statement, index) => {
    if (statement.s === 'no' || statement.s === 'unknown') return;
    if (statement.r === undefined) currentIndex = index;
  });
  if (currentIndex >= 0) {
    statements[currentIndex].c = 1;
  } else if (statements.length > 0) {
    const last = statements[statements.length - 1];
    if (last.s !== 'no' && last.s !== 'unknown') last.s = 'removed';
  }

  statements.sort((a, b) => compareVersions(a.a, b.a));
  return statements;
}

function summarize(support, context, category) {
  const applicable = context.applicableBrowsers(category);
  const summary = {
    full: 0,
    partial: 0,
    none: 0,
    unknown: 0,
    applicable: applicable.length,
    total: BROWSER_IDS.length,
    mask: '',
  };
  const states = {};
  for (const browserId of BROWSER_IDS) {
    if (!applicable.includes(browserId)) {
      states[browserId] = 'unknown';
      continue;
    }
    const statements = support[browserId] || [];
    const current = statements.find((statement) => statement.c) || statements[statements.length - 1];
    const state = current?.s ?? 'unknown';
    states[browserId] = state;
    if (state === 'yes') summary.full += 1;
    else if (state === 'partial' || state === 'prefixed' || state === 'flagged' || state === 'preview') summary.partial += 1;
    else if (state === 'unknown') summary.unknown += 1;
    else summary.none += 1;
  }
  summary.mask = encodeMask(states);
  return summary;
}

function childSummary(child, context, category) {
  const support = {};
  const rawSupport = child.__compat?.support || {};
  for (const browserId of BROWSER_IDS) {
    support[browserId] = normalizeStatements(rawSupport[browserId], browserId, context);
  }
  const summary = summarize(support, context, category);
  const status = child.__compat?.status || {};
  let flags = '';
  if (status.experimental) flags += 'e';
  if (status.deprecated) flags += 'd';
  if (status.standard_track === false) flags += 'n';
  return {mask: summary.mask, flags, summary};
}

/**
 * @param {object} bcd parsed `@mdn/browser-compat-data`
 * @param {string} path dot separated BCD identifier, eg `api.AbortController`
 * @param {{includeRaw?: boolean}} options
 */
function buildEntryViewModel(bcd, path, options = {}) {
  const context = bcd.__bcdContext || (bcd.__bcdContext = createContext(bcd));
  const segments = path.split('.');
  let node = bcd;
  for (const segment of segments) {
    if (!node || typeof node !== 'object') return null;
    node = node[segment];
  }
  if (!node || typeof node !== 'object') return null;

  const compat = node.__compat || null;
  const category = categoryOf(path);
  const childKeys = Object.keys(node).filter((key) => !key.startsWith('__') && node[key] && typeof node[key] === 'object');

  const viewModel = {
    path,
    title: basename(path),
    category,
    parent: parentOf(path),
    kind: compat ? 'entry' : 'container',
    mdnUrl: compat?.mdn_url ?? null,
    specUrl: compat?.spec_url ?? null,
    sourceFile: compat?.source_file ?? null,
    status: {
      standardTrack: compat?.status?.standard_track ?? null,
      experimental: compat?.status?.experimental ?? null,
      deprecated: compat?.status?.deprecated ?? null,
    },
    tags: Array.isArray(compat?.tags) ? compat.tags : [],
    support: {},
    summary: null,
    children: null,
  };

  if (compat) {
    const rawSupport = compat.support || {};
    for (const browserId of BROWSER_IDS) {
      if (!Object.prototype.hasOwnProperty.call(rawSupport, browserId)) continue;
      viewModel.support[browserId] = normalizeStatements(rawSupport[browserId], browserId, context);
    }
    viewModel.summary = summarize(viewModel.support, context, category);
  }

  if (childKeys.length > 0) {
    viewModel.children = childKeys.map((key) => {
      const childPath = `${path}.${key}`;
      const child = node[key];
      const summary = childSummary(child, context, category);
      return {
        path: childPath,
        title: key,
        kind: child.__compat ? 'entry' : 'container',
        mask: summary.mask,
        flags: summary.flags,
        full: summary.summary.full,
        partial: summary.summary.partial,
        applicable: summary.summary.applicable,
        childCount: Object.keys(child).filter((k) => !k.startsWith('__')).length,
      };
    });
  }

  if (options.includeRaw) {
    // Only the node's own `__compat` is included: dumping the raw compat of
    // every child again would roughly double the size of the JSON API, and each
    // child has its own document anyway.
    viewModel.raw = compat;
  }
  return viewModel;
}

/** All the ancestors of a path, used for breadcrumbs and sidebar links. */
function ancestors(path) {
  const segments = path.split('.');
  const result = [];
  for (let i = 1; i < segments.length; i += 1) {
    result.push(segments.slice(0, i).join('.'));
  }
  return result;
}

const ALL_STATES = Object.keys(STATES).filter((s) => STATEMENT_LABELS.has(s));

module.exports = {
  createContext,
  buildEntryViewModel,
  statementState,
  normalizeStatements,
  summarize,
  ancestors,
  ALL_STATES,
};
