import type { Config } from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import { themes as prismThemes } from 'prism-react-renderer';

const config: Config = {
  title: 'Compat List',
  tagline: 'Complete browser compatibility reference generated from MDN browser-compat-data',
  favicon: 'img/favicon.svg',

  url: 'https://havaianasdestruido.github.io',
  baseUrl: '/compat-list/',

  organizationName: 'havaianasdestruido',
  projectName: 'compat-list',
  trailingSlash: false,

  onBrokenLinks: 'warn',
  onBrokenMarkdownLinks: 'warn',

  markdown: {
    format: 'md',
    mermaid: false,
  },

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          routeBasePath: 'docs',
          editUrl: undefined,
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    navbar: {
      title: 'Compat List',
      items: [
        { to: '/docs/intro', label: 'Overview', position: 'left' },
        { to: '/docs/browsers', label: 'Browsers', position: 'left' },
        { to: '/docs/comparisons/overview', label: 'Comparisons', position: 'left' },
        { to: '/docs/categories', label: 'Categories', position: 'left' },
        { to: '/explore', label: 'Feature Explorer', position: 'left' },
        { to: '/compare', label: 'Compare Tool', position: 'left' },
        {
          href: 'https://github.com/havaianasdestruido/compat-list',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Documentation',
          items: [
            { label: 'Overview', to: '/docs/intro' },
            { label: 'All Browsers', to: '/docs/browsers' },
            { label: 'Comparisons', to: '/docs/comparisons/overview' },
            { label: 'All Categories', to: '/docs/categories' },
          ],
        },
        {
          title: 'Interactive Tools',
          items: [
            { label: 'Feature Explorer', to: '/explore' },
            { label: 'Browser Compare Tool', to: '/compare' },
          ],
        },
        {
          title: 'Data Source',
          items: [
            {
              label: 'MDN browser-compat-data',
              href: 'https://github.com/mdn/browser-compat-data',
            },
            {
              label: 'Source Repository',
              href: 'https://github.com/havaianasdestruido/compat-list',
            },
          ],
        },
      ],
      copyright: `Data from @mdn/browser-compat-data. Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
