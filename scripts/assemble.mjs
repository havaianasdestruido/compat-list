#!/usr/bin/env node
/**
 * Merge the static HTML page families into the Docusaurus build output.
 *
 * Docusaurus copies `static/` through webpack, which keeps every asset in memory; 25k
 * entry/release/collection pages would need multiple gigabytes of heap. They are therefore
 * generated into `build-static/` and copied into `build/` here, after the Docusaurus build.
 * Re-running is safe: if a path already exists in `build/` it is refreshed and counted as an
 * overlap, which is what a second assemble pass looks like. A genuine route conflict cannot
 * happen here because scripts/gen/static-html.mjs refuses to reuse a URL that a Docusaurus
 * page already reserved.
 */

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const from = path.join(root, 'build-static');
const to = path.join(root, 'build');

if (!fs.existsSync(from)) {
  console.error(`nothing to assemble: ${path.relative(root, from)} is missing (run the generator first)`);
  process.exit(1);
}
if (!fs.existsSync(to)) {
  console.error(`no build output: ${path.relative(root, to)} is missing (run \`docusaurus build\` first)`);
  process.exit(1);
}

let copied = 0;
let bytes = 0;
const overlaps = [];

walk(from);
console.log(`assembled ${copied.toLocaleString('en-US')} static HTML pages (${Math.round(bytes / 1e6)} MB) into build/`);
if (overlaps.length) {
  console.log(`  ${overlaps.length} paths already existed in build/ and were refreshed (expected when assemble runs twice)`);
}

function walk(dir, relative = '') {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const rel = path.join(relative, entry.name);
    const source = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(source, rel);
      continue;
    }
    const target = path.join(to, rel);
    if (fs.existsSync(target)) overlaps.push(rel);
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.copyFileSync(source, target);
    copied++;
    bytes += fs.statSync(target).size;
  }
}
