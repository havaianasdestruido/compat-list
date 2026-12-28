/**
 * Shared derived indexes used by the static HTML generator and the statistics pages.
 */

import {BROWSER_IDS} from './model.mjs';

/** A browser supports an entry in some way (even partially or behind a flag). */
export function everSupported(code) {
  return code === 'y' || code === 'p' || code === 'f' || code === 'v' || code === 'r';
}

/**
 * browser -> version -> entries whose first supporting release is that version,
 * and browser -> year -> the same entries bucketed by release date.
 */
export function buildTimeMaps(model) {
  const byVersion = new Map();
  const byYear = new Map();
  for (const id of BROWSER_IDS) {
    byVersion.set(id, new Map());
    byYear.set(id, new Map());
  }
  for (const entry of model.entries.values()) {
    for (const id of BROWSER_IDS) {
      const info = entry.support[id];
      if (!info.firstVersion || !everSupported(info.code)) continue;
      const vmap = byVersion.get(id);
      if (!vmap.has(info.firstVersion)) vmap.set(info.firstVersion, []);
      vmap.get(info.firstVersion).push(entry);
      if (info.date) {
        const year = info.date.slice(0, 4);
        const ymap = byYear.get(id);
        if (!ymap.has(year)) ymap.set(year, []);
        ymap.get(year).push(entry);
      }
    }
  }
  return {byVersion, byYear};
}

/** web-features tag -> entries carrying it. */
export function buildCollectionMaps(model) {
  const collections = new Map();
  for (const entry of model.entries.values()) {
    for (const tag of entry.featureGroups) {
      if (!collections.has(tag)) collections.set(tag, []);
      collections.get(tag).push(entry);
    }
  }
  return collections;
}
