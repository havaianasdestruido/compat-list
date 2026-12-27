const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const buildDir = path.join(root, 'build');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src', 'generated', 'manifest.json'), 'utf8'));
const features = JSON.parse(fs.readFileSync(path.join(root, 'static', 'data', 'features.json'), 'utf8'));
const publicUrl = (process.env.PUBLIC_URL || 'https://havaianasdestruido.github.io').replace(/\/+$/, '');
const basePath = (process.env.BASE_URL || '/').replace(/^\/+|\/+$/g, '');
const normalizedBase = basePath ? `/${basePath}/` : '/';

function absoluteUrl(url) {
  const clean = url.replace(/^\/+/, '');
  return `${publicUrl}${normalizedBase}${clean}`;
}

function xmlEscape(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const urls = new Set([
  '/',
  '/explore/',
  '/compare/',
  '/browsers/',
  '/data/',
  '/docs/',
  '/docs/about/',
  '/docs/metadata/',
  ...manifest.sections.map((section) => section.url),
  ...manifest.browsers.map((browser) => browser.url),
  ...features.map((feature) => feature.url),
]);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...urls]
  .map((url) => `<url><loc>${xmlEscape(absoluteUrl(url))}</loc></url>`)
  .join('')}</urlset>`;
fs.writeFileSync(path.join(buildDir, 'sitemap.xml'), sitemap);
fs.writeFileSync(path.join(buildDir, 'robots.txt'), `User-agent: *\nAllow: /\n\n# The complete dataset is intentionally public.\nSitemap: ${absoluteUrl('sitemap.xml')}\n`);
console.log(`Finalized sitemap with ${urls.size.toLocaleString('en-US')} static URLs and robots.txt.`);
