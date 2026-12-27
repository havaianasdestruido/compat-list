// @ts-check
const {themes} = require('prism-react-renderer');

const baseUrl = process.env.BCD_BASE_URL || '/compat-list/';
const siteUrl = process.env.BCD_SITE_URL || 'https://havaianasdestruido.github.io';

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'BCD Compat',
  tagline: 'Every MDN browser-compat-data entry, explained',
  favicon: 'img/favicon.svg',
  url: siteUrl,
  baseUrl,
  trailingSlash: true,
  onBrokenLinks: 'warn',
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },
  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: false,
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      }),
    ],
  ],
  plugins: [
    [
      '@docusaurus/plugin-content-docs',
      /** @type {import('@docusaurus/plugin-content-docs').Options} */
      ({
        id: 'browsers',
        path: 'generated/browsers',
        routeBasePath: 'browsers',
        include: ['**/*.md'],
        sidebarPath: false,
        breadcrumbs: false,
        showLastUpdateTime: false,
      }),
    ],
  ],
  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      colorMode: {
        defaultMode: 'light',
        respectPrefersColorScheme: true,
      },
      navbar: {
        title: 'BCD Compat',
        logo: {
          alt: 'BCD Compat logo',
          src: 'img/favicon.svg',
        },
        items: [
          {to: '/features', label: 'Features', position: 'left'},
          {to: '/browsers', label: 'Browsers', position: 'left'},
          {to: '/search', label: 'Search', position: 'left'},
          {to: '/compare', label: 'Compare', position: 'left'},
          {to: '/stats', label: 'Stats', position: 'left'},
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
              {label: 'All features', to: '/features'},
              {label: 'Search', to: '/search'},
              {label: 'Compare', to: '/compare'},
              {label: 'Browsers', to: '/browsers'},
            ],
          },
          {
            title: 'Data',
            items: [
              {label: 'MDN browser-compat-data', href: 'https://github.com/mdn/browser-compat-data'},
              {label: 'Statistics', to: '/stats'},
            ],
          },
        ],
        copyright: `Built with Docusaurus. Data: MDN browser-compat-data ${new Date().getFullYear()}.`,
      },
      prism: {
        theme: themes.github,
        darkTheme: themes.dracula,
      },
    }),
  markdown: {
    format: 'mdx',
  },
};

module.exports = config;
