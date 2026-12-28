/**
 * Dev-server support for the static HTML page families (entry, release, collection pages
 * generated into `build-static/` by scripts/gen/static-html.mjs).
 *
 * For `npm start` the files are served straight from disk; production builds get them by
 * `npm run assemble`, so nothing is duplicated in the bundle.
 */

import path from 'node:path';
import fs from 'node:fs';

export default function serveStaticPages(context) {
  const dir = path.join(context.siteDir, 'build-static');
  return {
    name: 'docusaurus-plugin-serve-static-pages',
    configureWebpack(_config, _isServer, {isDev}) {
      if (!isDev || !fs.existsSync(dir)) return {};
      return {
        devServer: {
          static: [{directory: dir, publicPath: context.baseUrl}],
        },
      };
    },
    loadContent: async () => ({}),
  };
}
