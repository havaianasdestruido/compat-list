/**
 * Node side data access used while server rendering.
 *
 * This module is imported by the React pages, but `@mdn/browser-compat-data`
 * is replaced by an empty module in the browser bundle (see `configureWebpack`
 * in ./index.js), so it is only ever *called* during SSR.
 */
const {buildEntryViewModel} = require('./viewmodel');
const {buildBrowserViewModel, getOverview} = require('./site');

let cache = null;

function getBcd() {
  if (!cache) {
    // eslint-disable-next-line global-require, import/no-unresolved
    cache = require('@mdn/browser-compat-data');
  }
  return cache;
}

function getEntry(path) {
  const bcd = getBcd();
  return buildEntryViewModel(bcd, path);
}

function getBrowser(id) {
  const bcd = getBcd();
  return buildBrowserViewModel(bcd, id);
}

function getGlobalOverview() {
  return getOverview(getBcd());
}

module.exports = {getBcd, getEntry, getBrowser, getGlobalOverview};
