#!/usr/bin/env node
/**
 * Serve `build/` exactly the way GitHub Pages will: plain static files, no server logic.
 *
 * `npm run serve` (docusaurus serve) needs the Docusaurus runtime; this one proves the output
 * is hostable anywhere and is convenient inside a container because it also redirects the root
 * to the configured baseUrl.
 *
 *   node scripts/serve-build.mjs [--port=3000] [--base=/compat-list/]
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const hit = argv.find((arg) => arg.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};

const port = Number.parseInt(flag('port', process.env.PORT ?? '3000'), 10);
const base = flag('base', '/compat-list/');
const root = path.resolve(flag('root', 'build'));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

if (!fs.existsSync(root)) {
  console.error(`${root} does not exist — run \`npm run build\` first`);
  process.exit(1);
}

http
  .createServer((request, response) => {
    const url = new URL(request.url, `http://localhost:${port}`);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/' || pathname === '') {
      response.writeHead(302, {location: base});
      response.end();
      return;
    }
    if (base !== '/' && pathname.startsWith(base)) pathname = pathname.slice(base.length - 1);
    const rel = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    let file = path.join(root, rel);
    if (!file.startsWith(root)) {
      response.writeHead(403).end('forbidden');
      return;
    }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file) && fs.existsSync(`${file}.html`)) file = `${file}.html`;
    if (!fs.existsSync(file)) {
      const notFound = path.join(root, '404.html');
      if (fs.existsSync(notFound)) {
        response.writeHead(404, {'content-type': TYPES['.html']});
        response.end(fs.readFileSync(notFound));
        return;
      }
      response.writeHead(404).end('not found');
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const isHtml = ext === '.html';
    response.writeHead(200, {
      'content-type': TYPES[ext] ?? 'application/octet-stream',
      'cache-control': isHtml ? 'no-cache' : 'public, max-age=31536000, immutable',
    });
    fs.createReadStream(file).pipe(response);
  })
  .listen(port, '0.0.0.0', () => {
    console.log(`serving ${root}`);
    console.log(`open http://localhost:${port}${base}`);
  });
