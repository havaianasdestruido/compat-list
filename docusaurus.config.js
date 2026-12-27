const fs = require('fs');
const path = require('path');

// Also support direct `docusaurus build/start` invocations on a clean checkout.
if (!fs.existsSync(path.join(__dirname, 'src', 'generated', 'manifest.json'))) {
  require('./scripts/generate-data.js');
}

const baseUrl = process.env.BASE_URL || '/';

/** @type {import('@docusaurus/types').Config} */
module.exports = {
  title: 'Compat List',
  tagline: 'Browser support, without the guesswork.',
  url: process.env.PUBLIC_URL || 'https://havaianasdestruido.github.io',
  baseUrl,
  trailingSlash: true,
  favicon: 'favicon.svg',
  organizationName: 'havaianasdestruido',
  projectName: 'compat-list',
  // Feature reports are pre-rendered static HTML files, not React routes.
  // scripts/validate-static.js checks those files after the build.
  onBrokenLinks: 'ignore',
  onBrokenAnchors: 'ignore',
  markdown: {
    format: 'detect',
  },
  themeConfig: {
    colorMode: {
      defaultMode: 'light',
      disableSwitch: true,
      respectPrefersColorScheme: false,
    },
    navbar: {
      title: 'Compat List',
      logo: {
        alt: 'Compat List logo',
        src: 'img/logo.svg',
      },
      items: [
        { to: '/explore', label: 'Explore', position: 'left' },
        { to: '/compare', label: 'Compare', position: 'left' },
        { to: '/browsers', label: 'Browsers', position: 'left' },
        { to: '/data', label: 'Data & schema', position: 'left' },
        {
          href: 'https://github.com/mdn/browser-compat-data',
          label: 'MDN BCD ↗',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Explore',
          items: [
            { label: 'All features', to: '/explore' },
            { label: 'Compare browsers', to: '/compare' },
            { label: 'Browser directory', to: '/browsers' },
          ],
        },
        {
          title: 'Data',
          items: [
            { label: 'Dataset & schema', to: '/data' },
            { label: 'Dataset downloads', to: '/data' },
            { label: 'MDN browser-compat-data', href: 'https://github.com/mdn/browser-compat-data' },
          ],
        },
      ],
      copyright: `Built with Docusaurus · Data from MDN browser-compat-data · ${new Date().getFullYear()}`,
    },
    docs: {
      sidebar: {
        hideable: true,
      },
    },
  },
  presets: [
    [
      'classic',
      {
        docs: {
          path: 'docs',
          routeBasePath: 'docs',
          sidebarPath: require.resolve('./sidebars.js'),
          editUrl: 'https://github.com/havaianasdestruido/compat-list/edit/main/',
        },
        blog: false,
        pages: {
          path: 'src/pages',
          routeBasePath: '/',
        },
        theme: {
          customCss: require.resolve('./src/css/custom.css'),
        },
      },
    ],
  ],
};
