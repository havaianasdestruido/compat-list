/**
 * Docusaurus plugin that publishes MDN browser-compat-data as a static site.
 *
 * It does three things:
 *   1. `loadContent`   – loads `@mdn/browser-compat-data` and aggregates it.
 *   2. `contentLoaded` – creates one page per BCD node plus one page per browser.
 *   3. `postBuild`     – writes the JSON API and inlines the per page payload
 *                        used for client side navigation / hydration.
 */
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const {BROWSERS} = require('./model');
const {getOverview, buildStatsViewModel} = require('./site');
const {writeApi, pool, stripRaw} = require('./write-api');
const {buildEntryViewModel} = require('./viewmodel');
const {buildBrowserViewModel} = require('./site');

const PLUGIN_NAME = 'bcd-data';

/** Where the per page payload is inlined, read back by src/views/* */
const PAYLOAD_SCRIPT_ID = '__BCD_PAGE__';

function routeFile(outDir, baseUrl, routePath) {
  const relative = routePath.startsWith(baseUrl) ? routePath.slice(baseUrl.length) : routePath.replace(/^\//, '');
  const clean = relative.replace(/^\/+|\/+$/g, '');
  const candidates = [
    path.join(outDir, clean, 'index.html'),
    path.join(outDir, `${clean}.html`),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

function injectPayload(html, payload) {
  const bodyIndex = html.indexOf('<body');
  if (bodyIndex === -1) return null;
  const bodyEnd = html.indexOf('>', bodyIndex);
  if (bodyEnd === -1) return null;
  const json = JSON.stringify(payload).replace(/</g, '\\u003c');
  const script = `<script id="${PAYLOAD_SCRIPT_ID}" type="application/json">${json}</script>`;
  return `${html.slice(0, bodyEnd + 1)}${script}${html.slice(bodyEnd + 1)}`;
}

const MAX_ROUTES = Number(process.env.BCD_LIMIT || 0);

module.exports = function bcdDataPlugin(context) {
  const {siteDir, baseUrl} = context;
  // Plugin routes must include the base url themselves (Docusaurus only applies
  // the trailing slash convention for us); otherwise every internal link looks
  // broken to the broken link checker.
  const withBaseUrl = (routePath) => `${baseUrl.replace(/\/$/, '')}/${routePath.replace(/^\//, '')}`;
  let overview = null;

  // `BCD_LIMIT=500 npm run build` produces a small build (handy while working
  // on the site); unset means "every entry".
  const limitPaths = (paths) => (MAX_ROUTES > 0 ? paths.slice(0, MAX_ROUTES) : paths);

  return {
    name: PLUGIN_NAME,

    async loadContent() {
      const bcd = require('@mdn/browser-compat-data');
      overview = getOverview(bcd);
      return {
        paths: overview.paths,
        entryCount: overview.entryCount,
        categoryStats: overview.categoryStats,
        browserStats: overview.browserStats,
        statusCounts: overview.statusCounts,
        meta: {
          bcdVersion: bcd.__meta?.version ?? null,
          bcdTimestamp: bcd.__meta?.timestamp ?? null,
        },
        stats: buildStatsViewModel(bcd),
      };
    },

    async contentLoaded({content, actions}) {
      const {addRoute, setGlobalData} = actions;

      setGlobalData({
        meta: content.meta,
        counts: content.stats.counts,
        categories: content.stats.categories,
        browsers: content.stats.browsers,
      });

      // Note: routes carry no props on purpose. Every route would otherwise get
      // its own generated props module (and webpack chunk) — 21k of them — which
      // is what makes build memory explode. The pages derive their identifier
      // from the current location instead, so all routes share one chunk.
      for (const entryPath of limitPaths(content.paths)) {
        addRoute({
          path: withBaseUrl(`compat/${entryPath}`),
          component: '@site/src/views/EntryPage.jsx',
          exact: true,
        });
      }

      for (const browser of BROWSERS) {
        addRoute({
          path: withBaseUrl(`browsers/${browser.id}`),
          component: '@site/src/views/BrowserPage.jsx',
          exact: true,
        });
      }
    },

    injectHtmlTags() {
      // Avatar colours live in one shared style tag instead of 17 inline styles
      // on every one of the 21 000 pages.
      const css = BROWSERS.map(
        (browser) => `.bcd-avatar.bcd-avatar--${browser.id}{background:${browser.color}}`,
      ).join('');
      return {headTags: [{tagName: 'style', attributes: {'data-bcd': 'avatar-colors'}, innerHTML: css}]};
    },

    configureWebpack(config, isServer) {
      if (isServer) {
        // The 21 MB data file is required from node_modules at runtime instead
        // of being bundled into the server bundle.
        const external = {'@mdn/browser-compat-data': 'commonjs @mdn/browser-compat-data'};
        const externals = Array.isArray(config.externals)
          ? [...config.externals, external]
          : {...(config.externals || {}), ...external};
        return {externals};
      }
      // The 21 MB data file must never reach the browser bundle: pages receive
      // their data through the inlined payload or the JSON API instead.
      return {
        resolve: {
          ...config.resolve,
          alias: {
            ...(config.resolve?.alias || {}),
            '@mdn/browser-compat-data': false,
          },
        },
      };
    },

    async postBuild({outDir, baseUrl, content}) {
      const bcd = require('@mdn/browser-compat-data');
      const start = Date.now();

      const overviewData = getOverview(bcd);
      const apiOverview = MAX_ROUTES > 0 ? {...overviewData, paths: limitPaths(overviewData.paths)} : overviewData;
      const {files: apiFiles} = await writeApi(bcd, outDir, apiOverview, 24);

      const routePaths = [
        ...limitPaths(content.paths).map((entryPath) => `/compat/${entryPath}`),
        ...BROWSERS.map((browser) => `/browsers/${browser.id}`),
      ];

      let injected = 0;
      let missing = 0;
      await pool(routePaths, 32, async (routePath) => {
        const filePath = routeFile(outDir, baseUrl, routePath);
        if (!filePath) {
          missing += 1;
          return;
        }
        const isBrowser = routePath.startsWith('/browsers/');
        const viewModel = isBrowser
          ? buildBrowserViewModel(bcd, routePath.split('/').pop())
          : buildEntryViewModel(bcd, routePath.replace('/compat/', ''));
        if (!viewModel) return;
        const payload = isBrowser
          ? {kind: 'browser', id: routePath.split('/').pop(), data: stripRaw(viewModel)}
          : {kind: 'entry', id: routePath.replace('/compat/', ''), data: stripRaw(viewModel)};
        const html = await fsp.readFile(filePath, 'utf8');
        const next = injectPayload(html, payload);
        if (!next) return;
        await fsp.writeFile(filePath, next);
        injected += 1;
      });

      // eslint-disable-next-line no-console
      console.log(
        `[${PLUGIN_NAME}] ${injected} pages annotated (${missing} missing), ${apiFiles} API files written in ${Math.round(
          (Date.now() - start) / 1000,
        )}s`,
      );
      if (missing > 0) {
        throw new Error(`[${PLUGIN_NAME}] ${missing} route HTML files were not found in ${outDir}`);
      }
    },
  };
};

module.exports.PLUGIN_NAME = PLUGIN_NAME;
module.exports.PAYLOAD_SCRIPT_ID = PAYLOAD_SCRIPT_ID;
