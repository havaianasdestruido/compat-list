/**
 * Export selected Docusaurus markdown pages as static HTML.
 *
 * scripts/gen/stats.mjs and scripts/gen/baseline.mjs produce table-heavy listings (7 MB of
 * markdown). Compiled through MDX that costs more heap than a small CI runner has, so those
 * two page families are converted with scripts/lib/md2html.mjs into the same static HTML
 * shell the entry pages use, at exactly the URLs the generators reserved. Their content is
 * removed from `generated/` afterwards, so Docusaurus never sees it.
 */

import fs from 'node:fs';
import path from 'node:path';

import {breadcrumbHtml, escapeHtml, page} from '../lib/html.mjs';
import {mdToHtml, splitMarkdown} from '../lib/md2html.mjs';

export async function exportMarkdownPages(ctx) {
  const dirs = (process.env.BCD_MD_EXPORT ?? 'stats,baseline').split(',').map((name) => name.trim()).filter(Boolean);
  const publicDir = path.join(ctx.root, 'build-static');
  let converted = 0;
  const sections = [];

  for (const name of dirs) {
    const source = path.join(ctx.out, name);
    if (!fs.existsSync(source)) {
      ctx.log(`md-export: ${name} not generated, skipping`);
      continue;
    }
    const files = [...walk(source)];
    const slugs = new Map();
    for (const file of files) {
      const {front, body} = splitMarkdown(fs.readFileSync(file, 'utf8'));
      const slug = typeof front.slug === 'string' ? front.slug : `/${name}/${path.relative(source, file).replace(/\.md$/, '')}`;
      slugs.set(slug, file);
      const url = slug.endsWith('/') ? slug : `${slug}/`;
      const content = mdToHtml(stripFirstHeading(body));
      const crumb = breadcrumbHtml([
        [labelFor(name), `/${name}/`],
        [String(front.title ?? name).replace(/^"|"$/g, ''), null],
      ]);
      const target = path.join(publicDir, url.replace(/^\//, ''), 'index.html');
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.writeFileSync(
        target,
        page({
          title: unquote(front.title) || name,
          description: unquote(front.description) || `${unquote(front.title) || name} — browser-compat-data statistics.`,
          section: name,
          breadcrumb: crumb,
          base: ctx.baseUrl,
          content,
        }),
      );
      converted++;
    }
    fs.rmSync(source, {recursive: true, force: true});
    sections.push([name, files.length]);
  }

  ctx.log(`md-export: ${converted} pages converted to HTML (${sections.map(([n, c]) => `${n}: ${c}`).join(', ')})`);
  return {converted};
}

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (/\.mdx?$/.test(entry.name)) yield full;
  }
}

function stripFirstHeading(body) {
  return body.replace(/^\s*#\s+.*\n+/, '');
}

function unquote(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/^"|"$/g, '').replace(/\\n/g, ' ').trim();
}

const SECTION_LABELS = {
  stats: 'Statistics',
  baseline: 'Baseline',
  features: 'Compatibility data',
  browsers: 'Browsers',
  compare: 'Compare',
  timeline: 'Timelines',
  collections: 'Collections',
  reference: 'Reference',
};

function labelFor(name) {
  return escapeHtml(SECTION_LABELS[name] ?? name);
}
