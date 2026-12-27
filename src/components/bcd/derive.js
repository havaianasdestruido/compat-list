/**
 * Derivations shared by the server rendered pages and the client app.
 *
 * Keeping this logic in one module means the HTML produced during `docusaurus
 * build` and the HTML produced after client side navigation are byte identical.
 */
import {compareVersions} from './format';

const SUPPORTED_STATES = new Set(['yes', 'partial', 'prefixed', 'flagged', 'preview']);

/** The statement that decides the current state of a browser. */
export function currentStatement(statements) {
  if (!statements || statements.length === 0) return null;
  return statements.find((statement) => statement.c) || statements[statements.length - 1];
}

export function statementState(statement) {
  return statement?.s ?? 'unknown';
}

export function addedVersion(statement) {
  if (!statement) return null;
  return statement.a === undefined ? null : statement.a;
}

/**
 * Browsers ordered by the release date of the version that first shipped the
 * feature. `applicableIds` limits the list to browsers tracked in the category.
 */
export function buildTimeline(vm, applicableIds) {
  const timeline = [];
  for (const browser of applicableIds) {
    const statement = currentStatement(vm.support?.[browser]);
    if (!statement || !SUPPORTED_STATES.has(statement.s)) continue;
    timeline.push({
      browser,
      version: statement.a === true ? 'any' : statement.a ?? null,
      versionRaw: statement.a ?? null,
      date: statement.ad ?? null,
      state: statement.s,
    });
  }
  timeline.sort((left, right) => {
    if (left.date && right.date) return left.date < right.date ? -1 : 1;
    if (left.date) return -1;
    if (right.date) return 1;
    return compareVersions(left.versionRaw, right.versionRaw);
  });
  return timeline;
}

/** Every browser that has a statement, whether supported or not. */
export function browserStates(vm, applicableIds) {
  const result = {};
  for (const browser of applicableIds) {
    const statement = currentStatement(vm.support?.[browser]);
    result[browser] = statement ? statement.s : 'unknown';
  }
  return result;
}

/** Number of browsers using the feature behind a flag / with a prefix / partially. */
export function caveatCounts(vm, applicableIds) {
  const counts = {flagged: 0, prefixed: 0, partial: 0};
  for (const browser of applicableIds) {
    const statement = currentStatement(vm.support?.[browser]);
    if (!statement) continue;
    if (statement.s === 'flagged') counts.flagged += 1;
    if (statement.s === 'prefixed') counts.prefixed += 1;
    if (statement.s === 'partial') counts.partial += 1;
  }
  return counts;
}
